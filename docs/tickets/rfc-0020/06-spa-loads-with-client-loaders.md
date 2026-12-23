# 06: Single-page applications load with client loaders

|            |                                                                                          |
| ---------- | ---------------------------------------------------------------------------------------- |
| Depends on | 03, 05                                                                                   |
| Where      | `packages/frontend/router/src/client/`, `packages/frontend/rasengan/src/entries/client/` |
| RFC-0020   | Section 3, [Decision 0035], [Decision 0036]                                              |

## Context

The shell of a single-page application has no hydration data. Each route with a client loader runs it on the first
load, and shows its `Pending` until it ends.

## Read before starting

- [Decision 0035], [Decision 0036].
- `rasengan/src/server/dev/handlers.tsx`: the shell.
- `client/router.ts`: `getHydrationLoads()` without hydration data.

## To do

- Check that, without hydration data, every route with a client loader runs it on the first load, and that its
  `Pending` (or the router's `loaderComponent`) shows meanwhile. Fix what does not.
- A client loader that calls `serverLoader()` in a single-page application cannot exist after ticket 05, since the
  module has no `loader`: check that the message of ticket 03 is what the user sees if it is called anyway.

## Out of scope

- Static generation, which has hydration data.

## Finished when

- `apps/playground/file-based-routing`, switched to `ssr: false`, loads a page with a client loader on the first
  load and on navigation, in `rasengan dev` and after `rasengan build`, served by a static file server.

## Documentation to update

- `docs/architecture.md`: the first load of a single-page application.

## Commit

`feat(router): load single-page applications with client loaders`

[Decision 0035]: ../../decisions/0035-client-loaders-run-in-the-browser.md
[Decision 0036]: ../../decisions/0036-single-page-applications-refuse-server-loaders.md
