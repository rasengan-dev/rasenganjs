# Decision 0020: Ecosystem packages have one core and two thin entry points, Futon first

|            |                                                                                                                                                  |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| State      | Accepted                                                                                                                                         |
| Date       | 2026-08-21                                                                                                                                       |
| Replaces   | None                                                                                                                                             |
| Comes from | [RFC-0014](../proposals/RFC-0014-Drizzle-Futon-Native-And-D1-Adapter.md), [RFC-0015](../proposals/RFC-0015-OpenAPI-Documentation-Futon-First.md) |

## Context

`@rasenganjs/drizzle` (RFC-0006) and the OpenAPI package it was extracted from were written for the server
framework only, with modules and providers. Futon users could not use them. Cloudflare D1 also brought a new kind
of connection, one whose configuration only exists during a request. Writing a second implementation for Futon would
let the two drift apart.

## Decision

- An ecosystem package that serves both frameworks has one core that knows neither framework, and two thin entry
  points: a Futon one (`@rasenganjs/drizzle/futon`, `@rasenganjs/openapi/futon`) with no module and no provider, and
  a server framework one (`DrizzleModule.forRoot()`, `OpenApiModule.forRoot()`) built on the same core.
- One package with subpath exports, not two packages.
- For databases, the core is `createConnection(adapter, source, schema)`. A connection source is either a fixed
  configuration (connect at creation) or a function of the request context (connect on the first request, with
  concurrent first requests sharing one connection attempt).
- Errors tell apart "never configured" and "waiting for the first request".
- The OpenAPI registry is a plain class with no global state, registered with `useValue`
  ([Decision 0018](0018-value-providers-get-lifecycle-hooks.md)).

## Options set aside

- **Two independent implementations.** They would drift.
- **Two packages per feature.** The shared code would be duplicated or become a whole-package dependency.
- **Request-scoped providers in the server framework.** Far larger than the need, and a D1 binding does not change
  between requests of one isolate.
- **`import { env } from 'cloudflare:workers'`.** Unverified outside a request, and it would put a Workers global in
  a portable interface.

## Consequences

- A connection resolved from the first request cannot be used before it, including in `onInit()`.
- The connection is kept for the whole isolate. That is right for D1, but wrong for a socket-based database on
  workerd, which forbids reusing a socket across requests. See question Q1 in the [roadmap](../roadmap.md).
- D1 migrations use `wrangler d1 migrations apply`, not `runMigrations()`.
- Module plugins can add middleware: `ServerApp.use()` now attaches to Futon directly once it exists.

## Revisit when

Question Q1 is answered: a per-request connection lifetime would extend the connection source, not replace it.
