import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    // Separate entry so `node:fs` never reaches the main bundle (RFC-0002).
    'upload/disk': 'src/upload/disk.ts',
  },
  format: ['esm', 'cjs'],
  dts: true,
  // Emit .js (ESM, "type": "module") and .cjs / .d.cts (CJS), the names
  // package.json exports point at, instead of tsdown's .mjs default on Node.
  fixedExtension: false,
  // Keep a default export as `exports.default` in CJS (tsup's behaviour) rather
  // than turning it into `module.exports =`, which would break
  // `require('…').default` for existing consumers.
  cjsDefault: false,
});
