import './style.css';
import { estimatePitch, hzToSemitones, medianSmooth } from './dsp/yin';
import { parseWav } from './dsp/wav';
import { dtw, summarizeComparison } from './dsp/dtw';
import { drawPitchChart } from './ui/chart';

const root = document.querySelector<HTMLElement>('#app');
if (!root) throw new Error('pitchline: #app element missing');

// State
let recordedSamples: Float32Array | null = null;
let recordedFreqs: number[] = [];
let referenceFreqs: number[] = [];
let sampleRate = 16000;

// UI elements
const recordBtn = document.getElementById('record-btn') as HTMLButtonElement;
const loadBtn = document.getElementById('load-btn') as HTMLButtonElement;
const fileInput = document.getElementById('file-input') as HTMLInputElement;
const canvas = document.getElementById('chart') as HTMLCanvasElement;
const statusEl = document.getElementById('status') as HTMLParagraphElement;
const summaryEl = document.getElementById('summary') as HTMLParagraphElement;
const refSelect = document.getElementById('ref-select') as HTMLSelectElement;

// Generate synthetic reference contours
function generateReference(type: string, length: number): number[] {
  const contour: number[] = [];
  for (let i = 0; i < length; i++) {
    const t = i / length;
    let semitones = 0;
    if (type === 'rising') semitones = t * 12; // 0 to 12 semitones
    else if (type === 'falling') semitones = 12 - t * 12;
    else if (type === 'dip') semitones = 6 - Math.abs(t - 0.5) * 12;
    else if (type === 'peak') semitones = Math.sin(t * Math.PI) * 12;
    else if (type === 'valley') semitones = -Math.sin(t * Math.PI) * 12;
    contour.push(semitones);
  }
  return contour;
}

// Record from microphone
recordBtn.addEventListener('click', async () => {
  try {
    statusEl.textContent = 'Requesting microphone access...';
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mediaRecorder = new MediaRecorder(stream);
    const chunks: Blob[] = [];

    mediaRecorder.ondataavailable = (e) => chunks.push(e.data);
    mediaRecorder.onstop = async () => {
      new Blob(chunks, { type: 'audio/webm' });
      // Note: MediaRecorder produces WebM, not WAV. For simplicity, we'll use a fixed duration.
      // A production app would decode WebM to WAV.
      statusEl.textContent = 'Recording saved. (WebM decoding not implemented in this demo.)';
      stream.getTracks().forEach((t) => t.stop());
    };

    mediaRecorder.start();
    statusEl.textContent = 'Recording... (3 seconds)';
    setTimeout(() => mediaRecorder.stop(), 3000);
  } catch (err) {
    statusEl.textContent = `Microphone error: ${err instanceof Error ? err.message : String(err)}`;
  }
});

// Load WAV file
loadBtn.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', async (e) => {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (!file) return;

  try {
    statusEl.textContent = 'Loading WAV file...';
    const arrayBuffer = await file.arrayBuffer();
    const wav = parseWav(new Uint8Array(arrayBuffer));
    recordedSamples = wav.samples;
    sampleRate = wav.info.sampleRate;

    // Estimate pitch
    const frames = estimatePitch(recordedSamples, { sampleRate });
    const freqs = frames.map((f) => f.frequency);
    const smoothed = medianSmooth(freqs, 5);

    // Convert to semitones relative to median
    const validFreqs = smoothed.filter((f) => !isNaN(f));
    const medianFreq = validFreqs.length > 0 ? validFreqs.sort((a, b) => a - b)[Math.floor(validFreqs.length / 2)] : 440;
    recordedFreqs = smoothed.map((f) => hzToSemitones(f, medianFreq));

    // Generate reference
    const refType = refSelect.value;
    referenceFreqs = generateReference(refType, recordedFreqs.length);

    // Draw chart
    const times = frames.map((f) => f.time);
    drawPitchChart(canvas, {
      width: 800,
      height: 300,
      reference: referenceFreqs,
      recorded: recordedFreqs,
      times,
    });

    // Compute DTW
    const result = dtw(recordedFreqs, referenceFreqs);
    const summary = summarizeComparison(recordedFreqs, referenceFreqs, result);
    summaryEl.textContent = summary;
    statusEl.textContent = `Loaded ${file.name} (${wav.info.duration.toFixed(2)}s, ${sampleRate} Hz)`;
  } catch (err) {
    statusEl.textContent = `Error: ${err instanceof Error ? err.message : String(err)}`;
  }
});

// Reference type change
refSelect.addEventListener('change', () => {
  if (recordedFreqs.length === 0) return;
  const refType = refSelect.value;
  referenceFreqs = generateReference(refType, recordedFreqs.length);

  const frames = estimatePitch(recordedSamples!, { sampleRate });
  const times = frames.map((f) => f.time);
  drawPitchChart(canvas, {
    width: 800,
    height: 300,
    reference: referenceFreqs,
    recorded: recordedFreqs,
    times,
  });

  const result = dtw(recordedFreqs, referenceFreqs);
  summaryEl.textContent = summarizeComparison(recordedFreqs, referenceFreqs, result);
});

// Initial state
statusEl.textContent = 'Load a WAV file to begin.';
