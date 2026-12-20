# 04: Compile routers into the route tree, and use the matcher in `rasengan`

|            |                                                                                                  |
| ---------- | ------------------------------------------------------------------------------------------------ |
| Depends on | 03                                                                                               |
| Where      | `packages/frontend/router/src/`, `packages/frontend/rasengan/src/`, `packages/frontend/sitemap/` |
| RFC-0018   | Section 12 (`generate-routes.tsx`), plan phase 2, [Decision 0026]                                |

## Context

`generate-routes.tsx` turns a `RouterComponent` into React Router routes. This ticket splits it: the router compiles
a `RouterComponent` into its own route tree, with stable route identifiers; `rasengan` then derives React Router
routes from that tree, as long as React Router still renders. The 404 guard switches to the router's matcher.

## Read before starting

- `packages/frontend/rasengan/src/routing/utils/generate-routes.tsx` (about 840 lines): layouts, `useParentLayout`,
  nested routers, the not-found route, `getAllRoutesPath()`, `preloadMatches()`.
- `server/node/match-routes-guard.ts` and its test.
- `packages/frontend/sitemap/src/collect-routes.ts`.
- [Decision 0026], section "Decision", on route identifiers.

## To do

- In the router: `compileRouter(router: RouterComponent)` returns the route tree, with route identifiers (file path
  under `_routes/` without extension for file-based routing; the page path, or the page's `id`, otherwise), and the
  layout, metadata and loader of each node. Move `getAllRoutesPath()` (as `listPaths()`, keeping the old name as an
  alias exported by `rasengan`) and `preloadMatches()`.
- Add the optional `id` property to `PageComponent`.
- In `rasengan`: `generateRoutes()` builds React Router routes from the compiled tree, with the same behavior as
  before.
- `createMatchRoutesGuard()` uses the router's matcher instead of React Router's `matchRoutes()`.
- `@rasenganjs/sitemap` uses `compileRouter()` and `listPaths()`.
- Move `integration/generate-routes.test.ts` and `integration/generate-routes-advanced.test.ts` to the router,
  rewritten against `compileRouter()`; keep a smaller test in `rasengan` for the React Router adapter.

## Out of scope

- Loaders, data, rendering: unchanged.

## Finished when

- Every playground builds and renders as before, in development and in production.
- The guard answers 404 on the same paths as before (its test passes unchanged).
- `rasengan-sitemap` produces the same `sitemap.xml` on `apps/playground/file-based-routing`.

## Documentation to update

- `docs/code-tour.md`: `generate-routes.tsx` is no longer "the heart" of `rasengan`.
- `docs/architecture.md`: the routing library paragraph.
- `docs/glossary.md`: "Route identifier".
- `packages/frontend/sitemap/CHANGELOG.md`.

## Commit

`refactor(router): compile routers into the route tree and match pages with it`

[Decision 0026]: ../../decisions/0026-pages-have-their-own-matcher.md
