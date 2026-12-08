/**
 * Minimal PCM WAV parser.
 *
 * Supports 8/16/24/32-bit int and 32-bit float, mono and stereo.
 * Returns mono Float32Array samples (stereo is downmixed).
 */

export interface WavInfo {
  sampleRate: number;
  numChannels: number;
  bitsPerSample: number;
  numSamples: number;
  duration: number;
}

export interface WavFile {
  info: WavInfo;
  samples: Float32Array;
}

/**
 * Parse a WAV file from bytes.
 */
export function parseWav(bytes: Uint8Array): WavFile {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  // Check RIFF header
  const riff = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3));
  if (riff !== 'RIFF') throw new Error('Not a WAV file: missing RIFF header');

  const wave = String.fromCharCode(view.getUint8(8), view.getUint8(9), view.getUint8(10), view.getUint8(11));
  if (wave !== 'WAVE') throw new Error('Not a WAV file: missing WAVE header');

  // Find fmt chunk
  let offset = 12;
  let sampleRate = 0;
  let numChannels = 0;
  let bitsPerSample = 0;
  let audioFormat = 1; // 1 = PCM, 3 = float

  while (offset < bytes.length) {
    const chunkId = String.fromCharCode(view.getUint8(offset), view.getUint8(offset + 1), view.getUint8(offset + 2), view.getUint8(offset + 3));
    const chunkSize = view.getUint32(offset + 4, true);

    if (chunkId === 'fmt ') {
      audioFormat = view.getUint16(offset + 8, true);
      numChannels = view.getUint16(offset + 10, true);
      sampleRate = view.getUint32(offset + 12, true);
      bitsPerSample = view.getUint16(offset + 22, true);
    }

    if (chunkId === 'data') {
      offset += 8; // Skip chunk header to get to audio data
      break;
    }

    offset += 8 + chunkSize;
  }

  // Read audio data
  const bytesPerSample = bitsPerSample / 8;
  const numSamples = Math.floor((bytes.length - offset) / (numChannels * bytesPerSample));
  const samples = new Float32Array(numSamples);

  const maxVal = audioFormat === 3 ? 1 : Math.pow(2, bitsPerSample - 1) - 1;

  for (let i = 0; i < numSamples; i++) {
    let sum = 0;
    for (let ch = 0; ch < numChannels; ch++) {
      const sampleOffset = offset + (i * numChannels + ch) * bytesPerSample;
      let sample = 0;

      if (bitsPerSample === 8) {
        sample = view.getUint8(sampleOffset) - 128;
      } else if (bitsPerSample === 16) {
        sample = view.getInt16(sampleOffset, true);
      } else if (bitsPerSample === 24) {
        const b0 = view.getUint8(sampleOffset);
        const b1 = view.getUint8(sampleOffset + 1);
        const b2 = view.getUint8(sampleOffset + 2);
        sample = (b0 | (b1 << 8) | (b2 << 16)) - (b2 & 0x80 ? 0x1000000 : 0);
      } else if (bitsPerSample === 32) {
        if (audioFormat === 3) {
          sample = view.getFloat32(sampleOffset, true);
        } else {
          sample = view.getInt32(sampleOffset, true);
        }
      }

      sum += sample / maxVal;
    }
    samples[i] = sum / numChannels; // Downmix to mono
  }

  return {
    info: {
      sampleRate,
      numChannels,
      bitsPerSample,
      numSamples,
      duration: numSamples / sampleRate,
    },
    samples,
  };
}
