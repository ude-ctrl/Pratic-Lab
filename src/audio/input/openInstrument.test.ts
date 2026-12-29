import { it, expect, vi, afterEach } from 'vitest';
import { connectProbe, type ProbeOptions } from './connectProbe';
import { openInstrument } from './openInstrument';

vi.mock('./connectProbe', () => ({ connectProbe: vi.fn() }));
afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

function setup(
  settings: MediaTrackSettings = { channelCount: 2, sampleRate: 44100 },
) {
  const controller = new AbortController();
  const track = Object.assign(new EventTarget(), {
    stop: vi.fn(),
    readyState: 'live',
    muted: false,
    getSettings: () => settings,
  });
  const stream = { getTracks: () => [track], getAudioTracks: () => [track] };
  const getUserMedia = vi.fn().mockResolvedValue(stream);
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
  const clock = {
    state: 'running',
    sampleRate: 48000,
    createMediaStreamSource: vi.fn(() => ({})),
  } as unknown as AudioContext;
  const disconnect = Object.assign(vi.fn(), { setGate: vi.fn() });
  vi.mocked(connectProbe).mockResolvedValue(disconnect);
  const options: ProbeOptions = {
    generation: 2,
    channel: 1,
    signal: controller.signal,
    gate: 0.005,
    onReading: vi.fn(),
    onFault: vi.fn(),
  };
  const open = () => openInstrument(clock, 'usb', options);
  return { open, controller, track, options, disconnect, getUserMedia };
}
it('solicita somente a interface escolhida e distingue os relógios', async () => {
  const { open, getUserMedia, track, disconnect } = setup();
  const device = await open();
  expect(getUserMedia).toHaveBeenCalledWith({
    video: false,
    audio: {
      deviceId: { exact: 'usb' },
      channelCount: { ideal: 2 },
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
    },
  });
  expect(device).toMatchObject({
    clockRate: 48000,
    inputRate: 44100,
    channels: 2,
    processingVerified: false,
  });
  device.stop();
  device.stop();
  expect(track.stop).toHaveBeenCalledOnce();
  expect(disconnect).toHaveBeenCalledOnce();
});
it('não solicita permissão depois de cancelar', async () => {
  const { open, controller, getUserMedia } = setup();
  controller.abort();
  await expect(open()).rejects.toMatchObject({ name: 'AbortError' });
  expect(getUserMedia).not.toHaveBeenCalled();
});
it('libera a entrada mesmo quando a permissão chega após o cancelamento', async () => {
  const { open, controller, track } = setup();
  const pending = open();
  controller.abort();
  await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  expect(track.stop).toHaveBeenCalledOnce();
  expect(connectProbe).not.toHaveBeenCalled();
});
it.each(['ended', 'mute'])('encerra o acesso em caso de %s', async (event) => {
  const { open, options, disconnect, track } = setup();
  const device = await open();
  track.dispatchEvent(new Event(event));
  device.stop();
  expect(options.onFault).toHaveBeenCalledWith('source');
  expect(disconnect).toHaveBeenCalledOnce();
  expect(track.stop).toHaveBeenCalledOnce();
});
it('encerra na falha do processador sem aguardar a tela', async () => {
  const { open, track, options } = setup();
  await open();
  vi.mocked(connectProbe).mock.calls[0][1].onFault('processor');
  expect(options.onFault).toHaveBeenCalledWith('processor');
  expect(track.stop).toHaveBeenCalledOnce();
});
it('desliga uma conexão tardia depois de perder a entrada', async () => {
  const { open, track, disconnect } = setup();
  vi.mocked(connectProbe).mockImplementation(async () => {
    track.dispatchEvent(new Event('ended'));
    return disconnect;
  });
  await expect(open()).rejects.toThrow(/interrompida/);
  expect(track.stop).toHaveBeenCalledOnce();
  expect(disconnect).toHaveBeenCalledOnce();
});
it.each([
  { channelCount: 1 },
  { noiseSuppression: true },
  { autoGainControl: true },
  { echoCancellation: true },
])('recusa rota incompatível %#', async (settings) => {
  const { open, track } = setup(settings);
  await expect(open()).rejects.toThrow();
  expect(track.stop).toHaveBeenCalledOnce();
  expect(connectProbe).not.toHaveBeenCalled();
});
it('falha de inicialização não mantém o dispositivo aberto', async () => {
  const { open, track } = setup();
  vi.mocked(connectProbe).mockRejectedValue(new Error('worklet'));
  await expect(open()).rejects.toThrow('worklet');
  expect(track.stop).toHaveBeenCalledOnce();
});
