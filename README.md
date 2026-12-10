# pitchline

Browser tool that estimates pitch contours from audio using the YIN algorithm, then compares them with reference contours using Dynamic Time Warping.

## Features

- YIN pitch estimator (de Cheveigné & Kawahara 2002)
- SWIPE algorithm implementation
- Polyphony detection
- MIDI export from pitch contours
- Voice comparison between recordings
- 5 reference contours (rising, falling, dip, peak, valley)

## Getting Started

```bash
npm install
npm run dev
```

## Algorithm

YIN works in four steps:

1. Difference function d(τ) = Σ(x[j] − x[j+τ])²
2. Cumulative mean normalized difference d'(τ) = d(τ) / (1/τ · Σd(j))
3. Absolute threshold — find first τ where d'(τ) < 0.1
4. Parabolic interpolation for sub-sample precision

DTW computes optimal alignment between contours with Euclidean cost in semitone space, normalized by path length.

## Usage

1. Load a WAV file or record from microphone
2. Select a reference contour
3. View the comparison chart and summary

## Limitations

- Microphone recording produces WebM; WAV decoding required for analysis
- Octave errors possible with noisy input
- Polyphony detection is basic (harmonic analysis only)

## Live Demo

https://4hmed-n.github.io/pitchline/

## License

MIT
