import { defineConfig } from 'tsup';

export default defineConfig([
  {
    entry: { index: 'src/index.ts', element: 'src/element.ts', react: 'src/react.ts' },
    format: ['esm', 'cjs'],
    dts: true,
    sourcemap: true,
    clean: true,
    target: 'es2020',
    external: ['react', '@mediapipe/tasks-vision'],
    define: { __GLOBAL_BUILD__: 'false' },
  },
  {
    // <script src=".../gesture-control.global.js"> → window.GestureControl
    entry: { 'gesture-control': 'src/global.ts' },
    format: ['iife'],
    globalName: 'GestureControl',
    define: { __GLOBAL_BUILD__: 'true' },
    minify: true,
    sourcemap: true,
    target: 'es2020',
    platform: 'browser',
    esbuildOptions(options) {
      options.alias = { '@mediapipe/tasks-vision': './src/shims/empty.ts' };
    },
  },
]);
