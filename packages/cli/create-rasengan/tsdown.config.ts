import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: {
    main: 'src/main.ts',
  },
  format: ['esm'],
  target: 'es2020',
  dts: true,
  // Emit .js (ESM, "type": "module") and .cjs / .d.cts (CJS), the names
  // package.json exports point at, instead of tsdown's .mjs default on Node.
  fixedExtension: false,
});
