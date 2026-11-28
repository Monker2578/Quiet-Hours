import { defineConfig } from 'vitest/config';

export default defineConfig({
  // GitHub Pages serves the project at /<repo-name>/, so this must match the repo name.
  base: '/Quiet-Hours/',
  build: {
    outDir: 'dist',
    sourcemap: true,
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});