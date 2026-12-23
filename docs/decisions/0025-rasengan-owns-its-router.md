# Decision 0025: Rasengan owns its router, and all routing code lives in `@rasenganjs/router`

|            |                                                                                                |
| ---------- | ---------------------------------------------------------------------------------------------- |
| State      | Accepted, the error overlay changed by [Decision 0030](0030-rasengan-records-devtools-show.md) |
| Date       | 2026-12-21                                                                                     |
| Replaces   | None                                                                                           |
| Comes from | [RFC-0018](../proposals/RFC-0018-Rasengan-Router.md)                                           |

## Context

The frontend framework renders pages with React Router 8 in data mode. Loaders that run on the server only
([#196]), end-to-end types and React Server Components ([#195]) all have to work around React Router's internals or
its unstable interface. At the same time, the routing code of `rasengan` is spread over `routing/`, `server/dev/`,
`server/node/` and `entries/client/`, and page request handling is written twice, once for development and once
for production.

[#195]: https://github.com/rasengan-dev/rasenganjs/issues/195
[#196]: https://github.com/rasengan-dev/rasenganjs/issues/196

## Decision

- A new package, `@rasenganjs/router` (`packages/frontend/router`), replaces React Router in `rasengan`.
- Every piece of `rasengan` that decides which route answers a URL, loads its data or renders the route tree moves
  into it: the route model and route building, the routing components, page request handling, data requests,
  hydration, and the transform that removes server-only exports from route modules. The list is in RFC-0018,
  section 12. When the work ends, `rasengan` has no `routing/` folder.
- `rasengan` keeps what belongs to the application: configuration, the Vite plugin, the document template,
  rendering to a stream, the development server, redirects from the configuration and the development error
  overlay.
- The dependency goes one way: `rasengan` depends on `@rasenganjs/router`, never the reverse. The router knows
  nothing of `rasengan.config.js`, Vite or the document template; it receives what it needs as arguments.
- `rasengan` re-exports the router's public interface, so applications keep importing from `rasengan`.
- API routes stay in `rasengan` (they build a Futon router, not a page tree) and import `normalizeSegment()` from
  the router, so that both file conventions follow one implementation.

## Options set aside

- **Keep React Router and work around it.** Types, the data protocol and React Server Components would keep
  depending on another project's internals and unstable interface.
- **Move to React Router's framework mode.** Rasengan would become a layer over another framework, with two Vite
  plugins and two sets of conventions.
- **Write the router inside `rasengan`.** Routing would stay mixed with application code, and ecosystem packages
  could not use the router without depending on the whole framework.

## Consequences

- `react-router` leaves the dependencies of `rasengan` at the cutover (RFC-0018, plan).
- `pages()`, a Futon handler, becomes the only implementation of page request handling, in development, in
  production and during static generation. The fallback handler of [Decision 0012] stays; what it calls changes.
- `generateRoutes`, which returns React Router routes, leaves the public interface. `@rasenganjs/sitemap` moves to
  the router's route tree.
- The engine's tests are ours to keep. React Router's tests are adapted under its MIT license, with its notice.

[Decision 0012]: 0012-one-fallback-handler-for-pages.md

## Revisit when

The router is wanted outside Rasengan, or a part of the routing code turns out to need the application
configuration directly.
