# Decision 0010: Rasengan runs on Futon, and Express is removed from every package

|            |                                                            |
| ---------- | ---------------------------------------------------------- |
| State      | Accepted                                                   |
| Date       | 2026-08-06                                                 |
| Replaces   | None                                                       |
| Comes from | [RFC-0007](../proposals/RFC-0007-Futon-Vite8-Migration.md) |

## Context

The frontend framework was built on Express 4. Express was not a thin layer: rendering wrote directly into the
Node.js response, and hand-written adapters converted between Express objects and the Web `Request` that React
Router expects. The framework could only run on Node.js. The first draft of RFC-0007 kept `@rasenganjs/serve` on
Express behind a bridge for the first beta.

## Decision

- Express is replaced by `@rasenganjs/futon` and `@rasenganjs/runtime` everywhere in the repository: the
  development server, the production request handler, `@rasenganjs/serve`, and the deployment adapters.
- `createRequestHandler()` takes a Futon `Context` and returns a `Response`.
- `rasengan/server` no longer exports `express` or `compression`. It re-exports Futon's public interface instead,
  except `toExpressHandler` and `toWinterCgHandler`, which stay in `@rasenganjs/futon` only.
- `AppConfig.runtime` (`'node'`, `'bun'` or `'workerd'`, default `'node'`) selects the production target.
- Futon gains a `static()` middleware so `@rasenganjs/serve` can drop `express.static`.
- The same release moves to Vite 8 and React Router 8.

## Options set aside

- **Keep `@rasenganjs/serve` on Express behind `toExpressHandler`.** The bridge does not handle back-pressure when
  streaming, while the Node.js adapter does. Keeping Express also meant keeping two HTTP stacks.
- **A development server free of Node.js.** Vite's development middleware is Node.js-only, so development stays on
  Node.js. Only production is multi-runtime.

## Consequences

- This is the 2.0.0 major version.
- Version 2.0.0-beta.1 was allowed to ship with the Vercel adapter broken, to be fixed in the next release.
- Production rendering can target Bun and workerd ([Decision 0014](0014-request-handling-from-preloaded-modules.md)).
- Middleware files, a typed `context` in loaders, and actions (sections 6 to 8 of RFC-0007) are not part of this
  decision. They are still open.

## Revisit when

Vite offers a development server that does not depend on Node.js.
