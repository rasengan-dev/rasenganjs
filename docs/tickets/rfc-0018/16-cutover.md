# 16: Cutover: remove React Router from `rasengan`

|            |                                                                                              |
| ---------- | -------------------------------------------------------------------------------------------- |
| Depends on | 15                                                                                           |
| Where      | `packages/frontend/rasengan/`, `packages/frontend/adapters/serve/`, `apps/docs-v2/`, `docs/` |
| RFC-0018   | Section 11 (compatibility), section 12, plan phase 6, [Decision 0025]                        |

## Context

The last step: our engine becomes the only one, and the routing code of `rasengan` is gone.

## Read before starting

- RFC-0018, sections 11 and 12, [Decision 0025] and [Decision 0028].
- `docs/running/releasing.md`.

## To do

- Remove the setting of ticket 15 and the React Router code paths: `sageMode.router`, `RASENGAN_ROUTER`, the `router`
  entry of `config.json`, `core/plugins/router-engine.ts`, both `engine/react-router` files (the types that `rasengan`
  publishes then come from `@rasenganjs/router/react`), `react-router-render.tsx`, `outlet-layout.tsx` if nothing uses
  it, `react-router-errors.ts`, `react-router` in the external packages of `core/config/vite/defaults.ts`, and the
  Vitest project `react-router`.
- Remove the unused `useFetcher` import of `apps/playground/rasengan-v1-test/src/app/app.layout.tsx`.
- Remove `react-router` from the dependencies and peer dependencies of `rasengan`, and the `RouteObject` type that
  extends it.
- Remove the exports `useFetcher`, `useRoutes`, `createRoutesFromChildren`, `matchRoutes` and `generateRoutes`.
- Delete the copies of the components that ticket 13 moved (`routing/components/index.tsx`, `fallback.tsx`,
  `routing/providers/metadata.tsx`) with their tests, once nothing uses them.
- Move what is left in `routing/` out of it (template, error overlay, `flat-api-routes.ts`) and delete the folder.
- Update the test of `@rasenganjs/serve` that mentions a bundled copy of `react-router`.
- Changelogs of `rasengan`, `@rasenganjs/router` and `@rasenganjs/sitemap`, with the breaking changes.

## Out of scope

- Fetchers, `clientLoader`, search parameters, React Server Components (RFC-0018, plan phase 7).

## Finished when

- `react-router` appears in no `package.json` of `packages/` (`grep -r react-router packages/*/*/package.json`).
- `packages/frontend/rasengan/src/routing/` does not exist.
- Every playground works in development and production; `pnpm run typecheck` is clean; every test passes.

## Documentation to update

- `docs/architecture.md`, `docs/code-tour.md`, `docs/glossary.md` ("Frontend framework": no longer built on React
  Router), `docs/roadmap.md`, RFC-0018's state (Implemented) and its line in `docs/proposals/README.md`.
- `apps/docs-v2`: routing, loaders, hooks, a migration page for applications that imported from `react-router`.

## Commit

`feat(rasengan)!: replace React Router with @rasenganjs/router`

[Decision 0025]: ../../decisions/0025-rasengan-owns-its-router.md
[Decision 0028]: ../../decisions/0028-no-fetchers-in-the-first-router.md
