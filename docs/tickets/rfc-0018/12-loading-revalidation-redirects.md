# 12: Browser engine: loading, revalidation, redirects, scroll and blocking

|            |                                                                  |
| ---------- | ---------------------------------------------------------------- |
| Depends on | 09, 11                                                           |
| Where      | `packages/frontend/router/src/client/`                           |
| RFC-0018   | Section 8 (the browser engine), [Decision 0027], [Decision 0028] |

## Context

The second half of the engine: loading data on each navigation, through the data request of ticket 09 (or a
`Page.loader` in the browser), deciding what to reload, and following redirects.

## Read before starting

- React Router 8.5.5, `lib/router/router.ts`: `handleLoaders`, `getMatchesToLoad`, `shouldRevalidateLoader`,
  `isNewRouteInstance`, `startRedirectNavigation`, `processRouteLoaderData`, `mergeLoaderData`,
  `findNearestBoundary`, the blocker functions, `enableScrollRestoration`.
- `lib/router/navigation.ts` (validation of external targets).

## To do

- Choose the routes to load: new routes, changed params or path, changed search, reload of the same URL, routes
  asked by `revalidate({ routes })`, then the route's `shouldRevalidate`.
- Load them with one data request (ticket 09) and run `Page.loader` routes in the browser; merge loader data,
  keeping the data of reused routes; place errors on the nearest error boundary.
- Redirects: relative to the route, same origin reduced to a path, full document load on a new origin or outside
  the base path, refused schemes, replace when asked.
- `revalidate({ routes })`, with `state.revalidation`.
- Scroll: save positions by location key, restore on back and forward navigation, `preventScrollReset`, hash
  targets.
- Blocking push and replace navigations (one blocker at a time); back and forward blocking is out of scope
  ([Decision 0028]).
- Hydration: start from the hydration data; routes without data load after start and show their `Pending`.
- Adapt React Router's tests on interruptions, revalidation (without fetchers), redirects, scroll restoration and
  hydration.

## Out of scope

- React bindings: ticket 13.

## Finished when

- The adapted tests pass.
- A navigation interrupted by another one never commits the first one's data (dedicated test).

## Documentation to update

- None beyond the router's own README.

## Commit

`feat(router): load data, revalidate and follow redirects in the browser engine`

[Decision 0027]: ../../decisions/0027-page-data-travels-in-turbo-stream.md
[Decision 0028]: ../../decisions/0028-no-fetchers-in-the-first-router.md
