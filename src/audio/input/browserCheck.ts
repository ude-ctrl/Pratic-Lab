import { connectProbe } from './connectProbe';

// Manual browser smoke test. Constant offsets distinguish the two channels.
// It opens no microphone. Run in a secure context after a user gesture.
export async function checkCapture(rate = 48000) {
  const context = new AudioContext({ sampleRate: rate });
  const source = context.createChannelMerger(2);
  const controller = new AbortController();
  const signal = controller.signal;
  const wait = (ms: number) =>
    new Promise((resolve) => setTimeout(resolve, ms));
  const faults: string[] = [];
  const counts = [0, 0];
  const lastEnd = [0, 0];
  const gaps: { channel: number; start: number; frames: number }[] = [];
  const offsets = [0, 1].map((value, i) => {
    const offset = context.createConstantSource();
    offset.offset.value = value;
    offset.connect(source, 0, i);
    offset.start();
    return offset;
  });

  try {
    await context.resume();
    for (const channel of [0, 1, 2]) {
      await connectProbe(source, {
        channel,
        signal,
        generation: channel,
        gate: 0.005,
        onReading: ({ status, attack, block }) => {
          const delta = lastEnd[channel] ? block.start - lastEnd[channel] : 0;
          lastEnd[channel] = block.end;
          if (delta !== 0) {
            gaps.push({ channel, start: block.start, frames: delta });
            // Report lost frames separately, and require a fail-closed response.
            if (
              delta < 0 ||
              status !== 'gap' ||
              block.state !== 'unreliable' ||
              block.confirmedMidi !== null ||
              attack
            )
              faults.push('invalid-gap-response');
            return;
          }
          const expected = channel === 0 ? 'quiet' : 'clipped';
          if (attack || status !== expected || channel > 1)
            faults.push(`routing-${channel}-${status}-${block.start}`);
          else counts[channel]++;
        },
        onFault: (reason) => faults.push(reason + '-' + channel),
      });
    }
    const deadline = performance.now() + 2500;
    while (
      (Math.min(...counts) < 10 || !faults.length) &&
      performance.now() < deadline
    )
      await wait(20);
    controller.abort();
    const stopped = counts.join(',');
    await wait(60);
    if (
      stopped !== counts.join(',') ||
      Math.min(...counts) < 10 ||
      faults.join(',') !== 'channel-2'
    ) {
      throw Error(JSON.stringify({ counts, stopped, faults }));
    }
    return { rate, counts, faults, gaps, continuous: gaps.length === 0 };
  } finally {
    controller.abort();
    for (const offset of offsets) offset.stop();
    await context.close();
  }
}
