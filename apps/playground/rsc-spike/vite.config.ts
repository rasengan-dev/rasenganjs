import react from '@vitejs/plugin-react';
import rsc from '@vitejs/plugin-rsc';
import { defineConfig } from 'vite';

/**
 * Three Vite environments, one entry each:
 * - rsc: modules resolved with the `react-server` condition; runs the
 *   routes and serializes the tree to a Flight stream.
 * - ssr: decodes the Flight stream and renders HTML.
 * - client: hydrates and navigates by fetching `.rsc` payloads.
 *
 * In development the plugin mounts the default export of the rsc entry
 * as Vite middleware. In production `server.prod.js` mounts the built
 * rsc entry behind Futon instead, the way rasengan's adapters would.
 */
export default defineConfig({
  plugins: [
    react(),
    rsc({
      entries: {
        rsc: './src/framework/entry.rsc.tsx',
        ssr: './src/framework/entry.ssr.tsx',
        client: './src/framework/entry.browser.tsx',
      },
    }),
  ],
});
