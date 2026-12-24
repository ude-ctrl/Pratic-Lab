import { connectProbe, type ProbeOptions } from './connectProbe';

// Call only from an explicit user action. The caller owns the shared audio
// clock. This adapter owns the single requested stream until stop or abort.
export async function openInstrument(
  context: AudioContext,
  deviceId: string,
  options: ProbeOptions,
) {
  const { signal, channel, onFault } = options;
  signal.throwIfAborted();
  if (
    !deviceId.trim() ||
    !Number.isSafeInteger(channel) ||
    channel < 0 ||
    channel > 1
  )
    throw new RangeError('Escolha um dispositivo e um canal mono ou estéreo');
  if (context.state !== 'running') throw new Error('Relógio de áudio suspenso');
  const stream = await navigator.mediaDevices.getUserMedia({
    video: false,
    audio: {
      deviceId: { exact: deviceId },
      channelCount: { ideal: 2 },
      autoGainControl: false,
      noiseSuppression: false,
      echoCancellation: false,
    },
  });

  let closed = false;
  let disconnect: Awaited<ReturnType<typeof connectProbe>> | undefined;
  const track = stream.getAudioTracks()[0];
  function stop() {
    if (closed) return;
    closed = true;
    signal.removeEventListener('abort', stop);
    track?.removeEventListener('ended', lost);
    track?.removeEventListener('mute', lost);
    try {
      disconnect?.();
    } finally {
      for (const member of stream.getTracks()) member.stop();
    }
  }
  function fail(reason: Parameters<typeof onFault>[0]) {
    if (closed) return;
    stop();
    onFault(reason);
  }
  function lost() {
    fail('source');
  }
  try {
    signal.throwIfAborted();
    if (!track || track.readyState !== 'live' || track.muted)
      throw new Error('Entrada de áudio indisponível');
    const info = track.getSettings();
    if (info.channelCount !== undefined && channel >= info.channelCount)
      throw new RangeError('O canal selecionado não existe nesta entrada');
    if (info.autoGainControl || info.echoCancellation || info.noiseSuppression)
      throw new Error('O navegador manteve processamento de voz na entrada');
    signal.addEventListener('abort', stop, { once: true });
    track.addEventListener('ended', lost, { once: true });
    track.addEventListener('mute', lost, { once: true });
    const source = context.createMediaStreamSource(stream);
    disconnect = await connectProbe(source, { ...options, onFault: fail });
    if (closed) {
      disconnect();
      signal.throwIfAborted();
      throw new Error('Entrada interrompida durante a conexão');
    }
    return {
      stop,
      setGate: disconnect.setGate,
      clockRate: context.sampleRate,
      inputRate: info.sampleRate,
      channels: info.channelCount,
      processingVerified:
        info.autoGainControl === false &&
        info.echoCancellation === false &&
        info.noiseSuppression === false,
    };
  } catch (error) {
    stop();
    throw error;
  }
}
