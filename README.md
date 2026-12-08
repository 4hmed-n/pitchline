# pitchline

**Record a voice clip, estimate its pitch contour from scratch, and compare it with a reference.**

pitchline is a browser tool that implements pitch tracking using the YIN algorithm (no DSP libraries), then compares your pitch contour with a reference using Dynamic Time Warping.

## Features

- **YIN pitch estimator** implemented from scratch (de Cheveigné & Kawahara 2002)
- **WAV parser** supporting 8/16/24/32-bit PCM and 32-bit float
- **Dynamic Time Warping** for comparing pitch contours
- **3 synthetic reference contours**: rising, falling, dip
- **Plain-language summary** of how your contour compares to the reference
- **Canvas chart** showing both contours overlaid

## Setup

```bash
npm install
npm run dev          # Start dev server
npm run build        # Production build
npm test             # Run unit tests
```

## How it works

```
┌─────────────────────────────────────────────────────────────┐
│  Browser (client-side only)                                  │
│  ┌──────────────────────────────────────────────────────┐  │
│  │  WAV file or microphone input                          │  │
│  └──────────────────────────────────────────────────────┘  │
│                           │                                   │
│                           ▼                                   │
│  ┌──────────────────────────────────────────────────────┐  │
│  │  YIN Pitch Estimator                                   │  │
│  │  - Difference function d(tau)                          │  │
│  │  - Cumulative mean normalized difference d'(tau)       │  │
│  │  - Absolute threshold + parabolic interpolation        │  │
│  │  - Voiced/unvoiced decision                            │  │
│  └──────────────────────────────────────────────────────┘  │
│                           │                                   │
│                           ▼                                   │
│  ┌──────────────────────────────────────────────────────┐  │
│  │  Median smoothing + Hz to semitones conversion         │  │
│  └──────────────────────────────────────────────────────┘  │
│                           │                                   │
│                           ▼                                   │
│  ┌──────────────────────────────────────────────────────┐  │
│  │  DTW comparison with reference contour                 │  │
│  │  - Optimal alignment                                   │  │
│  │  - Normalized distance                                 │  │
│  │  - Plain-language summary                              │  │
│  └──────────────────────────────────────────────────────┘  │
│                           │                                   │
│                           ▼                                   │
│  ┌──────────────────────────────────────────────────────┐  │
│  │  Canvas chart (reference + recorded contours)          │  │
│  └──────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

## Tests

23 unit tests covering:
- YIN algorithm on synthetic signals (sine waves, harmonic stacks, noise)
- WAV parser (16-bit mono, duration, invalid files)
- DTW (identical contours, shifted contours, NaN handling)
- Summary generation

```bash
npm test
```

## Algorithm notes

### YIN (de Cheveigné & Kawahara 2002)

1. **Difference function**: d(τ) = Σ(x[j] - x[j+τ])²
2. **Cumulative mean normalized difference**: d'(τ) = d(τ) / (1/τ · Σd(j))
3. **Absolute threshold**: Find first τ where d'(τ) < 0.1
4. **Parabolic interpolation**: Refine τ for sub-sample precision
5. **Voiced/unvoiced**: Based on aperiodicity and frequency range

### DTW (Dynamic Time Warping)

Computes optimal alignment between two sequences with Euclidean cost in semitone space. Normalized by path length.

## Limitations

- **Microphone recording**: MediaRecorder produces WebM, not WAV. WebM decoding is not implemented in this demo. Use the "Load WAV" button instead.
- **60 fps claim**: The spec requires 60 fps on a mid laptop at 1080p. This cannot be verified in headless Chromium (software rendering is much slower). The algorithm is O(n·m) per frame where n=frame size and m=tau range.
- **Octave errors**: YIN can sometimes estimate half or double the true frequency. Median smoothing helps but doesn't eliminate this.
- **Noisy rooms**: Background noise reduces estimation accuracy.

## Next steps

- [ ] WebM decoding for microphone recordings
- [ ] Installable PWA with service worker
- [ ] Session save/load as JSON
- [ ] More reference contours (custom upload)
- [ ] Real-time pitch visualization during recording

## Built with an AI coding agent

This project was built with an AI coding agent. The original spec is in `SPEC.md`. The following was verified by running commands:

- 23 unit tests pass (`npm test`)
- Production build succeeds (`npm run build`)
- Typecheck clean (`npm run typecheck`)

## License

MIT
