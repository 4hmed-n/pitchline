/**
 * MIDI export for pitch contours.
 *
 * Converts pitch detection results to MIDI format.
 * Simple implementation - creates a basic MIDI file with one note per frame.
 *
 * MIDI format basics:
 * - Header chunk: format, tracks, division
 * - Track chunk: events (note on, note off, etc)
 *
 * This creates a simple monophonic MIDI file.
 */

export interface MIDIConfig {
  tempo: number;  // BPM, default 120
  velocity: number;  // 0-127, default 100
  minNote: number;  // MIDI note number, default 21 (A0)
  maxNote: number;  // MIDI note number, default 108 (C8)
}

/**
 * Convert frequency in Hz to MIDI note number.
 */
export function frequencyToMIDI(freq: number): number {
  if (freq <= 0) return 0;
  return Math.round(69 + 12 * Math.log2(freq / 440));
}

/**
 * Convert MIDI note number to frequency.
 */
export function midiToFrequency(note: number): number {
  return 440 * Math.pow(2, (note - 69) / 12);
}

/**
 * Generate a simple MIDI file from pitch contour.
 *
 * @param pitchFrames Array of { time, frequency } objects
 * @param config MIDI configuration
 * @returns MIDI file as Uint8Array
 */
export function generateMIDI(
  pitchFrames: Array<{ time: number; frequency: number }>,
  config: MIDIConfig = { tempo: 120, velocity: 100, minNote: 21, maxNote: 108 }
): Uint8Array {
  const { tempo, velocity, minNote, maxNote } = config;

  // Filter out invalid frequencies
  const validFrames = pitchFrames.filter(f => f.frequency > 0);
  if (validFrames.length === 0) {
    return new Uint8Array(0);
  }

  // Convert to MIDI notes
  const notes = validFrames.map(f => {
    let note = frequencyToMIDI(f.frequency);
    note = Math.max(minNote, Math.min(maxNote, note));
    return { time: f.time, note, velocity };
  });

  // Build MIDI file
  const ticksPerBeat = 480;
  const beatsPerSecond = tempo / 60;
  const ticksPerSecond = ticksPerBeat * beatsPerSecond;

  // Header chunk
  const header = [
    0x4D, 0x54, 0x68, 0x64, // "MThd"
    0x00, 0x00, 0x00, 0x06, // Header size
    0x00, 0x00,             // Format 0 (single track)
    0x00, 0x01,             // One track
    (ticksPerBeat >> 8) & 0xFF, ticksPerBeat & 0xFF,  // Division
  ];

  // Track events
  const events: number[] = [];
  let lastTime = 0;

  for (const note of notes) {
    const tickTime = Math.floor(note.time * ticksPerSecond);
    const delta = tickTime - lastTime;
    lastTime = tickTime;

    // Note on event
    events.push(...encodeVariableLength(delta));
    events.push(0x90, note.note, note.velocity);

    // Note off event (short duration)
    events.push(...encodeVariableLength(100));  // 100 ticks duration
    events.push(0x80, note.note, 0);
  }

  // End of track
  events.push(0x00, 0xFF, 0x2F, 0x00);

  // Track chunk
  const track = [
    0x4D, 0x54, 0x72, 0x6B, // "MTrk"
    (events.length >> 24) & 0xFF,
    (events.length >> 16) & 0xFF,
    (events.length >> 8) & 0xFF,
    events.length & 0xFF,
    ...events,
  ];

  return new Uint8Array([...header, ...track]);
}

/**
 * Encode a number as MIDI variable-length quantity.
 */
function encodeVariableLength(value: number): number[] {
  if (value < 0) value = 0;

  const bytes: number[] = [];
  bytes.push(value & 0x7F);
  value >>= 7;

  while (value > 0) {
    bytes.push((value & 0x7F) | 0x80);
    value >>= 7;
  }

  return bytes.reverse();
}
