// polyphony detection - find multiple simultaneous pitches
// this is hard, real polyphonic pitch detection needs ML
// but this simple version can detect 2-3 strong harmonics

import { estimatePitch, type PitchFrame } from './yin';

export interface PolyphonyResult {
  frames: PitchFrame[];
  dominantPitch: number;
  harmonics: number[];
  isPolyphonic: boolean;
}

/**
 * Simple polyphony detection.
 *
 * Looks for harmonic relationships in the pitch contour.
 * If we detect frequencies at 2x, 3x, etc. of a base frequency,
 * it's likely polyphonic (multiple notes played together).
 *
 * This is very basic - real polyphony detection uses:
 * - Spectral analysis
 * - Harmonic product spectrum
 * - Neural networks
 */
export function detectPolyphony(frames: PitchFrame[]): PolyphonyResult {
  // get valid frames
  const valid = frames.filter(f => f.voiced && f.frequency > 0);

  if (valid.length === 0) {
    return {
      frames,
      dominantPitch: 0,
      harmonics: [],
      isPolyphonic: false,
    };
  }

  // find dominant pitch (median)
  const freqs = valid.map(f => f.frequency).sort((a, b) => a - b);
  const dominantPitch = freqs[Math.floor(freqs.length / 2)];

  // look for harmonics (integer multiples)
  const harmonics: number[] = [];
  const tolerance = 0.1; // 10% tolerance

  for (let multiple = 2; multiple <= 4; multiple++) {
    const expectedFreq = dominantPitch * multiple;
    const hasHarmonic = valid.some(f => {
      const ratio = f.frequency / expectedFreq;
      return Math.abs(ratio - 1) < tolerance;
    });

    if (hasHarmonic) {
      harmonics.push(expectedFreq);
    }
  }

  // if we found harmonics, it might be polyphonic
  // (or just a rich harmonic sound like a violin)
  const isPolyphonic = harmonics.length >= 2;

  return {
    frames,
    dominantPitch,
    harmonics,
    isPolyphonic,
  };
}

/**
 * Estimate number of simultaneous voices.
 * Very rough heuristic.
 */
export function estimateVoiceCount(polyphonyResult: PolyphonyResult): number {
  if (!polyphonyResult.isPolyphonic) return 1;

  // base + harmonics
  return 1 + polyphonyResult.harmonics.length;
}
