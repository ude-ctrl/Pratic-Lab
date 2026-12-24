import type { Reading } from '../../audio/input/guitarProbe';

export const initialGate = 0.005;
export function db(level: number) {
  return level > 0 ? Math.round(20 * Math.log10(level)) : -Infinity;
}
export function note(midi: number) {
  return (
    [
      'Dó',
      'Dó♯',
      'Ré',
      'Ré♯',
      'Mi',
      'Fá',
      'Fá♯',
      'Sol',
      'Sol♯',
      'Lá',
      'Lá♯',
      'Si',
    ][midi % 12] +
    (Math.floor(midi / 12) - 1)
  );
}

export type Calibration = { floor: number; gate: number };
export type Progress = {
  fraction: number;
  result?: Calibration;
  error?: string;
};

export function measureRoom(rate: number) {
  let frames = 0;
  const levels: number[] = [];
  return ({ block, level, status }: Reading): Progress => {
    if (block.state === 'unreliable')
      return {
        fraction: 0,
        error:
          status === 'clipped'
            ? 'O sinal saturou. Reduza o ganho e repita a calibração.'
            : 'A captura foi interrompida. Repita a calibração.',
      };
    if (block.confirmedMidi !== null)
      return {
        fraction: 0,
        error:
          'Detectamos uma nota. Abafe as cordas e desligue a guia ou o retorno USB.',
      };
    levels.push(level);
    frames += block.end - block.start;
    if (frames < 3 * rate) return { fraction: frames / (3 * rate) };
    levels.sort((a, b) => a - b);
    const floor = levels[Math.floor(levels.length * 0.95)];
    if (floor > 0.02 || levels[levels.length - 1] > 0.08)
      return {
        fraction: 0,
        error: 'Ruído alto. Confira o ganho e o canal antes de repetir.',
      };
    return {
      fraction: 1,
      result: { floor, gate: Math.max(0.0015, floor * 3.5) },
    };
  };
}

export function measureSignal(rate: number) {
  let gaps = 0,
    clips = 0,
    attempts = 0,
    uncertain = 0;
  let stable = 0,
    previous: number | null = null;
  let last: number | null = null;
  return ({ block, level, cents, attack, status }: Reading) => {
    if (status === 'gap') gaps++;
    if (status === 'clipped') clips++;
    if (attack) {
      if (attack.midi === null) uncertain++;
      else {
        attempts++;
        last = attack.midi;
      }
    }
    const midi = block.confirmedMidi;
    stable =
      midi === null
        ? 0
        : (midi === previous ? stable : 0) + block.end - block.start;
    previous = midi;
    const pitch =
      midi === null || cents === null
        ? null
        : {
            name: note(midi),
            cents: Math.round(cents),
            hz: 440 * 2 ** ((midi - 69 + cents / 100) / 12),
            ms: Math.round((stable * 1000) / rate),
          };
    return {
      pitch,
      level,
      status,
      gaps,
      clips,
      attempts,
      uncertain,
      last: last === null ? null : note(last),
    };
  };
}
export type Snapshot = ReturnType<ReturnType<typeof measureSignal>>;
