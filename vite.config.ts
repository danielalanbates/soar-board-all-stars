// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// The console SDK is only bundled by `--mode board`; browser builds get a stand-in.
export default defineConfig(({ mode }) => ({
  base: './',
  resolve: {
    alias: {
      '#platform': fileURLToPath(
        new URL(mode === 'board' ? './src/input/platform-board.ts' : './src/input/platform-web.ts', import.meta.url),
      ),
    },
  },
  build: {
    outDir: mode === 'board' ? 'dist-board' : 'dist',
    target: 'es2022',
    modulePreload: false,
  },
  server: { port: 5199, strictPort: true, open: false },
  preview: { port: 5199, strictPort: true, open: false },
}));
