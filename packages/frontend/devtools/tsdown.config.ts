import { defineConfig } from 'tsdown';

// One entry point. react and react-dom are peer dependencies: the devtools
// render with the React of the application (RFC-0019, section 9).
export default defineConfig({
  entry: { index: 'src/index.ts' },
  format: ['esm', 'cjs'],
  target: 'es2022',
  dts: true,
  // Emit .js (ECMAScript modules, "type": "module") and .cjs / .d.cts
  // (CommonJS), the names package.json exports point at.
  fixedExtension: false,
  cjsDefault: false,
  deps: {
    neverBundle: [
      /^react($|\/)/,
      /^react-dom($|\/)/,
      /^@rasenganjs\/router($|\/)/,
    ],
  },
});
