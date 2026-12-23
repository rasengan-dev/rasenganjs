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

## Differences from the plan

Recorded when the ticket was done.

- **`rasengan` also re-exports** `Await`, `useMatches`, `useHref`, `useOutletContext`, `useRevalidator`, `useBlocker` and
  `useBeforeUnload`, listed in RFC-0018, section 9: without them, an application that leaves `react-router` has
  nowhere to import them from, and a mutation cannot revalidate ([Decision 0028]).
- **`apps/docs-v2` keeps `react-router`** in its dependencies, and so does the example on its home page: both use the
  published version 2.0.0 of `rasengan`, which needs it. Remove it when the site moves to the next version.
- **The comparison with React Router's matcher** (`matcher-equivalence.test.ts`) went with the dependency. A test of
  the router checks that every path of the playgrounds has a route.
- **`rasengan` is no longer bundled in the server build**, as ticket 15 did for our engine: the copies of the router
  share their contexts.

- **A new playground, `rasengan-router-demo`**, was added to try the router and the server loaders by hand. It showed
  two defects, fixed here with their tests:
  - `revalidate()` and `revalidate({ routes })` never ran the loader of the current page: the rule that keeps the data
    of a page when only its search changes also refused revalidations;
  - `removeServerExports()` kept a server import when the page had a prop of the same name, and the server module
    behind it went to the browser.

### Checks

- Development and production: `file-based-routing`, `api-routes-demo`, `rasengan-i18n-demo`, `rasengan-v1-test`,
  `rasengan-kurama`, `rasengan-cloudflare-demo` (its worker ran in workerd, without its static files).
  `file-based-routing` also in static generation, as a single-page application, and with `rasengan` and two copies of
  the router installed as real folders. `rasengan-io-demo`: development and build.
- Hydration and navigation were tried in a browser, without an error. The production builds used Vite 8, including
  for the four playgrounds that install an older Vite and do not build with it (see ticket 15).
- Client JavaScript of `file-based-routing`: 538,709 bytes, 166,307 compressed, against 613,590 and 190,187 with React
  Router (measured by ticket 15 with a few test pages added).
- `rasengan-router-demo`: every page in development and in production, in a browser; no server data in its client
  build.

## Commit

`feat(rasengan)!: replace React Router with @rasenganjs/router`

[Decision 0025]: ../../decisions/0025-rasengan-owns-its-router.md
[Decision 0028]: ../../decisions/0028-no-fetchers-in-the-first-router.md
