import { defineConfig } from 'vitest/config';

// `base: './'` keeps every asset reference relative so the same build works on
// localhost and under a GitHub Pages sub-path such as /pitchline/.
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    outDir: 'dist',
    sourcemap: true,
  },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
});
