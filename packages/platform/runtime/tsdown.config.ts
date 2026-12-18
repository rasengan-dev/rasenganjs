import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    'adapters/node/index': 'src/adapters/node/index.ts',
    'adapters/bun/index': 'src/adapters/bun/index.ts',
    'adapters/workerd/index': 'src/adapters/workerd/index.ts',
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
