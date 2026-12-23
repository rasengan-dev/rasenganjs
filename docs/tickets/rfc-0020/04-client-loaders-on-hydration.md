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

## Differences from the plan

Recorded when the ticket was done, for follow-up.

- **`serverLoader()` during hydration** comes from the engine, not the data strategy: `getMatchesToLoad()` gives
  `createEngineMatch()` the hydration data of the route, and its `handler` passes a `serverLoader()` that returns it,
  over the one of the data strategy.
- **The static router computes `initialized`** from the data, as `isWaitingForData()` does in the browser: a route
  with a loader, no data and no error makes the first render show `Pending`. Routes without a default export have no
  loader once loaded, so they never wait.
- **Configuration-based routing is left to ticket 08.** `pages()` marks a route as `clientOnly` from file-based
  modules only.
- **The playground**: the client loader of `squad/[name]` sets `hydrate`, so the file the server rendered fills the
  cache from the hydration data.

Checks:

- Tests in `client-loaders.test.tsx`: `hydrate = true` runs the client loader once after hydration with no request;
  a page with only a client loader shows its `Pending` in the HTML of the server, then its data, without a
  recoverable error; that route is absent from the hydration data and from a data request. Both new tests fail
  without the change in `pages()`.
- In `rasengan dev`, on `rasengan-router-demo`: loading `/squad/Kaede` runs its client loader once in the browser
  with no request; Ren then sends `/squad/Ren.data?_routes=squad/[name]`, and Kaede again sends nothing. No error in
  the console.

## Commit

`feat(router): run client loaders on hydration when asked`

[Decision 0035]: ../../decisions/0035-client-loaders-run-in-the-browser.md
