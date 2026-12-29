// One finite passage. All times use integer frames from the same audio clock.
// A target is a single occurrence, including when a loop repeats the same note.
export type Target = Readonly<{
  id: string;
  start: number;
  end: number;
  midi: number;
}>;

export type Attack = Readonly<{
  generation: number;
  id: number;
  first: number;
  last: number;
  confirmed: number;
  midi: number | null;
  interruption?:
    'invalid-block' | 'gap-or-overlap' | 'unreliable' | 'released' | 'timeout';
}>;

type Reason =
  | 'match'
  | 'different-pitch'
  | 'uncertain-pitch'
  | 'uncertain-time'
  | 'outside'
  | 'invalid'
  | 'duplicate'
  | 'stale';

export type Trace = Readonly<{
  attack: Attack;
  target: Target | null;
  reason: Reason;
}>;

function frame(n: number) {
  return Number.isSafeInteger(n) && n >= 0;
}

function pitch(n: number) {
  return Number.isInteger(n) && n >= 0 && n <= 127;
}

// Recreate with a fresh generation on seek, pause, reconnect or tempo change.
export function createReview(generation: number, schedule: readonly Target[]) {
  if (!frame(generation)) throw new RangeError('Geração inválida');
  const ids = new Set<string>();
  let previousEnd = 0;
  const targets = schedule.map((item) => {
    const { id, start, end, midi } = item;
    if (
      !id ||
      ids.has(id) ||
      !frame(start) ||
      !frame(end) ||
      start < previousEnd ||
      end <= start ||
      !pitch(midi)
    ) {
      throw new RangeError('Alvo inválido ou sobreposto');
    }
    ids.add(id);
    previousEnd = end;
    return Object.freeze({ id, start, end, midi });
  });

  const seen = new Set<number>();
  return (event: Attack): Trace => {
    const attack = { ...event };
    const { id, first, last, confirmed, midi } = attack;
    const result = (reason: Reason, target: Target | null = null): Trace => ({
      attack,
      target,
      reason,
    });

    if (attack.generation !== generation) return result('stale');
    if (
      !frame(id) ||
      !frame(first) ||
      !frame(last) ||
      !frame(confirmed) ||
      first > last ||
      last > confirmed ||
      (midi !== null && (!pitch(midi) || attack.interruption !== undefined))
    ) {
      return result('invalid');
    }
    if (seen.has(id)) return result('duplicate');
    seen.add(id);

    // The closed uncertainty interval [first, last] must fit entirely
    // within one half-open target [start, end). Never use pitch to break ties.
    const target = targets.find((item) => item.end > first);
    if (!target || last < target.start) return result('outside');
    if (first < target.start || last >= target.end)
      return result('uncertain-time');
    if (midi === null) return result('uncertain-pitch', target);
    return result(midi === target.midi ? 'match' : 'different-pitch', target);
  };
}
