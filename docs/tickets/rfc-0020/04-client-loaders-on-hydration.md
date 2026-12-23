# 04: Client loaders on hydration

|            |                                                                                |
| ---------- | ------------------------------------------------------------------------------ |
| Depends on | 03                                                                             |
| Where      | `packages/frontend/router/src/client/`, `packages/frontend/router/src/server/` |
| RFC-0020   | Sections 1 and 2, [Decision 0035]                                              |

## Context

On the first load, a client loader does not run when the server gave data, unless `hydrate` is set. A route with a
client loader and no loader has no server data: the server renders its `Pending` component, and the client loader
runs after hydration.

## Read before starting

- [Decision 0035].
- `client/router.ts`: `getHydrationLoads()`, which already reads `loader.hydrate`.
- `server/pages.ts` and `server/hydration.tsx`: how the branch renders and what the hydration data holds.

## To do

- Carry `clientLoader.hydrate` to the browser loader built in ticket 03, so that `getHydrationLoads()` sees it.
- During hydration, `serverLoader()` returns the route's hydration data and sends no request.
- In `pages()`, a route with a client loader and no loader renders its `Pending` (or the router's
  `loaderComponent`) in the document, and its hydration data says it has none, so the browser runs the client
  loader.
- Remove `test.fails` from the hydration test of ticket 01.

## Out of scope

- Single-page applications, which have no hydration data: ticket 06.

## Finished when

- With `hydrate = true`, the client loader runs once after hydration and its `serverLoader()` sends no request.
- A page with only a client loader shows its `Pending` in the HTML of the server, then its data, without a
  hydration mismatch warning.
- The tests of `@rasenganjs/router` pass.

## Documentation to update

- `docs/architecture.md`: hydration with client loaders.

## Commit

`feat(router): run client loaders on hydration when asked`

[Decision 0035]: ../../decisions/0035-client-loaders-run-in-the-browser.md
