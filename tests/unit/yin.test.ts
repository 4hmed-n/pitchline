/**
 * Tests for YIN pitch estimator using synthetic signals.
 */

import { describe, expect, it } from 'vitest';
import { estimatePitch, hzToSemitones, medianSmooth } from '../../src/dsp/yin';

/** Generate a sine wave at a given frequency. */
function sineWave(frequency: number, duration: number, sampleRate: number): Float32Array {
  const numSamples = Math.floor(duration * sampleRate);
  const samples = new Float32Array(numSamples);
  for (let i = 0; i < numSamples; i++) {
    samples[i] = Math.sin((2 * Math.PI * frequency * i) / sampleRate);
  }
  return samples;
}

/** Generate a harmonic stack (fundamental + harmonics). */
function harmonicStack(fundamental: number, duration: number, sampleRate: number, numHarmonics = 4): Float32Array {
  const numSamples = Math.floor(duration * sampleRate);
  const samples = new Float32Array(numSamples);
  for (let h = 1; h <= numHarmonics; h++) {
    const amplitude = 1 / h;
    for (let i = 0; i < numSamples; i++) {
      samples[i] += amplitude * Math.sin((2 * Math.PI * fundamental * h * i) / sampleRate);
    }
  }
  // Normalize
  const max = Math.max(...samples.map(Math.abs));
  if (max > 0) {
    for (let i = 0; i < numSamples; i++) samples[i] /= max;
  }
  return samples;
}

/** Generate white noise. */
function whiteNoise(duration: number, sampleRate: number): Float32Array {
  const numSamples = Math.floor(duration * sampleRate);
  const samples = new Float32Array(numSamples);
  for (let i = 0; i < numSamples; i++) {
    samples[i] = Math.random() * 2 - 1;
  }
  return samples;
}

describe('YIN pitch estimator', () => {
  const sampleRate = 16000;
  const duration = 0.5; // 500ms

  it('estimates pitch of a 200 Hz sine wave within 5% error', () => {
    const samples = sineWave(200, duration, sampleRate);
    const frames = estimatePitch(samples, { sampleRate });

    const voicedFrames = frames.filter((f) => f.voiced);
    expect(voicedFrames.length).toBeGreaterThan(0);

    const avgFreq = voicedFrames.reduce((sum, f) => sum + f.frequency, 0) / voicedFrames.length;
    const errorPercent = Math.abs(avgFreq - 200) / 200;
    expect(errorPercent).toBeLessThan(0.05); // Within 5%
  });

  it('estimates pitch of a 440 Hz sine wave within 5% error', () => {
    const samples = sineWave(440, duration, sampleRate);
    const frames = estimatePitch(samples, { sampleRate });

    const voicedFrames = frames.filter((f) => f.voiced);
    expect(voicedFrames.length).toBeGreaterThan(0);

    const avgFreq = voicedFrames.reduce((sum, f) => sum + f.frequency, 0) / voicedFrames.length;
    const errorPercent = Math.abs(avgFreq - 440) / 440;
    expect(errorPercent).toBeLessThan(0.05);
  });

  it('estimates pitch of a harmonic stack', () => {
    const fundamental = 150;
    const samples = harmonicStack(fundamental, duration, sampleRate);
    const frames = estimatePitch(samples, { sampleRate });

    const voicedFrames = frames.filter((f) => f.voiced);
    expect(voicedFrames.length).toBeGreaterThan(0);

    const avgFreq = voicedFrames.reduce((sum, f) => sum + f.frequency, 0) / voicedFrames.length;
    const errorPercent = Math.abs(avgFreq - fundamental) / fundamental;
    expect(errorPercent).toBeLessThan(0.1); // Within 10% for harmonic stack
  });

  it('marks white noise as unvoiced', () => {
    const samples = whiteNoise(duration, sampleRate);
    const frames = estimatePitch(samples, { sampleRate });

    const voicedFrames = frames.filter((f) => f.voiced);
    // Most frames should be unvoiced (allow some false positives)
    expect(voicedFrames.length).toBeLessThan(frames.length * 0.3);
  });

  it('reports aperiodicity near 0 for periodic signals', () => {
    const samples = sineWave(300, duration, sampleRate);
    const frames = estimatePitch(samples, { sampleRate });

    const voicedFrames = frames.filter((f) => f.voiced);
    expect(voicedFrames.length).toBeGreaterThan(0);

    const avgAperiodicity = voicedFrames.reduce((sum, f) => sum + f.aperiodicity, 0) / voicedFrames.length;
    expect(avgAperiodicity).toBeLessThan(0.3);
  });

  it('reports aperiodicity near 1 for noise', () => {
    const samples = whiteNoise(duration, sampleRate);
    const frames = estimatePitch(samples, { sampleRate });

    // Check aperiodicity of first few frames
    const firstFrames = frames.slice(0, 5);
    const avgAperiodicity = firstFrames.reduce((sum, f) => sum + f.aperiodicity, 0) / firstFrames.length;
    expect(avgAperiodicity).toBeGreaterThan(0.5);
  });
});

describe('medianSmooth', () => {
  it('smooths a noisy signal', () => {
    const noisy = [100, 102, 200, 101, 99, 103, 100];
    const smoothed = medianSmooth(noisy, 3);

    // The outlier (200) should be replaced
    expect(smoothed[2]).toBeLessThan(150);
  });

  it('preserves constant signals', () => {
    const constant = [100, 100, 100, 100, 100];
    const smoothed = medianSmooth(constant, 3);
    expect(smoothed).toEqual(constant);
  });

  it('handles NaN values', () => {
    const withNaN = [100, NaN, 102, 101, 99];
    const smoothed = medianSmooth(withNaN, 3);
    // NaN should be replaced by median of neighbors
    expect(isNaN(smoothed[1])).toBe(false);
  });
});

describe('hzToSemitones', () => {
  it('converts 440 Hz to 0 semitones relative to 440 Hz', () => {
    expect(hzToSemitones(440, 440)).toBe(0);
  });

  it('converts 880 Hz to 12 semitones relative to 440 Hz', () => {
    expect(hzToSemitones(880, 440)).toBeCloseTo(12, 5);
  });

  it('converts 220 Hz to -12 semitones relative to 440 Hz', () => {
    expect(hzToSemitones(220, 440)).toBeCloseTo(-12, 5);
  });

  it('returns NaN for NaN input', () => {
    expect(isNaN(hzToSemitones(NaN, 440))).toBe(true);
    expect(isNaN(hzToSemitones(440, NaN))).toBe(true);
  });
});
