Build "pitchline": a browser tool that records a short voice clip, estimates its pitch contour from scratch, and compares it with a reference contour.
Stack: Vite + TypeScript, Web Audio (AudioWorklet if needed), canvas for charts, Vitest + Playwright. No DSP libraries: implement the pitch estimator yourself. Ask before adding any dependency.
Scope:
- Record 1 to 3 seconds from the mic, or load a WAV file. Everything stays on the device.
- Pitch estimator: implement YIN (or autocorrelation with parabolic interpolation) per frame, with a voiced/unvoiced decision and median smoothing.
- Chart: pitch contour in semitones relative to the speaker's median, drawn over a reference contour.
- Reference contours: record your own, load a file, or pick one of 3 built-in synthetic examples (rising, falling, dip).
- Comparison: dynamic time warping distance between the two contours, plus a plain-language summary (for example "your contour rises later than the reference").
- Save and load a session as a JSON file.
Out of scope: speech recognition, accounts, cloud processing, any ML model.
Acceptance: unit tests on synthetic signals (sine, harmonic stack, noise) with the estimator's error in cents reported in the README; DTW tested on hand-made contours; Playwright test that loads a fixture WAV and checks the chart; installable PWA; README with GIF, algorithm notes, limitations (octave errors, noisy rooms) and a live link (GitHub Pages via Actions).
Explain each YIN step in a comment as you implement it. Flag any formula you are unsure about instead of guessing.
