import { createIsolatedNotes, type Block } from '../../practice/isolatedNotes';
import type { Attack } from '../../practice/review';
import { createPitchEstimator, type Estimate } from './pitch';

export type ProbeSettings = Readonly<{
  generation: number;
  rate: number;
  gate: number;
}>;
export type Reading = Readonly<{
  block: Block;
  level: number;
  cents: number | null;
  status:
    | Estimate['kind']
    | 'quiet'
    | 'collecting'
    | 'invalid'
    | 'clipped'
    | 'gap'
    | 'confirming';
  attack: Attack | null;
}>;

// Input is mono PCM. Supply a new instance on any change of route or clock.
export function createGuitarProbe({ generation, rate, gate }: ProbeSettings) {
  if (
    !Number.isInteger(rate) ||
    rate < 44100 ||
    rate > 96000 ||
    !Number.isFinite(gate) ||
    gate <= 0 ||
    gate >= 1
  )
    throw new RangeError('Taxa ou limiar inválido');
  const hop = Math.round(rate / 200);
  const window = new Float32Array(9 * hop);
  const estimate = createPitchEstimator(rate, window.length);
  const releaseFrames = Math.round(rate * 0.02);
  let quietFrames = releaseFrames;
  const observe = createIsolatedNotes({
    generation,
    releaseFrames,
    maxWaitFrames: Math.round(rate * 0.1),
  });
  let filled = 0,
    previousEnd: number | undefined,
    candidate: number | null = null,
    streak = 0;

  function reset() {
    filled = 0;
    streak = 0;
    candidate = null;
  }
  function read(start: number, pcm: Float32Array): Reading | null {
    if (
      !Number.isSafeInteger(start) ||
      start < 0 ||
      !Number.isSafeInteger(start + hop) ||
      pcm.length !== hop
    )
      throw new RangeError('Bloco ou posição inválida');
    const end = start + hop;
    if (previousEnd !== undefined && end <= previousEnd) return null;
    const gap = previousEnd !== undefined && start !== previousEnd;
    previousEnd = end;
    let level = 0;
    function report(
      state: Block['state'],
      status: Reading['status'],
      confirmedMidi: number | null = null,
      cents: number | null = null,
    ) {
      if (state !== 'active') reset();
      if (state === 'unreliable') quietFrames = releaseFrames;
      const block = { generation, start, end, state, confirmedMidi };
      return { block, status, level, cents, attack: observe(block) };
    }
    if (gap) return report('unreliable', 'gap');
    let sum = 0,
      energy = 0;
    for (const sample of pcm) {
      if (!Number.isFinite(sample)) return report('unreliable', 'invalid');
      if (Math.abs(sample) >= 0.999) return report('unreliable', 'clipped');
      sum += sample;
      energy += sample * sample;
    }
    level = Math.sqrt(Math.max(0, energy / hop - (sum / hop) ** 2));
    // Keep the lower release threshold during short amplitude dips.
    // Switching back immediately can turn a beat into a second attack.
    if (level < gate * (quietFrames < releaseFrames ? 0.6 : 1)) {
      quietFrames += hop;
      return report('quiet', 'quiet');
    }
    quietFrames = 0;

    if (filled === window.length) window.copyWithin(0, hop);
    else filled += hop;
    window.set(pcm, filled - hop);
    if (filled < window.length) return report('active', 'collecting');
    const result = estimate(window);
    if (result.kind !== 'pitch') {
      streak = 0;
      candidate = null;
      return report('active', result.kind);
    }
    streak = result.midi === candidate ? streak + 1 : 1;
    candidate = result.midi;
    return streak >= 3
      ? report('active', 'pitch', candidate, result.cents)
      : report('active', 'confirming');
  }
  return { hop, read };
}
