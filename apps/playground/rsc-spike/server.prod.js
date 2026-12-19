// Production server for the spike: the built rsc entry is a plain
// `(Request) => Promise<Response>` handler, mounted behind Futon and the
// Node runtime adapter exactly like @rasenganjs/serve mounts rasengan's
// createRequestHandler today. Nothing RSC-specific is needed in Futon.
import { Futon, staticFiles } from '@rasenganjs/futon';
import { NodeProdAdapter } from '@rasenganjs/runtime/adapters/node';

// The rsc and ssr bundles keep React's runtime `process.env.NODE_ENV`
// checks. Unset, React runs its development build and the Flight payload
// carries debug info: component stacks with absolute server file paths.
// Set it before the dynamic import so React picks its production build.
process.env.NODE_ENV ??= 'production';

const { default: rscHandler } = await import('./dist/rsc/index.js');

const app = new Futon();

// Hashed client assets, then the rest of dist/client.
app.use(
  staticFiles({
    root: 'dist/client/assets',
    prefix: '/assets',
    immutable: true,
    maxAge: 31536000,
  })
);
app.use(staticFiles({ root: 'dist/client', maxAge: 3600 }));

// Documents, `.rsc` navigations and server action POSTs.
app.fallback((ctx) => rscHandler(ctx.request));

const port = Number(process.env.PORT ?? 5341);
const adapter = new NodeProdAdapter({ port, rootDir: process.cwd() });
await adapter.serve(app, {
  onListening: () =>
    console.log(`rsc-spike (production) on http://localhost:${port}`),
});
