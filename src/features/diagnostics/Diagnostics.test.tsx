import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { openInstrument } from '../../audio/input/openInstrument';
import type { Reading } from '../../audio/input/guitarProbe';
import Diagnostics from './Diagnostics';
import { measureRoom, measureSignal } from './measurements';

vi.mock('../../audio/input/openInstrument', () => ({
  openInstrument: vi.fn(),
}));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

function reading(i = 0, midi: number | null = null, level = 0.001): Reading {
  const start = i * 240;
  return {
    block: {
      generation: 1,
      start,
      end: start + 240,
      state: midi === null ? 'quiet' : 'active',
      confirmedMidi: midi,
    },
    level,
    attack: null,
    cents: midi === null ? null : 0,
    status: midi === null ? 'quiet' : 'pitch',
  };
}
function setup() {
  const inputs = [
    { kind: 'audioinput', deviceId: 'usb', label: 'USB de teste' },
  ];
  const enumerateDevices = vi.fn().mockResolvedValue(inputs);
  const getUserMedia = vi.fn();
  vi.stubGlobal(
    'navigator',
    Object.assign(Object.create(navigator), {
      mediaDevices: { enumerateDevices, getUserMedia },
    }),
  );
  const close = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal(
    'AudioContext',
    class {
      sampleRate = 48000;
      resume = vi.fn();
      close = close;
    },
  );
  vi.stubGlobal('AudioWorkletNode', class {});
  const setGate = vi.fn();
  vi.mocked(openInstrument).mockResolvedValue({
    setGate,
    stop: vi.fn(),
    inputRate: 44100,
    clockRate: 48000,
    channels: 2,
    processingVerified: true,
  });
  const user = userEvent.setup();
  const page = render(
    <MemoryRouter>
      <Diagnostics />
    </MemoryRouter>,
  );
  async function connect() {
    await user.click(screen.getByRole('button', { name: 'Listar entradas' }));
    await user.selectOptions(screen.getByLabelText('Canal'), '1');
    await user.click(screen.getByRole('button', { name: 'Conectar guitarra' }));
    await screen.findByText('Entrada ativa');
    return vi.mocked(openInstrument).mock.calls[0][2];
  }
  return {
    user,
    page,
    enumerateDevices,
    getUserMedia,
    close,
    setGate,
    connect,
    inputs,
  };
}
it('abre somente sob comando e cancela captura ao desmontar', async () => {
  const { page, enumerateDevices, connect, close } = setup();
  expect(enumerateDevices).not.toHaveBeenCalled();
  expect(openInstrument).not.toHaveBeenCalled();
  const options = await connect();
  expect(options.channel).toBe(1);
  page.unmount();
  expect(options.signal.aborted).toBe(true);
  expect(close).toHaveBeenCalledOnce();
});
it('aplica o limiar, exclui a calibração das estatísticas e separa a nota atual da anterior', async () => {
  const { connect, user, setGate } = setup();
  const { onReading } = await connect();
  await user.click(screen.getByRole('button', { name: /Calibrar ruído/ }));
  act(() => {
    for (let i = 0; i < 600; i++) onReading(reading(i));
  });
  expect(setGate).toHaveBeenLastCalledWith(0.0035);
  const sample = reading(650, 45, 0.15);
  act(() =>
    onReading({
      ...sample,
      attack: {
        first: 155000,
        last: 155200,
        id: 1,
        generation: 1,
        confirmed: 156240,
        midi: 45,
      },
    }),
  );
  expect(screen.getByText(/110,0 Hz/)).toBeInTheDocument();
  act(() => onReading(reading(680)));
  expect(screen.queryByText(/110,0 Hz/)).toBeNull();
  expect(
    within(screen.getByText('Última nota').parentElement!).queryByText('Lá2'),
  ).toBeTruthy();
});
it('permite tentar novamente após negar acesso', async () => {
  const { user, getUserMedia, enumerateDevices } = setup();
  enumerateDevices.mockResolvedValueOnce([]);
  getUserMedia.mockRejectedValueOnce(new DOMException('', 'NotAllowedError'));
  await user.click(screen.getByRole('button', { name: 'Listar entradas' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Acesso negado');
  await user.click(screen.getByRole('button', { name: 'Listar entradas' }));
  expect(screen.getByLabelText('Interface')).toHaveValue('usb');
});
it('libera imediatamente a permissão temporária usada para listar', async () => {
  const { user, getUserMedia, enumerateDevices } = setup();
  enumerateDevices.mockResolvedValueOnce([]);
  const stop = vi.fn();
  getUserMedia.mockResolvedValue({ getTracks: () => [{ stop }] });
  await user.click(screen.getByRole('button', { name: 'Listar entradas' }));
  expect(stop).toHaveBeenCalledOnce();
  expect(openInstrument).not.toHaveBeenCalled();
});
it('cancela ao perder o dispositivo e rejeita leituras tardias', async () => {
  const { connect } = setup();
  const options = await connect();
  act(() => options.onFault('source'));
  expect(options.signal.aborted).toBe(true);
  act(() => options.onReading(reading(800, 45)));
  expect(screen.getByRole('alert')).toHaveTextContent('Sinal interrompido');
  expect(screen.queryByText(/110,0 Hz/)).toBeNull();
});
it('encerra uma entrada parada em vez de congelar o monitor', async () => {
  const { connect } = setup();
  const options = await connect();
  const clock = vi
    .spyOn(performance, 'now')
    .mockReturnValue(performance.now() + 3000);
  try {
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'parou de enviar',
    );
  } finally {
    clock.mockRestore();
  }
  expect(options.signal.aborted).toBe(true);
});
it('libera a captura ao sair da página', async () => {
  const { connect } = setup();
  const options = await connect();
  act(() => {
    window.dispatchEvent(new Event('pagehide'));
  });
  expect(options.signal.aborted).toBe(true);
});
it.each([44100, 48000, 96000])(
  'usa três segundos do relógio de áudio a %i Hz',
  (rate) => {
    const process = measureRoom(rate);
    const hop = Math.round(rate / 200);
    const total = Math.ceil((3 * rate) / hop);
    for (let i = 0; i < total; i++) {
      const data = reading(i);
      const r = process({
        ...data,
        block: { ...data.block, start: i * hop, end: (i + 1) * hop },
      });
      expect(!!r.result).toBe(i === total - 1);
    }
  },
);
it('recusa nota, saturação, perda de blocos e ruído excessivo', () => {
  expect(measureRoom(48000)(reading(1, 45)).error).toMatch(/nota/);
  for (const status of ['gap', 'clipped'] as const) {
    const r = reading();
    expect(
      measureRoom(48000)({
        ...r,
        status,
        block: { ...r.block, state: 'unreliable' },
      }).error,
    ).toBeTruthy();
  }
  const process = measureRoom(48000);
  for (let i = 0; i < 599; i++) process(reading(i, null, 0.03));
  expect(process(reading(599, null, 0.03)).error).toMatch(/Ruído/);
});
it('converte frequência e zera o tempo estável em outra altura ou perda de sinal', () => {
  const process = measureSignal(48000);
  expect(process(reading(0, 69)).pitch).toEqual({
    name: 'Lá4',
    cents: 0,
    hz: 440,
    ms: 5,
  });
  expect(process(reading(1, 69)).pitch?.ms).toBe(10);
  expect(process(reading(2, 70)).pitch?.ms).toBe(5);
  expect(process(reading(3)).pitch).toBeNull();
  expect(process(reading(4, 70)).pitch?.ms).toBe(5);
});

it('permite cancelar durante a calibração sem reabrir a entrada', async () => {
  const { connect, user, setGate } = setup();
  const { signal, onReading } = await connect();
  await user.click(screen.getByRole('button', { name: /Calibrar ruído/ }));
  await user.click(screen.getByRole('button', { name: 'Desconectar' }));
  expect(signal.aborted).toBe(true);
  act(() => {
    for (let i = 0; i < 600; i++) onReading(reading(i));
  });
  expect(setGate).toHaveBeenCalledTimes(1);
  expect(screen.getByText('Desconectado')).toBeInTheDocument();
});
it('indica nova calibração quando a referência contém uma nota', async () => {
  const { connect, user } = setup();
  const { onReading } = await connect();
  await user.click(screen.getByRole('button', { name: /Calibrar ruído/ }));
  act(() => onReading(reading(0, 45, 0.15)));
  expect(screen.getByRole('alert')).toHaveTextContent('Detectamos uma nota');
  expect(screen.getByRole('button', { name: /Calibrar ruído/ })).toBeEnabled();
});
