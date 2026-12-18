# Roadmap

> **Living document.** Where the project stands, what is left to build, what is left to decide. It is **the only
> list of open questions**. A question that gets answered is removed from here and becomes a
> [decision](decisions/README.md).
>
> Last updated: 2026-12-10.

## Where we are

| Area                           | State                                                                                                                                                                                                                                                       |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend framework             | Version 2.0.0 released: Express replaced by Futon, Vite 8, React Router 8, rendering to Web streams, a runtime chosen at build time (RFC-0007). File-based API routes (RFC-0008)                                                                            |
| Server framework               | Version 1.0.0 released: modules with scoped dependency injection (RFC-0003), module plugins, WebSocket routes (RFC-0001), file uploads (RFC-0002), value provider lifecycle (RFC-0012)                                                                      |
| Futon and the runtime platform | Futon 1.0.0 and runtime 1.0.1 released: Node.js, Bun and workerd adapters, bindings and execution context on workerd (RFC-0013), `.env` loading (RFC-0010), faster request handling (RFC-0005) with the lazy request still behind `RASENGAN_LAZY_REQUEST=1` |
| Deployment                     | `serve` 2.0.0, Vercel 2.0.0 and Netlify 1.0.0 released on Futon. Cloudflare (RFC-0009) and Uzubase published as betas                                                                                                                                       |
| Data and background work       | `drizzle` (RFC-0006, RFC-0014) and `queue` (RFC-0004, RFC-0017) published as betas. The per-queue worker opt-out (RFC-0016) is still a draft                                                                                                                |
| Real time                      | `ws` and `io` published as betas, with heartbeat and acknowledgements                                                                                                                                                                                       |
| Documentation                  | Public site in `apps/docs-v2`. This engineering documentation is being written                                                                                                                                                                              |

## What is left to build

1. **Database connections on workerd.** A connection that lives for one request, closed through `waitUntil()`,
   for drivers that hold a socket (PostgreSQL through Hyperdrive). See Q1.
2. **Finish the queue package** (RFC-0004, fourth phase): README and changelog. Decide on RFC-0016 (turning off
   the worker for one queue), which is not implemented.
3. **Finish the Drizzle package** (RFC-0014, phases 5 and 6): documentation, examples, publication. Then a test
   against a real PostgreSQL database.
4. **Continuous integration for pull requests**: type checks and tests for every package. Fix
   `vitest.workspace.ts` first, which points at a folder that no longer exists. See Q6.
5. **Update the status written inside each proposal.** RFC-0006, RFC-0007, RFC-0009, RFC-0010, RFC-0011,
   RFC-0012 and RFC-0015 still say "Draft" although their code exists. The
   [proposals list](proposals/README.md) has the checked states.
6. **Make the root documents point here**: `CLAUDE.md`, `AGENTS.md`, `CONTRIBUTING.md`, `RELEASE.md` and
   `PUBLISH_PLAN.md` repeat or predate this documentation.

## Open questions

| Number | Question                                                                                                                                                                                | Why it matters                                                                                                                                                     | Comes from                      |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------- |
| Q1     | How does a provider or a handler reach a database connection that lives for one request on workerd: through `AsyncLocalStorage` (needs the `nodejs_compat` flag) or through `ctx` only? | workerd forbids using a socket across requests; today the connection is kept for the whole isolate, so PostgreSQL through Hyperdrive fails from the second request | `@rasenganjs/drizzle`, RFC-0014 |
| Q2     | On workerd, should `onInit()` run on the first request instead of at module load, and what replaces `onDestroy()`, which never runs there?                                              | Input and output are forbidden at module load on workerd, and an isolate disappears without warning, so both hooks behave differently from Node.js                 | Futon, server framework         |
| Q3     | Should `compile()` wait for every `onInit()` and stop at the first failure, and should a failing `onDestroy()` stop the others?                                                         | Today the server starts serving before providers are ready, and one failing hook silently skips the hooks after it                                                 | RFC-0003 review                 |
| Q4     | When does the lazy request object become the default, and how strict should the pathname fallback be?                                                                                   | It brings the hello-world benchmark from 0.69 to 0.81 of Hono, but waits for one beta cycle                                                                        | RFC-0005                        |
| Q5     | Do we need request-scoped and transient providers, and module re-exports?                                                                                                               | Deferred by RFC-0003; request-scoped providers would also answer part of Q1                                                                                        | RFC-0003                        |
| Q6     | What does continuous integration run on a pull request: every package's tests, the playground builds, the benchmarks?                                                                   | Nothing runs today, so a broken package is only found at release time                                                                                              | This documentation              |
| Q7     | Do the Redis adapters of `ws` and `queue` need a test against a real Redis server before leaving beta? Should the queue worker stop polling every 25 milliseconds when Redis can block? | Both adapters are only tested against fake clients; the fixed poll interval caps throughput                                                                        | RFC-0004, `@rasenganjs/ws`      |
| Q8     | Do we add a Deno adapter to the runtime platform?                                                                                                                                       | `@rasenganjs/serve` supports Node.js and Bun; Deno has no adapter yet                                                                                              | RFC-0007, fourth phase          |
| Q9     | Do we keep `apps/docs`, the documentation site of version 1?                                                                                                                            | It is still built in the workspace and still depends on version 1                                                                                                  | This documentation              |
