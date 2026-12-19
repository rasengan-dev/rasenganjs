import { defineConfig } from 'tsdown';

export default defineConfig({
  // unbundle transpiles each source file to its own output file,
  // mirroring src/'s directory structure under dist/ — required because
  // several internal call sites (vite.config.ts, cli/index.ts,
  // core/config/vite/defaults.ts, server/dev/server.ts) resolve sibling
  // modules by their exact compiled path (e.g.
  // dist/entries/server/entry.server.js). Bundling into a handful of
  // entries would break every one of those paths.
  entry: [
    'src/**/*.ts',
    'src/**/*.tsx',
    // src/scripts/** ships as plain .js (build-command.js is spawned
    // directly by cli/index.ts's `node dist/scripts/build-command`) —
    // still needs to land in dist/ alongside the compiled output.
    'src/**/*.js',
    '!src/**/*.test.ts',
    '!src/**/*.test.tsx',
    '!src/__tests__/**',
  ],
  format: ['esm'],
  unbundle: true,
  sourcemap: false,
  outDir: 'dist',
  target: 'es2022',
  dts: true,
  // Emit .js (the names package.json exports and the internal call sites
  // above use) instead of tsdown's .mjs default on Node.
  fixedExtension: false,
  // Keep `import './error-overlay.css'` as written in the output: the app's
  // Vite build processes it, and build:copy-assets copies the file next to
  // the compiled module.
  deps: { neverBundle: [/\.css$/] },
});
