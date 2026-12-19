import { defineConfig } from 'tsdown';

// Three entries, mirroring the package's subpath exports: importing the
// core ("@rasenganjs/openapi") must never pull in @rasenganjs/futon or
// @rasenganjs/server (see src/index.ts).
export default defineConfig({
  entry: {
    index: 'src/index.ts',
    futon: 'src/futon.ts',
    server: 'src/server.ts',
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
  deps: {
    neverBundle: [
      '@rasenganjs/futon',
      '@rasenganjs/server',
      '@rasenganjs/validators',
    ],
  },
});
