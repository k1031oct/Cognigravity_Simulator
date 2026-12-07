import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    ssr: 'scripts/debugRunCli.mjs',
    outDir: 'release',
    emptyOutDir: false,
    minify: false,
    rollupOptions: {
      external: ['node:fs', 'node:path', 'node:readline'],
      output: {
        format: 'cjs',
        entryFileNames: 'debug-runner.cjs',
      },
    },
  },
});
