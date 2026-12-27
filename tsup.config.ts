import { defineConfig } from 'tsup';

export default defineConfig([
  {
    entry: ['src/index.ts'],
    format: ['esm', 'cjs'],
    dts: true,
    sourcemap: true,
    target: 'es2020',
    outDir: 'dist',
  },
  {
    entry: { vietqr: 'src/index.ts' },
    format: ['esm', 'iife'],
    globalName: 'VietQR',
    minify: true,
    target: 'es2018',
    outDir: 'dist/bundle',
    outExtension: ({ format }) => ({ js: format === 'iife' ? '.min.js' : '.esm.min.js' }),
  },
]);
