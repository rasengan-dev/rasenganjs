# 15: Run `rasengan` on our engine, behind a setting

|            |                                                                           |
| ---------- | ------------------------------------------------------------------------- |
| Depends on | 10, 13, 14                                                                |
| Where      | `packages/frontend/rasengan/src/`, `packages/frontend/router/src/client/` |
| RFC-0018   | Plan phase 5                                                              |

## Context

Both engines must run the same applications before one replaces the other. A setting in the application
configuration chooses the engine, so the playgrounds and the tests can run on both.

## Read before starting

- `entries/client/render.tsx`, `entries/server/`, `core/config/` in `rasengan`.
- `apps/playground/` (every playground listed in `.claude/launch.json` and in `docs/running/developing.md`).

## To do

- A setting, `router: 'react-router' | 'rasengan'` under `sageMode` (default `'react-router'` in this ticket).
- `hydrate()` in `@rasenganjs/router/client`; with the setting on, `renderApp()` calls it, and `pages()` renders
  with our bindings (a static router of our own replaces React Router's static handler).
- `rasengan` re-exports hooks and components from the engine chosen at build time.
- Run the tests of `rasengan` and the playgrounds' smoke checks against both engines (a test matrix or an
  environment variable).
- Fix the differences found, in the router.
- Left by ticket 13:
  - Turn the compiled route tree into routes of the bindings, with `CompiledRoute.pending` as the `Pending` of a
    route whose module exports none.
  - Give `onError` of `RouterProvider` to the error overlay in development (`errorStore`).
  - Check that the built package knows development from production on each side (`isDevelopment()`: Vite's
    `import.meta.env.DEV`, `NODE_ENV` where it does not exist, as in the CommonJS build).
  - Check that a navigation reuses the data `<Link prefetch>` asked for: the browser keeps it only if the response
    of the data request allows it.
- Left by ticket 14: re-export `Register`, `href()` and the typed hooks from `rasengan`, so that
  `declare module 'rasengan'` fills them.

## Out of scope

- Changing the default: ticket 16.

## Finished when

- Every playground works with `router: 'rasengan'` in development and production, in server rendering, static
  generation and single-page application modes.
- The tests of `rasengan` pass with both engines.
- The client bundle size of `apps/playground/file-based-routing` is measured with both engines and noted.

## Documentation to update

- `docs/running/developing.md`: how to try a playground on each engine.
- `docs/glossary.md`: the setting, if it gets a name of its own.

## Differences from the plan

Recorded when the ticket was done, for follow-up.

- **An environment variable, `RASENGAN_ROUTER`,** chooses the engine when the configuration does not. The tests and the
  playgrounds run on both engines with it, without changing any file.
- **The published types are those of React Router's file on both engines** (with the typed `to`, params and loader data
  of ticket 14): an application type-checks the same way whatever its setting. `useFetcher()`, `useRoutes()`,
  `createRoutesFromChildren()` and `generateRoutes()` therefore still exist in the types with our engine, and throw.
- **A route module can export `pendingDelay`**, which [Decision 0029] does not list.
- **`react-router` is not external in a server build on our engine**, so an application that has not installed it
  works.
- **Differences found and fixed in the router**: the React contexts are shared between its copies (the server rendered
  an empty `<Outlet />`); `Pending` shows for a lazy route whose module arrives during the navigation; a link to a
  section scrolls without `<ScrollRestoration>`; a prefetched data response carries `Cache-Control: private,
max-age=5`, without which the browser asked for it twice.
- **Fixed in `rasengan`, on both engines**: a single-page application hydrated an empty element in production (React
  error 418), because the script that marks the mode ran after the entry.
- **Differences kept**: `<NavLink>` writes no empty `class` attribute, links have no `data-discover` attribute, a link
  to `#section` is written with its path, and an `ErrorBoundary` exported by a page is used.

### Checks

The HTML and the status of each page were compared between the engines, in development and in production, then
navigation was tried in a browser (hydration, back and forward, `Pending`, error boundaries, redirect, prefetch).

- `file-based-routing`, in the three rendering modes, and with `rasengan` and the router installed as real folders of
  `node_modules` (statuses and hydration only): same results.
- `api-routes-demo`, `rasengan-i18n-demo`, `rasengan-v1-test`, `rasengan-kurama`: work on our engine in development and
  production. On React Router they were compared in development only: their production server does not start in this
  repository, because `react-router` is not in their dependencies.
- `rasengan-io-demo` and `rasengan-cloudflare-demo`: compared in development; on our engine they also build. Their
  production output was not run (the first has no server of ours, the second needs Wrangler).
- `rasengan-kurama`, `rasengan-v1-test`, `rasengan-io-demo` and `rasengan-i18n-demo` do not build as they are on either
  engine: an older Vite (7.3.8) is installed for them. They were checked with Vite 8.
- `/home` of `rasengan-kurama` fails in production on both engines (React error 185): a Kurama selector that returns a
  new object at each call renders without end.

Client JavaScript of `file-based-routing` (with a few test pages added):

| Engine       | Size          | Compressed (gzip) |
| ------------ | ------------- | ----------------- |
| React Router | 613,590 bytes | 190,187 bytes     |
| Ours         | 541,321 bytes | 167,650 bytes     |

## Commit

`feat(rasengan): run on the router's own engine behind sageMode.router`

[Decision 0029]: ../../decisions/0029-route-modules-keep-rasengan-conventions.md
