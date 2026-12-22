import { defineConfig } from 'rasengan';
import { rasengan } from 'rasengan/plugin';

// Server loaders run on each request here, and `_api/` routes need `ssr`
// without `prerender` (RFC-0008, section 9).
export default defineConfig(async () => {
  return {
    ssr: true,
    vite: {
      plugins: [rasengan({})],
    },
  };
});
