# Roadmap

> **Living document.** Where the project stands, what is left to build, what is left to decide. It is **the only
> list of open questions**. A question that gets answered is removed from here and becomes a
> [decision](decisions/README.md).
>
> Last updated: 2026-12-23.

## Where we are

- **Frontend framework**: Version 2.0.0 released: Express replaced by Futon, Vite 8, rendering to
  Web streams, a runtime chosen at build time (RFC-0007). File-based API routes (RFC-0008). React Router replaced by
  `@rasenganjs/router` (RFC-0018), not released yet.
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
4. **Release the new router.** `rasengan` renders with `@rasenganjs/router` instead of React Router (RFC-0018,
   implemented). It has breaking changes for applications, listed in the changelogs: `rasengan` needs a new major
   version. `clientLoader`, validated search parameters, React Server Components and fetchers come after it, each in a
   proposal of its own. `clientLoader`, server modules and generated types are in RFC-0020 (accepted).
5. **Developer tools in the browser** (RFC-0019): the first version is done (a button, a panel with the Route and
   Errors tabs, an error popup, the `devtools` setting), and ships with the release of the new router. The second
   version has started with the Timeline and SEO tabs; what remains is listed in section 10 of the proposal, see
   [its tickets](tickets/rfc-0019/README.md).
6. **Version 3 of the frontend framework.** The router of RFC-0018 (pull request #199) and the devtools of RFC-0019
   (pull request #201) go into `rasengan` 3.0.0, released first as alphas and betas from `main`. Version 2 is
   maintained on the `v2` branch ([Decision 0034](decisions/0034-main-is-the-next-major-version.md)).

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
- **Q10.** Can React Server Components be added behind `sageMode.rsc` on `@rasenganjs/router`, without
  changing Futon?
  - Why it matters: the version 2 scope excludes them, and the answer decides whether a proposal is worth writing.
  - Comes from: [experiment Q10](experiments/q10-react-server-components.md), which answers yes for Node.js,
    with React Router's own support, now gone with it.
- **Q11.** How do the developer tools link a route to the elements it renders, to outline them on the page?
  - Why it matters: elements or markers added to the page can break its layout or its hydration, and React 19.2 has no
    `ref` on a `Fragment`.
  - Comes from: RFC-0019. Its ticket 15 is an experiment on React's internal tree.
  - Comes from: [experiment Q10](experiments/q10-react-server-components.md), which answers yes for Node.js.
- **Q12.** How does the documentation site keep the 2.x documentation reachable once version 3 replaces it: a
  `/v2` path on the same site, or a separate deployment built from the `v2` branch?
  - Why it matters: users who stay on version 2 must still find its documentation, and the upgrade guide links to
    it.
  - Comes from: Decision 0034.
