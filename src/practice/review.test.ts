import { describe, it, expect } from 'vitest';
import { intervalPositions } from '../music-domain/intervals';
import { createReview, type Attack } from './review';
import { createIsolatedNotes, type Block } from './isolatedNotes';

const targets = [
  { id: 'A2', start: 0, end: 11136, midi: 45 },
  { id: 'C3', start: 11136, end: 24000, midi: 48 },
];
const pick: Attack = {
  generation: 1,
  id: 5,
  first: 9600,
  last: 10079,
  confirmed: 12480,
  midi: 45,
};
const settings = { generation: 1, releaseFrames: 960, maxWaitFrames: 4800 };

function block(
  start: number,
  state: Block['state'],
  confirmedMidi: number | null = null,
): Block {
  return { generation: 1, start, end: start + 480, state, confirmedMidi };
}

describe('Diagnóstico de notas isoladas', () => {
  it('reproduz a troca aos 232 ms sem debitar o Dó seguinte', () => {
    const observe = createIsolatedNotes(settings);
    const review = createReview(1, targets);
    const trace = [];
    // Metadata only, 48 kHz. The first active block closes at 210 ms.
    for (let ms = 0; ms < 360; ms += 10) {
      const quiet = ms < 200 || (ms >= 280 && ms < 310);
      const midi = ms === 250 ? 45 : ms === 350 ? 48 : null;
      const attack = observe(block(ms * 48, quiet ? 'quiet' : 'active', midi));
      if (attack) trace.push(review(attack));
    }
    expect(trace).toEqual([
      { attack: { ...pick, id: 9600 }, target: targets[0], reason: 'match' },
      {
        attack: {
          generation: 1,
          id: 14880,
          first: 14880,
          last: 15359,
          confirmed: 17280,
          midi: 48,
        },
        target: targets[1],
        reason: 'match',
      },
    ]);
  });
  it('só rearma após silêncio suficiente, mesmo com confirmações repetidas', () => {
    const observe = createIsolatedNotes(settings);
    expect(observe(block(0, 'active', 45))).toBeNull();
    observe(block(480, 'quiet'));
    observe(block(960, 'quiet'));
    expect(observe(block(1440, 'active', 45))?.midi).toBe(45);
    for (let i = 4; i < 100; i++) {
      expect(
        observe(block(480 * i, i === 20 ? 'quiet' : 'active', 45)),
      ).toBeNull();
    }
    observe(block(48000, 'quiet'));
    observe(block(48480, 'quiet'));
    expect(observe(block(48960, 'active', 45))?.id).toBe(48960);
  });
  it.each([
    block(1440, 'unreliable'),
    block(1920, 'active', 45),
    block(1350, 'active', 45),
    block(1440, 'quiet'),
    block(-1, 'active', 45),
  ])('descarta a leitura interrompida %#', (bad) => {
    const observe = createIsolatedNotes(settings);
    observe(block(0, 'quiet'));
    observe(block(480, 'quiet'));
    observe(block(960, 'active'));
    expect(observe(bad)).toMatchObject({ first: 960, midi: null });
    expect(observe(block(bad.end, 'active', 45))).toBeNull();
  });
  it('ignora blocos antigos e de outra conexão', () => {
    const observe = createIsolatedNotes(settings);
    observe(block(0, 'quiet'));
    observe(block(480, 'quiet'));
    observe(block(960, 'active'));
    expect(observe(block(960, 'active', 48))).toBeNull();
    expect(observe({ ...block(1440, 'active', 48), generation: 0 })).toBeNull();
    expect(observe(block(1440, 'active', 45))?.midi).toBe(45);
  });
  it('não reaproveita um ataque sem altura após o prazo', () => {
    const observe = createIsolatedNotes({ ...settings, maxWaitFrames: 960 });
    observe(block(0, 'quiet'));
    observe(block(480, 'quiet'));
    observe(block(960, 'active'));
    observe(block(1440, 'active'));
    expect(observe(block(1920, 'active', 45))?.midi).toBeNull();
    expect(observe(block(2400, 'active', 45))).toBeNull();
  });
  it('recusa calibração inválida', () => {
    expect(() =>
      createIsolatedNotes({ ...settings, releaseFrames: 0 }),
    ).toThrow(RangeError);
  });
});

describe('Decisão pelo instante do ataque', () => {
  it.each([45, 48, null])(
    'não usa a nota %s para desempatar uma fronteira',
    (midi) => {
      const review = createReview(1, targets);
      expect(
        review({ ...pick, first: 11135, last: 11136, midi }),
      ).toMatchObject({ target: null, reason: 'uncertain-time' });
      expect(
        review({ ...pick, id: 6, first: 11136, last: 11136, midi: 48 }).reason,
      ).toBe('match');
    },
  );
  it('rejeita repetições e mensagens antigas sem bloquear outro ataque', () => {
    const review = createReview(1, targets);
    expect(review({ ...pick, generation: 0 }).reason).toBe('stale');
    expect(review({ ...pick, midi: 57 }).reason).toBe('different-pitch');
    expect(review(pick).reason).toBe('duplicate');
    expect(review({ ...pick, id: 6, first: 10800, last: 11000 }).reason).toBe(
      'match',
    );
  });
  it('aceita confirmações fora de ordem e separa voltas da mesma nota', () => {
    const review = createReview(1, [
      targets[0],
      { ...targets[1], id: 'A2-2', midi: 45 },
    ]);
    expect(
      review({ ...pick, id: 6, first: 11136, last: 11520, confirmed: 11521 })
        .target?.id,
    ).toBe('A2-2');
    expect(review(pick).target?.id).toBe('A2');
  });
  it('distingue silêncio de uma incerteza que alcança o alvo', () => {
    const review = createReview(1, [targets[1]]);
    expect(review(pick).reason).toBe('outside');
    expect(review({ ...pick, id: 6, last: 11136 }).reason).toBe(
      'uncertain-time',
    );
    expect(
      review({ ...pick, id: 7, first: 24000, last: 24000, confirmed: 24000 })
        .reason,
    ).toBe('outside');
  });
  it('não trata falta de altura como erro musical', () => {
    expect(createReview(1, targets)({ ...pick, midi: null }).reason).toBe(
      'uncertain-pitch',
    );
  });
  it.each([
    { midi: 128 },
    { midi: NaN },
    { confirmed: 10000 },
    { last: 9000 },
    { first: -2 },
    { first: 1.25 },
  ])('invalida evento malformado %#', (fields) => {
    const review = createReview(1, targets);
    expect(review({ ...pick, ...fields }).reason).toBe('invalid');
    expect(review(pick).reason).toBe('match');
  });
  it('recusa alvos sobrepostos, repetidos ou sem duração', () => {
    for (const fields of [{ start: 11000 }, { id: 'A2' }, { start: 24000 }]) {
      expect(() =>
        createReview(1, [targets[0], { ...targets[1], ...fields }]),
      ).toThrow(RangeError);
    }
  });
  it('usa alturas absolutas da lição nos 12 tons', () => {
    for (let fret = 0; fret < 12; fret++) {
      for (const step of [4, 7]) {
        const { rootMidi, targetMidi } = intervalPositions(fret, step);
        const review = createReview(1, [
          { ...targets[0], midi: rootMidi },
          { ...targets[1], midi: targetMidi },
        ]);
        expect(review({ ...pick, midi: 40 + fret }).reason).toBe('match');
        expect(
          review({
            ...pick,
            id: 6,
            first: 11136,
            last: 12000,
            midi: 40 + fret + step,
          }).reason,
        ).toBe('match');
      }
    }
  });
});

describe('Estabilidade da decisão', () => {
  it.each([44100, 48000, 96000])(
    'independe do atraso de confirmação a %i Hz',
    (rate) => {
      const hop = rate / 100;
      const review = createReview(1, [
        { ...targets[0], end: rate },
        { ...targets[1], start: rate, end: rate * 2 },
      ]);
      let id = 0;
      for (let first = rate - 2 * hop; first <= rate + hop; first++) {
        const last = first + hop - 1;
        const expected =
          last < rate
            ? 'match'
            : first < rate
              ? 'uncertain-time'
              : 'different-pitch';
        for (const wait of [0, 5 * hop, 12 * hop]) {
          const trace = review({
            ...pick,
            id: id++,
            first,
            last,
            confirmed: last + wait,
          });
          if (trace.reason !== expected)
            throw Error(JSON.stringify({ expected, trace }));
        }
      }
      expect(id).toBe(3 * (3 * hop + 1));
    },
  );
  it('explica perda de blocos e exige novo silêncio após interrupção', () => {
    const observe = createIsolatedNotes(settings);
    observe(block(0, 'quiet'));
    observe(block(480, 'quiet'));
    observe(block(960, 'active'));
    const event = observe(block(1920, 'active', 45));
    if (!event) throw Error('Faltou diagnóstico de descontinuidade');
    expect(createReview(1, targets)(event)).toMatchObject({
      reason: 'uncertain-pitch',
      attack: { midi: null, interruption: 'gap-or-overlap' },
    });
    expect(observe(block(2400, 'active', 45))).toBeNull();
    observe(block(2880, 'quiet'));
    observe(block(3360, 'quiet'));
    expect(observe(block(3840, 'active', 45))?.midi).toBe(45);
  });
});
