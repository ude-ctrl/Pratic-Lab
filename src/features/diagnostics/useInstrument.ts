import { useEffect, useRef, useState } from 'react';
import { openInstrument } from '../../audio/input/openInstrument';
import {
  initialGate,
  measureRoom,
  measureSignal,
  type Calibration,
  type Snapshot,
} from './measurements';

type Device = { id: string; name: string };
type Route = Awaited<ReturnType<typeof openInstrument>>;
type Phase = 'idle' | 'listing' | 'connecting' | 'live' | 'calibrating';
type Session = {
  controller: AbortController;
  context?: AudioContext;
  route?: Route;
  watchdog?: number;
  room?: ReturnType<typeof measureRoom>;
  measure?: ReturnType<typeof measureSignal>;
};

const faults = {
  channel: 'Canal indisponível. Confira a entrada e tente o canal 1.',
  source: 'Sinal interrompido. Confira o cabo e o dispositivo.',
  backlog: 'A captura atrasou. Feche outras tarefas e reconecte.',
  processor: 'O processador de áudio parou. Reconecte a entrada.',
  clock: 'O relógio de áudio foi suspenso. Reconecte a entrada.',
};
function describe(error: unknown) {
  if (error instanceof DOMException) {
    if (error.name === 'NotAllowedError')
      return 'Acesso negado. Libere o microfone nas permissões deste site e tente novamente.';
    if (['NotFoundError', 'OverconstrainedError'].includes(error.name))
      return 'Entrada indisponível. Reconecte a interface e atualize a lista.';
    if (error.name === 'NotReadableError')
      return 'Não foi possível abrir a entrada. Verifique se outro aplicativo está usando o dispositivo.';
  }
  if (
    error instanceof RangeError ||
    (error instanceof Error &&
      !(error instanceof DOMException) &&
      error.message.startsWith('O navegador manteve'))
  )
    return error.message;
  return 'Não foi possível iniciar o áudio. Confira a interface e as permissões do navegador.';
}
function dispose(s?: Session) {
  if (!s) return;
  window.clearInterval(s.watchdog);
  s.controller.abort();
  if (s.context && s.context.state !== 'closed')
    void s.context.close().catch(() => {});
}
async function list(signal: AbortSignal) {
  const media = navigator.mediaDevices;
  let inputs = (await media.enumerateDevices()).filter(
    (d) => d.kind === 'audioinput',
  );
  signal.throwIfAborted();
  if (!inputs.some((d) => d.label && d.deviceId)) {
    const access = await media.getUserMedia({ video: false, audio: true });
    const close = () => access.getTracks().forEach((t) => t.stop());
    try {
      signal.throwIfAborted();
      signal.addEventListener('abort', close, { once: true });
      inputs = (await media.enumerateDevices()).filter(
        (d) => d.kind === 'audioinput',
      );
    } finally {
      signal.removeEventListener('abort', close);
      close();
    }
  }
  const found = inputs
    .filter((d) => d.deviceId)
    .map((d, i) => ({ id: d.deviceId, name: d.label || 'Entrada ' + (i + 1) }));
  if (!found.length) throw new DOMException('', 'NotFoundError');
  return found;
}

export function useInstrument() {
  const active = useRef<Session | undefined>(undefined);
  const generation = useRef(0);
  const [phase, setPhase] = useState<Phase>('idle');
  const [devices, setDevices] = useState<Device[]>([]);
  const [device, setDevice] = useState('');
  const [channel, setChannel] = useState(0);
  const [error, setError] = useState('');
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [route, setRoute] = useState<Route | null>(null);
  const [calibration, setCalibration] = useState<Calibration | null>(null);
  const [progress, setProgress] = useState(0);
  const available = !!(
    typeof navigator.mediaDevices?.getUserMedia === 'function' &&
    typeof navigator.mediaDevices?.enumerateDevices === 'function' &&
    window.AudioContext &&
    window.AudioWorkletNode
  );

  function stop(message = '') {
    const current = active.current;
    active.current = undefined;
    dispose(current);
    setPhase('idle');
    setSnapshot(null);
    setRoute(null);
    setError(message);
    setCalibration(null);
    setProgress(0);
  }
  useEffect(() => {
    function leave() {
      if (active.current)
        stop('Entrada encerrada ao sair da tela. Reconecte para continuar.');
    }
    function visibility() {
      if (document.hidden) leave();
    }
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', leave);
    return () => {
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', leave);
      const current = active.current;
      active.current = undefined;
      dispose(current);
    };
  }, []);

  async function start(action: 'listing' | 'connecting') {
    stop();
    const s: Session = { controller: new AbortController() };
    active.current = s;
    const { signal } = s.controller;
    setPhase(action);
    try {
      if (action === 'listing') {
        setDevices([]);
        setDevice('');
        const found = await list(signal);
        if (signal.aborted) return;
        setDevices(found);
        setDevice(found.find((item) => item.id === device)?.id ?? found[0].id);
        setPhase('idle');
        active.current = undefined;
        return;
      }
      const context = new AudioContext({ latencyHint: 'interactive' });
      s.context = context;
      await context.resume();
      signal.throwIfAborted();
      s.measure = measureSignal(context.sampleRate);
      let nextFrame = 0;
      let lastReading = performance.now();
      const input = await openInstrument(context, device, {
        channel,
        signal,
        generation: ++generation.current,
        gate: initialGate,
        onFault: (reason) => {
          if (!signal.aborted) stop(faults[reason]);
        },
        onReading(reading) {
          if (signal.aborted || !s.route || !s.measure) return;
          lastReading = performance.now();
          const paint = reading.block.end >= nextFrame;
          if (paint)
            nextFrame = reading.block.end + Math.round(context.sampleRate / 16);
          if (s.room) {
            const state = s.room(reading);
            if (paint) setProgress(state.fraction);
            if (!state.result && !state.error) return;
            s.room = undefined;
            if (state.result) setCalibration(state.result);
            if (state.error) setError(state.error);
            s.route.setGate(state.result?.gate ?? initialGate);
            s.measure = measureSignal(context.sampleRate);
            setProgress(0);
            setSnapshot(null);
            setPhase('live');
            return;
          }
          const view = s.measure(reading);
          if (
            paint ||
            reading.attack ||
            (reading.block.state === 'unreliable' && reading.status === 'gap')
          )
            setSnapshot(view);
        },
      });
      if (signal.aborted) {
        input.stop();
        return;
      }
      s.route = input;
      lastReading = performance.now();
      s.watchdog = window.setInterval(() => {
        if (!signal.aborted && performance.now() - lastReading > 1500)
          stop(
            'A entrada parou de enviar áudio. Confira o dispositivo e reconecte.',
          );
      }, 500);
      setRoute(input);
      setPhase('live');
    } catch (e) {
      if (!signal.aborted) stop(describe(e));
    }
  }

  function calibrate() {
    const s = active.current;
    if (!s?.route || phase !== 'live') return;
    s.route.setGate(initialGate);
    s.room = measureRoom(s.route.clockRate);
    setCalibration(null);
    setError('');
    setProgress(0);
    setSnapshot(null);
    setPhase('calibrating');
  }

  return {
    available,
    phase,
    error,
    devices,
    device,
    setDevice,
    channel,
    setChannel,
    snapshot,
    route,
    calibration,
    progress,
    start,
    stop,
    calibrate,
  };
}
