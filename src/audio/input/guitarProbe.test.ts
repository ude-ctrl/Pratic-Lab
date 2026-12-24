import { expect, it, describe } from 'vitest';
import { createReview } from '../../practice/review';
import { createGuitarProbe, type Reading } from './guitarProbe';

// Deterministic numerical fixtures. No playback, files or microphone access.
const sine = (frequency: number, t: number) =>
  Math.sin(2 * Math.PI * frequency * t);
const frequency = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
const defaults = { generation: 1, gate: 0.005 };
function run(rate: number, vector: (t: number) => number, duration = 0.15) {
  const { hop, read } = createGuitarProbe({ ...defaults, rate });
  const logs: Reading[] = [];
  const block = new Float32Array(hop);
  for (let start = 0; start < duration * rate + 6 * hop; start += hop) {
    for (let i = 0; i < hop; i++) {
      const t = (start + i - 6 * hop) / rate;
      block[i] = t < 0 ? 0 : vector(t);
    }
    const log = read(start, block);
    if (log) logs.push(log);
  }
  const attacks = logs.flatMap((x) => (x.attack ? [x.attack] : []));
  return {
    logs,
    attacks,
    notes: attacks.flatMap((x) => (x.midi === null ? [] : [x.midi])),
  };
}
function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2147483648 - 1;
  };
}

describe.each([44100, 48000, 96000])('Entrada monofônica a %i Hz', (rate) => {
  it('confirma a extensão testada e não troca a oitava com o segundo harmônico forte', () => {
    for (let midi = 40; midi <= 86; midi++) {
      const hz = frequency(midi);
      for (const fundamental of [1, 0.34]) {
        const noise = random(9);
        const { notes } = run(
          rate,
          (t) =>
            0.12 *
              Math.exp(-t * 3) *
              (fundamental * sine(hz, t) +
                0.8 * sine(2 * hz, t) +
                0.18 * sine(3 * hz, t)) +
            0.001 * noise(),
          0.085,
        );
        expect(notes, `MIDI ${midi} fundamental ${fundamental}`).toEqual([
          midi,
        ]);
      }
    }
  });
  it.each([329.63, 330])('não inventa Lá2 com 220 Hz e %s Hz', (second) => {
    const result = run(
      rate,
      (t) => 0.08 * (sine(220, t) + sine(second, t)),
      0.8,
    );
    expect(result.notes).toEqual([]);
    expect(result.logs.some((x) => x.status === 'weak-fundamental')).toBe(true);
    expect(result.logs.every((x) => x.block.confirmedMidi === null)).toBe(true);
  });
  it('não duplica durante trêmolo nem sustenta a leitura após ruído', () => {
    const noise = random(5);
    const result = run(
      rate,
      (t) =>
        t < 0.8 ? 0.1 * (1 + 0.86 * sine(8, t)) * sine(110, t) : 0.04 * noise(),
      1.35,
    );
    expect(result.notes).toEqual([45]);
    expect(
      result.logs.slice(-80).every((x) => x.block.confirmedMidi === null),
    ).toBe(true);
  });
  it('não expõe uma leitura provisória de 45 ms como nota confirmada', () => {
    const { logs, notes } = run(rate, (t) =>
      t < 0.045 ? 0.13 * sine(110, t) : 0,
    );
    expect(notes).toEqual([]);
    expect(logs.every((x) => x.block.confirmedMidi === null)).toBe(true);
  });
  it.each([0.025, 0.1])('separa ataques com pausa de %s s', (pause) => {
    const { notes } = run(
      rate,
      (t) => (t >= 0.25 && t < 0.25 + pause ? 0 : 0.1 * sine(110, t)),
      0.6,
    );
    expect(notes).toEqual([45, 45]);
  });
  it('rejeita ruído sem altura, silêncio, deslocamento DC e alturas limítrofes', () => {
    const noise = random(2);
    for (const f of [
      () => 0,
      () => 0.1,
      () => 0.05 * noise(),
      (t: number) => 0.012 * sine(120, t),
      (t: number) => 0.012 * sine(180, t),
    ]) {
      expect(run(rate, f, 0.35).notes).toEqual([]);
    }
  });
  it('tolera vibrato leve e variação de fase', () => {
    const { notes } = run(
      rate,
      (t) => 0.1 * Math.sin(0.8 + 2 * Math.PI * 110 * t + 0.32 * sine(6, t)),
      0.8,
    );
    expect(notes).toEqual([45]);
  });
  it('expira a leitura quando a entrada falha', () => {
    const { read, hop } = createGuitarProbe({ ...defaults, rate });
    const pcm = new Float32Array(hop);
    for (let i = 0; i < 6; i++) read(i * hop, pcm);
    let last: Reading | null = null;
    for (let i = 6; i < 20; i++) {
      for (let n = 0; n < hop; n++)
        pcm[n] = 0.2 * sine(110, (i * hop + n) / rate);
      last = read(i * hop, pcm);
    }
    expect(last?.block.confirmedMidi).toBe(45);
    expect(read(19 * hop, pcm)).toBeNull();
    expect(read(21 * hop, pcm)).toMatchObject({
      status: 'gap',
      block: { confirmedMidi: null },
    });
    expect(read(22 * hop, pcm)).toMatchObject({
      status: 'collecting',
      block: { confirmedMidi: null },
    });
    pcm[0] = NaN;
    expect(read(23 * hop, pcm)?.status).toBe('invalid');
    pcm[0] = 1;
    expect(read(24 * hop, pcm)?.status).toBe('clipped');
  });
});

it('associa a nota ao ataque mesmo quando a pista muda antes da confirmação', () => {
  const rate = 48000;
  const { attacks } = run(rate, (t) => 0.13 * sine(110, t));
  expect(attacks).toHaveLength(1);
  const review = createReview(1, [
    { id: 'A2', start: 0, end: 2880, midi: 45 },
    { id: 'C3', start: 2880, end: 18000, midi: 48 },
  ]);
  expect(attacks[0].confirmed).toBeGreaterThan(2880);
  expect(review(attacks[0])).toMatchObject({
    target: { id: 'A2' },
    reason: 'match',
  });
});

it('recusa configurações e blocos inválidos', () => {
  expect(() => createGuitarProbe({ ...defaults, rate: 0 })).toThrow();
  expect(() =>
    createGuitarProbe({ ...defaults, rate: 48000, gate: NaN }),
  ).toThrow();
  expect(() =>
    createGuitarProbe({ ...defaults, rate: 48000 }).read(
      0,
      new Float32Array(1),
    ),
  ).toThrow();
});

describe.each([44100, 48000, 96000])('Contraprovas a %i Hz', (rate) => {
  it('não converte interferência acima da banda em uma nota por subamostragem', () => {
    const alias = rate / Math.floor(rate / 16000) - 440;
    expect(run(rate, (t) => 0.1 * sine(alias, t)).notes).toEqual([]);
  });
  it('registra um ataque em duas frequências próximas com batimento', () => {
    expect(
      run(rate, (t) => 0.075 * (sine(110, t) + 0.95 * sine(112, t)), 0.8).notes,
    ).toEqual([45]);
  });
  it('acompanha vibrato amplo sem confirmar outro semitom como novo ataque', () => {
    expect(
      run(
        rate,
        (t) => 0.1 * Math.sin(2 * Math.PI * 110 * t + 0.64 * sine(6, t)),
        0.8,
      ).notes,
    ).toEqual([45]);
  });
  it('não emite tentativas em 30 s de repouso simulado', () => {
    const noise = random(11);
    expect(run(rate, () => 0.002 * noise(), 30).attacks).toEqual([]);
  });
});

it('invalida o ataque incompleto numa lacuna e só rearma após repouso', () => {
  const rate = 96000;
  const { read, hop } = createGuitarProbe({ ...defaults, rate });
  let start = 0;
  const pcm = new Float32Array(hop);
  function tick(active: boolean) {
    for (let i = 0; i < hop; i++)
      pcm[i] = active ? 0.1 * sine(110, (start + i) / rate) : 0;
    const result = read(start, pcm);
    start += hop;
    return result;
  }
  for (let n = 0; n < 6; n++) tick(false);
  for (let n = 0; n < 8; n++) tick(true);
  start += 128;
  const lost = tick(true);
  expect(lost).toMatchObject({
    status: 'gap',
    block: { confirmedMidi: null, state: 'unreliable' },
    attack: { midi: null, interruption: 'gap-or-overlap' },
  });
  if (!lost?.attack) throw Error('Faltou registrar o ataque interrompido');
  const review = createReview(1, [{ id: 'A2', start: 0, end: rate, midi: 45 }]);
  expect(review(lost.attack).reason).toBe('uncertain-pitch');
  for (let n = 0; n < 16; n++) expect(tick(true)?.attack).toBeNull();
  for (let n = 0; n < 6; n++) tick(false);
  const result = Array.from({ length: 16 }, () => tick(true)?.attack).filter(
    Boolean,
  );
  expect(result).toHaveLength(1);
  expect(result[0]?.midi).toBe(45);
});
