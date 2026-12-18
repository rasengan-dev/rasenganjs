import { defineConfig } from 'tsdown';

// cli.ts is the `rasengan-sitemap` bin (bin.js imports dist/cli.js);
// only index.ts is public API, but tsdown emits declarations for every entry.
export default defineConfig({
  entry: {
    index: 'src/index.ts',
    cli: 'src/cli.ts',
  },
  format: ['esm', 'cjs'],
  target: 'es2022',
  dts: true,
  // Emit .js (ESM, "type": "module") and .cjs / .d.cts (CJS), the names
  // package.json exports point at, instead of tsdown's .mjs default on Node.
  fixedExtension: false,
  // Keep a default export as `exports.default` in CJS (tsup's behaviour) rather
  // than turning it into `module.exports =`, which would break
  // `require('…').default` for existing consumers.
  cjsDefault: false,
  deps: { neverBundle: ['rasengan'] },
});
