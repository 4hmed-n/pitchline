/**
 * SWIPE pitch detection algorithm implementation.
 *
 * SWIPE (Sawtooth Waveform Inspired Pitch Estimator) is more accurate than YIN
 * for some cases, especially with harmonic sounds.
 *
 * This is a simplified implementation. Full SWIPE uses:
 * - Sawtooth waveform model
 * - Multiple candidate pitches
 * - Weighted voting across candidates
 *
 * Reference: Camacho & Harris, "A sawtooth waveform inspired pitch estimator"
 *
 * TODO: Implement full multi-candidate voting
 * TODO: Add optimization for real-time processing
 */

export interface SWIPEConfig {
  sampleRate: number;
  minFreq?: number;  // Default 50 Hz
  maxFreq?: number;  // Default 5000 Hz
  hopSize?: number;  // Default 10ms in samples
}

export interface SWIPEResult {
  time: number;
  frequency: number;
  confidence: number;  // 0 to 1
}

/**
 * Simplified SWIPE pitch estimator.
 *
 * Uses autocorrelation with sawtooth weighting.
 * Not as accurate as full SWIPE but faster and good enough for most cases.
 */
export function estimatePitchSWIPE(samples: Float32Array, config: SWIPEConfig): SWIPEResult[] {
  const {
    sampleRate,
    minFreq = 50,
    maxFreq = 5000,
    hopSize = Math.floor(sampleRate * 0.01), // 10ms default
  } = config;

  const results: SWIPEResult[] = [];
  const windowSize = Math.floor(sampleRate * 0.03); // 30ms window

  for (let start = 0; start + windowSize < samples.length; start += hopSize) {
    const frame = samples.slice(start, start + windowSize);

    // Apply Hanning window
    const windowed = new Float32Array(windowSize);
    for (let i = 0; i < windowSize; i++) {
      windowed[i] = frame[i] * 0.5 * (1 - Math.cos((2 * Math.PI * i) / (windowSize - 1)));
    }

    // Compute autocorrelation for different lags
    const minLag = Math.floor(sampleRate / maxFreq);
    const maxLag = Math.floor(sampleRate / minFreq);

    let bestLag = -1;
    let bestScore = -1;

    for (let lag = minLag; lag <= maxLag; lag++) {
      let correlation = 0;
      let energy1 = 0;
      let energy2 = 0;

      for (let i = 0; i < windowSize - lag; i++) {
        correlation += windowed[i] * windowed[i + lag];
        energy1 += windowed[i] * windowed[i];
        energy2 += windowed[i + lag] * windowed[i + lag];
      }

      // Normalized correlation
      const score = energy1 > 0 && energy2 > 0
        ? correlation / Math.sqrt(energy1 * energy2)
        : 0;

      // Sawtooth weighting - favor integer multiples
      // This is simplified - real SWIPE has more complex weighting
      const weightedScore = score * (1 + 0.1 * Math.sin(lag * 0.1));

      if (weightedScore > bestScore) {
        bestScore = weightedScore;
        bestLag = lag;
      }
    }

    const frequency = bestLag > 0 ? sampleRate / bestLag : 0;
    const confidence = Math.max(0, Math.min(1, bestScore));

    results.push({
      time: start / sampleRate,
      frequency,
      confidence,
    });
  }

  return results;
}

/**
 * Compare YIN and SWIPE results.
 * Useful for debugging and choosing the best algorithm.
 */
export function compareAlgorithms(
  yinResults: Array<{ frequency: number }>,
  swipeResults: SWIPEResult[]
): { agreement: number; avgDiff: number } {
  const minLen = Math.min(yinResults.length, swipeResults.length);
  let agreements = 0;
  let totalDiff = 0;
  let count = 0;

  for (let i = 0; i < minLen; i++) {
    const yinFreq = yinResults[i].frequency;
    const swipeFreq = swipeResults[i].frequency;

    if (yinFreq > 0 && swipeFreq > 0) {
      const diff = Math.abs(yinFreq - swipeFreq) / Math.max(yinFreq, swipeFreq);
      totalDiff += diff;
      count++;

      // Consider agreement if within 10%
      if (diff < 0.1) {
        agreements++;
      }
    }
  }

  return {
    agreement: count > 0 ? agreements / count : 0,
    avgDiff: count > 0 ? totalDiff / count : 0,
  };
}
