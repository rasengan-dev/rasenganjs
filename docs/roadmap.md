# Roadmap

> **Living document.** Where the project stands, what is left to build, what is left to decide. It is **the only
> list of open questions**. A question that gets answered is removed from here and becomes a
> [decision](decisions/README.md).
>
> Last updated: 2026-12-22.

## Where we are

- **Frontend framework**: Version 2.0.0 released: Express replaced by Futon, Vite 8, React Router 8, rendering to
  Web streams, a runtime chosen at build time (RFC-0007). File-based API routes (RFC-0008).
- **Server framework**: Version 1.0.0 released: modules with scoped dependency injection (RFC-0003), module plugins,
  WebSocket routes (RFC-0001), file uploads (RFC-0002), value provider lifecycle (RFC-0012).
- **Futon and the runtime platform**: Futon 1.0.0 and runtime 1.0.1 released: Node.js, Bun and workerd adapters,
  bindings and execution context on workerd (RFC-0013), `.env` loading (RFC-0010), faster request handling
  (RFC-0005) with the lazy request still behind `RASENGAN_LAZY_REQUEST=1`.
- **Deployment**: `serve` 2.0.0, Vercel 2.0.0 and Netlify 1.0.0 released on Futon. Cloudflare (RFC-0009) published as a
  beta.
- **Data and background work**: `drizzle` (RFC-0006, RFC-0014) and `queue` (RFC-0004, RFC-0017) published as betas.
  The per-queue worker opt-out (RFC-0016) is still a draft.
- **Real time**: `ws` and `io` published as betas, with heartbeat and acknowledgements.
- **Documentation**: Public site in `apps/docs-v2`. This engineering documentation is being written.

## What is left to build

1. **Database connections on workerd.** A connection that lives for one request, closed through `waitUntil()`,
   for drivers that hold a socket (PostgreSQL through Hyperdrive). See Q1.
2. **Finish the queue package** (RFC-0004, fourth phase): README and changelog. Decide on RFC-0016 (turning off
   the worker for one queue), which is not implemented.
3. **Finish the Drizzle package** (RFC-0014, phases 5 and 6): documentation, examples, publication. Then a test
   against a real PostgreSQL database.
4. **Replace React Router** with a router of our own, `@rasenganjs/router` (RFC-0018, accepted, see its
   [tickets](tickets/rfc-0018/README.md)): one matcher, a Futon handler for pages, loaders that run on the server
   only, a smaller browser engine without fetchers, and all the routing code of `rasengan` moved into the new
   package. In progress: the package exists and holds the route model, route building, the compiled route tree
   and the page matcher (tickets 01 to 04), and turbo-stream with the plugins
   of the data protocol (ticket 05), `pages()`, the one handler of page requests in development and in
   production (ticket 06), the data protocol with hydration data in turbo-stream (ticket 07), server loaders
   declared with `export const loader`, removed from the client build (ticket 08), and the first half of the
   browser engine: the history and the navigation state (ticket 11), then loading, revalidation, redirects, scroll
   and blocking (ticket 12), and the React bindings over it, with the routing components and the metadata provider
   (ticket 13), and the types of the application's paths, links and loader data through `Register` (ticket 14).
   `rasengan` runs on this engine when `sageMode.router` is `'rasengan'` (ticket 15); the cutover (ticket 16)
   remains.

## Open questions

- **Q1.** How does a provider or a handler reach a database connection that lives for one request on workerd:
  through `AsyncLocalStorage` (needs the `nodejs_compat` flag) or through `ctx` only?
  - Why it matters: workerd forbids using a socket across requests; today the connection is kept for the whole
    isolate, so PostgreSQL through Hyperdrive fails from the second request.
  - Comes from: `@rasenganjs/drizzle`, RFC-0014.
- **Q2.** On workerd, should `onInit()` run on the first request instead of at module load, and what replaces
  `onDestroy()`, which never runs there?
  - Why it matters: input and output are forbidden at module load on workerd, and an isolate disappears without
    warning, so both hooks behave differently from Node.js.
  - Comes from: Futon, server framework.
- **Q3.** Should `compile()` wait for every `onInit()` and stop at the first failure, and should a failing
  `onDestroy()` stop the others?
  - Why it matters: today the server starts serving before providers are ready, and one failing hook silently skips
    the hooks after it.
  - Comes from: RFC-0003 review.
- **Q4.** When does the lazy request object become the default, and how strict should the pathname fallback be?
  - Why it matters: it brings the hello-world benchmark from 0.69 to 0.81 of Hono, but waits for one beta cycle.
  - Comes from: RFC-0005.
- **Q5.** Do we need request-scoped and transient providers, and module re-exports?
  - Why it matters: deferred by RFC-0003; request-scoped providers would also answer part of Q1.
  - Comes from: RFC-0003.
- **Q6.** Beyond the build, the type check and the tests of the zones a change touches, should continuous
  integration build the playgrounds and run the benchmarks?
  - Why it matters: a change can break a playground, or slow the router down, without failing any test.
  - Comes from: This documentation.
- **Q7.** Do the Redis adapters of `ws` and `queue` need a test against a real Redis server before leaving beta?
  Should the queue worker stop polling every 25 milliseconds when Redis can block?
  - Why it matters: both adapters are only tested against fake clients; the fixed poll interval caps throughput.
  - Comes from: RFC-0004, `@rasenganjs/ws`.
- **Q8.** Do we add a Deno adapter to the runtime platform?
  - Why it matters: `@rasenganjs/serve` supports Node.js and Bun; Deno has no adapter yet.
  - Comes from: RFC-0007, fourth phase.
- **Q9.** Do we keep `apps/docs`, the documentation site of version 1?
  - Why it matters: it is still built in the workspace and still depends on version 1.
  - Comes from: This documentation.
- **Q10.** Can React Server Components be added behind `sageMode.rsc` with Vite and React Router as they are,
  without changing Futon?
  - Why it matters: the version 2 scope excludes them, and the answer decides whether a proposal is worth writing.
  - Comes from: [experiment Q10](experiments/q10-react-server-components.md), which answers yes for Node.js.
