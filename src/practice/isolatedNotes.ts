import type { Attack } from './review';

// Diagnostic adapter for isolated notes only. The gate must describe the
// supplied block. A trailing-window RMS alone cannot date a physical pick.
export type Block = Readonly<{
  generation: number;
  start: number;
  end: number;
  state: 'quiet' | 'active' | 'unreliable';
  confirmedMidi: number | null;
}>;

type Settings = Readonly<{
  generation: number;
  releaseFrames: number;
  maxWaitFrames: number;
}>;

export function createIsolatedNotes({
  generation,
  releaseFrames,
  maxWaitFrames,
}: Settings) {
  if (
    !Number.isSafeInteger(generation) ||
    generation < 0 ||
    !Number.isSafeInteger(releaseFrames) ||
    releaseFrames <= 0 ||
    !Number.isSafeInteger(maxWaitFrames) ||
    maxWaitFrames <= 0
  ) {
    throw new RangeError('Configuração de captura inválida');
  }

  let end: number | undefined;
  let quiet = 0;
  let pending: { first: number; last: number } | undefined;

  function finish(
    confirmed: number,
    midi: number | null,
    interruption?: Attack['interruption'],
  ): Attack | null {
    if (!pending) return null;
    const { first, last } = pending;
    pending = undefined;
    return {
      generation,
      id: first,
      first,
      last,
      confirmed,
      midi,
      ...(interruption ? { interruption } : {}),
    };
  }

  return (block: Block): Attack | null => {
    if (block.generation !== generation) return null;
    const { start, end: next, state, confirmedMidi } = block;
    if (
      !Number.isSafeInteger(start) ||
      !Number.isSafeInteger(next) ||
      start < 0 ||
      next <= start
    ) {
      quiet = 0;
      return finish(end ?? 0, null, 'invalid-block');
    }
    if (end !== undefined && next <= end) return null;
    const discontinuity = end !== undefined && start !== end;
    end = next;
    // Missing or overlapping frames could hide a release or a new attack.
    if (discontinuity || (state !== 'quiet' && state !== 'active')) {
      quiet = 0;
      return finish(
        next,
        null,
        discontinuity ? 'gap-or-overlap' : 'unreliable',
      );
    }
    if (state === 'quiet') {
      quiet += next - start;
      return finish(next, null, 'released');
    }

    if (quiet >= releaseFrames) pending = { first: start, last: next - 1 };
    quiet = 0;
    if (!pending) return null;
    if (next - pending.first > maxWaitFrames)
      return finish(next, null, 'timeout');
    if (confirmedMidi === null) return null;
    return finish(next, confirmedMidi);
  };
}
