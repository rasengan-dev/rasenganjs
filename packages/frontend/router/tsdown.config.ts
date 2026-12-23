import { defineConfig } from 'tsdown';

// One bundle per public entry point (RFC-0018, section 1). `./server` is the
// only entry that may import @rasenganjs/futon; react and react-dom are peer
// dependencies and stay external.
export default defineConfig({
  entry: {
    index: 'src/index.ts',
    react: 'src/react.ts',
    client: 'src/client.ts',
    server: 'src/server.ts',
    vite: 'src/vite.ts',
    'turbo-stream': 'src/turbo-stream.ts',
  },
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
      /^@rasenganjs\/futon($|\/)/,
      /^vite($|\/)/,
    ],
  },
});
