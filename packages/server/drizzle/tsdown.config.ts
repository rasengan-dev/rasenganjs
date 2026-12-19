import { defineConfig } from 'tsdown';

// Two entries, mirroring the package's subpath exports: importing the
// core ("@rasenganjs/drizzle") must never pull in a specific driver's
// client package (see src/index.ts).
export default defineConfig({
  entry: {
    index: 'src/index.ts',
    futon: 'src/futon.ts',
    'drivers/node-postgres': 'src/drivers/node-postgres.ts',
    'drivers/d1': 'src/drivers/d1.ts',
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
      'drizzle-orm',
      'pg',
    ],
  },
});
