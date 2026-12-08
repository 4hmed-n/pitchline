/**
 * YIN pitch estimation algorithm.
 *
 * Reference: de Cheveigné, A., & Kawahara, H. (2002).
 * "YIN, a fundamental frequency estimator for speech and music."
 * Journal of the Acoustical Society of America, 111(4), 1917-1930.
 *
 * Steps:
 * 1. Difference function d(tau)
 * 2. Cumulative mean normalized difference d'(tau)
 * 3. Absolute threshold: find first tau where d'(tau) < threshold
 * 4. Parabolic interpolation for sub-sample precision
 */

export interface YinConfig {
  /** Sample rate in Hz. */
  sampleRate: number;
  /** Frame size in samples (default 1024). */
  frameSize?: number;
  /** Hop size in samples (default frameSize/4). */
  hopSize?: number;
  /** YIN absolute threshold (default 0.1). */
  threshold?: number;
  /** Minimum frequency in Hz (default 50). */
  minFreq?: number;
  /** Maximum frequency in Hz (default 500). */
  maxFreq?: number;
}

export interface PitchFrame {
  /** Frame index. */
  index: number;
  /** Time in seconds. */
  time: number;
  /** Estimated frequency in Hz, or NaN if unvoiced. */
  frequency: number;
  /** YIN aperiodicity value (0 = periodic, 1 = aperiodic). */
  aperiodicity: number;
  /** True if the frame is voiced. */
  voiced: boolean;
}

/**
 * Compute the difference function d(tau) for a frame.
 *
 * d(tau) = sum_{j=1}^{W} (x[j] - x[j+tau])^2
 */
function differenceFunction(frame: Float32Array, tau: number): number {
  let sum = 0;
  const W = frame.length - tau;
  for (let j = 0; j < W; j++) {
    const diff = frame[j] - frame[j + tau];
    sum += diff * diff;
  }
  return sum;
}

/**
 * Compute the cumulative mean normalized difference function d'(tau).
 *
 * d'(tau) = d(tau) / (1/tau * sum_{j=1}^{tau} d(j))
 */
function cumulativeMeanNormalizedDifference(frame: Float32Array, tauMax: number): Float32Array {
  const dPrime = new Float32Array(tauMax + 1);
  dPrime[0] = 1; // d'(0) is undefined, set to 1

  let runningSum = 0;
  for (let tau = 1; tau <= tauMax; tau++) {
    const dTau = differenceFunction(frame, tau);
    runningSum += dTau;
    dPrime[tau] = tau === 0 ? 1 : dTau / (runningSum / tau);
  }

  return dPrime;
}

/**
 * Find the first tau where d'(tau) < threshold, then refine with parabolic interpolation.
 */
function absoluteThreshold(dPrime: Float32Array, threshold: number): { tau: number; aperiodicity: number } {
  // Find first local minimum below threshold
  let tau = -1;
  for (let t = 2; t < dPrime.length - 1; t++) {
    if (dPrime[t] < threshold && dPrime[t] <= dPrime[t - 1] && dPrime[t] <= dPrime[t + 1]) {
      tau = t;
      break;
    }
  }

  // If no tau found below threshold, use the global minimum
  if (tau === -1) {
    let minVal = Infinity;
    for (let t = 1; t < dPrime.length; t++) {
      if (dPrime[t] < minVal) {
        minVal = dPrime[t];
        tau = t;
      }
    }
  }

  // Parabolic interpolation for sub-sample precision
  const tauRefined = parabolicInterpolation(dPrime, tau);
  const aperiodicity = dPrime[tau] ?? 1;

  return { tau: tauRefined, aperiodicity };
}

/**
 * Parabolic interpolation around a minimum for sub-sample precision.
 */
function parabolicInterpolation(dPrime: Float32Array, tau: number): number {
  if (tau <= 0 || tau >= dPrime.length - 1) return tau;

  const x0 = dPrime[tau - 1] ?? 0;
  const x1 = dPrime[tau] ?? 0;
  const x2 = dPrime[tau + 1] ?? 0;

  const denominator = x0 - 2 * x1 + x2;
  if (Math.abs(denominator) < 1e-10) return tau;

  const delta = 0.5 * (x0 - x2) / denominator;
  return tau + delta;
}

/**
 * Estimate pitch using the YIN algorithm.
 *
 * @param samples - Audio samples (mono, Float32Array).
 * @param config - YIN configuration.
 * @returns Array of PitchFrame, one per frame.
 */
export function estimatePitch(samples: Float32Array, config: YinConfig): PitchFrame[] {
  const {
    sampleRate,
    frameSize = 1024,
    hopSize = frameSize / 4,
    threshold = 0.1,
    minFreq = 50,
    maxFreq = 500,
  } = config;

  const tauMin = Math.floor(sampleRate / maxFreq);
  const tauMax = Math.floor(sampleRate / minFreq);

  const frames: PitchFrame[] = [];
  const numFrames = Math.floor((samples.length - frameSize) / hopSize) + 1;

  for (let i = 0; i < numFrames; i++) {
    const start = i * hopSize;
    const frame = samples.subarray(start, start + frameSize);

    // Apply Hanning window
    const windowed = new Float32Array(frameSize);
    for (let j = 0; j < frameSize; j++) {
      windowed[j] = frame[j] * 0.5 * (1 - Math.cos((2 * Math.PI * j) / (frameSize - 1)));
    }

    const dPrime = cumulativeMeanNormalizedDifference(windowed, tauMax);
    const { tau, aperiodicity } = absoluteThreshold(dPrime, threshold);

    const frequency = tau > 0 ? sampleRate / tau : NaN;
    const voiced = !isNaN(frequency) && frequency >= minFreq && frequency <= maxFreq && aperiodicity < 0.5;

    frames.push({
      index: i,
      time: start / sampleRate,
      frequency: voiced ? frequency : NaN,
      aperiodicity,
      voiced,
    });
  }

  return frames;
}

/**
 * Apply median smoothing to a pitch contour.
 *
 * @param frequencies - Array of frequencies (NaN for unvoiced).
 * @param windowSize - Median window size (default 5).
 * @returns Smoothed frequencies.
 */
export function medianSmooth(frequencies: number[], windowSize = 5): number[] {
  const halfWindow = Math.floor(windowSize / 2);
  const smoothed: number[] = [];

  for (let i = 0; i < frequencies.length; i++) {
    const window: number[] = [];
    for (let j = Math.max(0, i - halfWindow); j <= Math.min(frequencies.length - 1, i + halfWindow); j++) {
      const f = frequencies[j];
      if (!isNaN(f)) window.push(f);
    }

    if (window.length === 0) {
      smoothed.push(NaN);
    } else {
      window.sort((a, b) => a - b);
      smoothed.push(window[Math.floor(window.length / 2)]);
    }
  }

  return smoothed;
}

/**
 * Convert frequency in Hz to semitones relative to a reference frequency.
 */
export function hzToSemitones(frequency: number, reference: number): number {
  if (isNaN(frequency) || isNaN(reference) || frequency <= 0 || reference <= 0) return NaN;
  return 12 * Math.log2(frequency / reference);
}
