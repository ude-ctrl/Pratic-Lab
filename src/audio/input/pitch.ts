// Monophonic analysis. No exercise, tuning hints or previous target enter here.
export type Estimate =
  | { kind: 'pitch'; midi: number; cents: number }
  | { kind: 'aperiodic' | 'weak-fundamental' | 'off-center' };

export function createPitchEstimator(rate: number, frames: number) {
  // Average adjacent samples before lag search. Keep at least 16 kHz.
  const stride = Math.max(1, Math.floor(rate / 16000));
  const hz = rate / stride;
  const size = Math.floor(frames / stride);
  const minLag = Math.floor(hz / 1400);
  const maxLag = Math.ceil(hz / 75);
  const wave = new Float64Array(size);
  const scores = new Float64Array(maxLag + 2);
  const weights = Float64Array.from(
    { length: frames },
    (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (frames - 1)),
  );

  function fundamentalShare(period: number, input: Float32Array, mean: number) {
    // A shared period can exist even when the proposed fundamental is absent.
    let real = 0,
      imag = 0,
      power = 0,
      total = 0;
    // Check the original samples. Decimation can fold high-frequency
    // interference onto an otherwise convincing low-frequency period.
    for (let i = 0; i < frames; i++) {
      const sample = input[i] - mean;
      const a = (2 * Math.PI * i) / (period * stride);
      const v = weights[i] * sample;
      real += v * Math.cos(a);
      imag += v * Math.sin(a);
      power += v * sample;
      total += weights[i];
    }
    return (2 * (real * real + imag * imag)) / (total * power);
  }

  return (input: Float32Array): Estimate => {
    if (input.length !== frames)
      throw new RangeError('Janela de análise inválida');
    let mean = 0;
    for (let i = 0, index = 0; i < size; i++) {
      let sum = 0;
      for (let j = 0; j < stride; j++) sum += input[index++];
      wave[i] = sum / stride;
      mean += wave[i];
    }
    for (let i = 0; i < size; i++) wave[i] -= mean / size;
    // Compare a fixed number of samples for every lag.
    const start = maxLag + 1;
    let energy = 0;
    for (let i = start; i < size; i++) energy += wave[i] ** 2;
    if (!(energy > 1e-10)) return { kind: 'aperiodic' };
    let other = energy;
    for (let lag = 1; lag <= maxLag + 1; lag++) {
      other += wave[start - lag] ** 2 - wave[size - lag] ** 2;
      if (lag < minLag - 1) continue;
      let dot = 0;
      for (let j = start; j < size; j++) dot += wave[j] * wave[j - lag];
      scores[lag] = (2 * dot) / (energy + other);
    }

    // Prefer the shortest convincing period. Refine the peak before comparing
    // it to longer multiples, especially for high notes with few samples/cycle.
    let best = 0,
      period = 0;
    for (let lag = minLag; lag <= maxLag; lag++) {
      const left = scores[lag - 1],
        center = scores[lag],
        right = scores[lag + 1];
      if (center <= left || center < right) continue;
      const offset = (left - right) / (2 * (left - 2 * center + right));
      const strength = center + 0.25 * (right - left) * offset;
      if (strength >= 0.85 && strength > best + 0.025) {
        period = lag + offset;
        best = strength;
      }
    }
    if (!period) return { kind: 'aperiodic' };
    const exact = 69 + 12 * Math.log2(hz / period / 440);
    const midi = Math.round(exact),
      cents = (exact - midi) * 100;
    if (midi < 39 || midi > 88 || Math.abs(cents) > 40)
      return { kind: 'off-center' };
    if (!(fundamentalShare(period, input, mean / size) >= 0.045))
      return { kind: 'weak-fundamental' };
    return { kind: 'pitch', midi, cents };
  };
}
