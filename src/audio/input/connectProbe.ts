import workletUrl from './channel.worklet.ts?worker&url';
import {
  createGuitarProbe,
  type ProbeSettings,
  type Reading,
} from './guitarProbe';

type Fault = 'channel' | 'processor' | 'backlog' | 'clock' | 'source';
export type ProbeOptions = Omit<ProbeSettings, 'rate'> & {
  channel: number;
  onReading: (reading: Reading) => void;
  onFault: (fault: Fault) => void;
  signal: AbortSignal;
};
const modules = new WeakMap<BaseAudioContext, Promise<void>>();

// Caller owns the context and source, including permissions and track teardown.
// Start only after resuming the clock. Abort on source changes or navigation.
export async function connectProbe(source: AudioNode, options: ProbeOptions) {
  const { channel, generation, gate, onReading, onFault, signal } = options;
  signal.throwIfAborted();
  if (!Number.isSafeInteger(channel) || channel < 0)
    throw new RangeError('Canal inválido');
  const context = source.context;
  const rate = context.sampleRate;
  let probe = createGuitarProbe({ generation, rate, gate });
  const hop = probe.hop;
  // A threshold change starts a fresh detection window without reopening the device.
  function setGate(value: number) {
    if (!stopped) probe = createGuitarProbe({ generation, rate, gate: value });
  }
  let module = modules.get(context);
  if (!module) {
    module = context.audioWorklet.addModule(workletUrl).catch((error) => {
      modules.delete(context);
      throw error;
    });
    modules.set(context, module);
  }
  await module;
  signal.throwIfAborted();
  if (context.state !== 'running') throw new Error('Relógio de áudio suspenso');
  const node = new AudioWorkletNode(context, 'praticlab-channel', {
    channelCountMode: 'max',
    channelInterpretation: 'discrete',
    outputChannelCount: [1],
    processorOptions: { channel, hop },
  });
  let stopped = false;
  function stop() {
    if (stopped) return;
    stopped = true;
    signal.removeEventListener('abort', stop);
    context.removeEventListener('statechange', onClock);
    node.onprocessorerror = null;
    node.port.onmessage = null;
    node.port.close();
    node.disconnect();
    try {
      source.disconnect(node);
    } catch (error) {
      if (!(
        error instanceof DOMException && error.name === 'InvalidAccessError'
      ))
        throw error;
    }
  }
  function fail(reason: Fault) {
    if (stopped) return;
    stop();
    onFault(reason);
  }
  function onClock() {
    if (context.state !== 'running') fail('clock');
  }
  node.onprocessorerror = () => fail('processor');
  node.port.onmessage = ({ data }) => {
    if (stopped) return;
    if (data.error) return fail('channel');
    if (context.state !== 'running') return fail('clock');
    if (context.currentTime * rate - data.start - hop > rate * 0.15)
      return fail('backlog');
    const reading = probe.read(data.start, data.pcm);
    if (reading) onReading(reading);
  };
  try {
    signal.addEventListener('abort', stop, { once: true });
    context.addEventListener('statechange', onClock);
    source.connect(node);
    node.connect(context.destination);
  } catch (error) {
    stop();
    throw error;
  }
  return Object.assign(stop, { setGate });
}
