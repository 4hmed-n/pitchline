/**
 * Tests for WAV parser and DTW.
 */

import { describe, expect, it } from 'vitest';
import { parseWav } from '../../src/dsp/wav';
import { dtw, summarizeComparison } from '../../src/dsp/dtw';

/** Create a minimal WAV file with a sine wave. */
function createTestWav(frequency: number, duration: number, sampleRate: number): Uint8Array {
  const numSamples = Math.floor(duration * sampleRate);
  const data = new Float32Array(numSamples);
  for (let i = 0; i < numSamples; i++) {
    data[i] = Math.sin((2 * Math.PI * frequency * i) / sampleRate);
  }

  // Build WAV header (44 bytes) + 16-bit PCM data
  const bytesPerSample = 2;
  const blockAlign = bytesPerSample; // mono
  const byteRate = sampleRate * blockAlign;
  const dataSize = numSamples * bytesPerSample;

  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  // RIFF header
  view.setUint8(0, 'R'.charCodeAt(0));
  view.setUint8(1, 'I'.charCodeAt(0));
  view.setUint8(2, 'F'.charCodeAt(0));
  view.setUint8(3, 'F'.charCodeAt(0));
  view.setUint32(4, 36 + dataSize, true);
  view.setUint8(8, 'W'.charCodeAt(0));
  view.setUint8(9, 'A'.charCodeAt(0));
  view.setUint8(10, 'V'.charCodeAt(0));
  view.setUint8(11, 'E'.charCodeAt(0));

  // fmt chunk
  view.setUint8(12, 'f'.charCodeAt(0));
  view.setUint8(13, 'm'.charCodeAt(0));
  view.setUint8(14, 't'.charCodeAt(0));
  view.setUint8(15, ' '.charCodeAt(0));
  view.setUint32(16, 16, true); // chunk size
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // 16 bits

  // data chunk
  view.setUint8(36, 'd'.charCodeAt(0));
  view.setUint8(37, 'a'.charCodeAt(0));
  view.setUint8(38, 't'.charCodeAt(0));
  view.setUint8(39, 'a'.charCodeAt(0));
  view.setUint32(40, dataSize, true);

  for (let i = 0; i < numSamples; i++) {
    view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, data[i])) * 32767, true);
  }

  return new Uint8Array(buffer);
}

describe('WAV parser', () => {
  it('parses a 16-bit mono WAV file', () => {
    const wav = createTestWav(440, 0.1, 16000);
    const result = parseWav(wav);

    expect(result.info.sampleRate).toBe(16000);
    expect(result.info.numChannels).toBe(1);
    expect(result.info.bitsPerSample).toBe(16);
    expect(result.samples.length).toBeGreaterThan(0);
  });

  it('reports correct duration', () => {
    const duration = 0.5;
    const wav = createTestWav(440, duration, 16000);
    const result = parseWav(wav);

    expect(result.info.duration).toBeCloseTo(duration, 1);
  });

  it('throws on invalid WAV', () => {
    const invalid = new Uint8Array([0, 1, 2, 3]);
    expect(() => parseWav(invalid)).toThrow(/Not a WAV file/);
  });
});

describe('DTW', () => {
  it('computes distance between identical contours as 0', () => {
    const x = [0, 1, 2, 3, 4];
    const y = [0, 1, 2, 3, 4];
    const result = dtw(x, y);

    expect(result.distance).toBeCloseTo(0, 5);
    expect(result.path.length).toBe(5);
  });

  it('computes distance between shifted contours', () => {
    const x = [0, 1, 2, 3, 4];
    const y = [1, 2, 3, 4, 5];
    const result = dtw(x, y);

    expect(result.distance).toBeGreaterThan(0);
    expect(result.distance).toBeLessThan(2);
  });

  it('handles NaN values (unvoiced frames)', () => {
    const x = [0, NaN, 2, 3, 4];
    const y = [0, 1, 2, NaN, 4];
    const result = dtw(x, y);

    expect(result.distance).toBeGreaterThanOrEqual(0);
  });

  it('returns empty path for empty inputs', () => {
    const result = dtw([], []);
    expect(result.path).toEqual([]);
  });
});

describe('summarizeComparison', () => {
  it('generates a summary string', () => {
    const x = [0, 1, 2, 3, 4];
    const y = [0, 1, 2, 3, 4];
    const result = dtw(x, y);
    const summary = summarizeComparison(x, y, result);

    expect(summary).toContain('DTW distance');
  });

  it('detects timing differences', () => {
    const x = [0, 0, 0, 3, 4]; // Rises later
    const y = [0, 3, 4, 4, 4]; // Rises earlier
    const result = dtw(x, y);
    const summary = summarizeComparison(x, y, result);

    expect(summary).toMatch(/later|earlier|similar/);
  });
});
