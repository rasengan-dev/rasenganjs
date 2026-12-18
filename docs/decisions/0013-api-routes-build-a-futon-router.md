# Decision 0013: API routes are a file convention that builds a Futon router

|            |                                                 |
| ---------- | ----------------------------------------------- |
| State      | Accepted                                        |
| Date       | 2026-08-07                                      |
| Replaces   | None                                            |
| Comes from | [RFC-0008](../proposals/RFC-0008-Api-Routes.md) |

## Context

A frontend application had no place for server-only endpoints: JSON responses, webhooks. The only options were a
Vite plugin in the configuration or misusing a page loader. Since [Decision 0010](0010-futon-replaces-express.md),
the frontend framework is a Futon application from end to end.

## Decision

- Files under `src/app/_api/` named `*.route.ts` define API routes, with the same segment rules as `_routes/`
  (`[param]`, `[_param]`, `(group)`, `_optional`), reusing the same normalization code.
- A route file exports one function per HTTP method (`GET`, `POST`, and so on), each a Futon handler
  `(ctx) => Promise<Response>`.
- A `middleware.ts` file applies to every route in its folder and below.
- The files build a Futon `Router`. No React is involved.
- The build adds the API router entry only when `src/app/_api/` exists, so applications without it pay nothing.
- A build fails if `_api/` exists but there is no server to run it on (`ssr: true` without prerendering).
- Application code imports Futon primitives from `rasengan/server`, never from `@rasenganjs/futon` directly.

## Options set aside

- **A wrapper file listing the routes**, like `app.router.ts`. More friction than a file convention, with nothing
  gained.

## Consequences

- API routes are mounted before the page fallback, so an API route wins when both match the same address.
- `rasengan/server` is a hand-kept copy of Futon's exports, to update whenever Futon adds one.
- The development server mounts `_api/` whatever the rendering mode; only the build checks it.

## Revisit when

Several applications need per-route exceptions to folder middleware, or page addresses and API route addresses start colliding.
