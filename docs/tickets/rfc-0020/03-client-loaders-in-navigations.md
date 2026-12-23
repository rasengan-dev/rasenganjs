# 03: Client loaders in navigations, and `serverLoader()`

|            |                                                                                                  |
| ---------- | ------------------------------------------------------------------------------------------------ |
| Depends on | 02                                                                                               |
| Where      | `packages/frontend/router/src/client/`, `packages/frontend/router/src/react/rasengan/routes.tsx` |
| RFC-0020   | Sections 1, 2 and 7, [Decision 0035]                                                             |

## Context

On a client navigation and on a revalidation, a route with a `clientLoader` runs it instead of joining the data
request. Its `serverLoader()` fetches the route's server data when it is called.

## Read before starting

- [Decision 0035], [Decision 0027].
- `client/data-strategy.ts`: `createDataStrategy()`, `askServer()`, `markServerLoader()`.
- `react/rasengan/routes.tsx`: `loaderOf()`, `loadRoute()`.
- `client/router.ts`: `reportLoaders()`, for the devtools.

## To do

- `loadRoute()` builds the browser loader of a route from its `clientLoader` when it has one. That loader is not
  marked as a server loader, so the data strategy calls it.
- `serverLoader()`: in server rendering, `GET <path>.data?_routes=<id>` through `askServer()`, with the
  navigation's abort signal; on a static site, the page's `.data` file, fetched once per navigation and shared by
  every client loader that asks. A redirect or an error of the answer is thrown from `serverLoader()`.
- Calling `serverLoader()` in a module without `loader` throws a message that names the file.
- The `meta` of the client loader's result is the route's `meta` in the browser.
- The observer reports client loaders with `runsOn: 'browser'`, and the data request of `serverLoader()` as a
  `data-request` event ([Decision 0033]).
- Remove `test.fails` from the tests of ticket 01 on navigation and `serverLoader()`.

## Out of scope

- The first load: ticket 04.
- Configuration-based routing: ticket 08.

## Finished when

- In `apps/playground/rasengan-router-demo`, a page whose client loader caches `serverLoader()` sends no data
  request when the user navigates back to it. The devtools timeline shows the client loader in the browser.
- A navigation where some routes have a client loader and others only a `loader` sends one shared data request for
  the latter, plus one per `serverLoader()` call.
- The tests of `@rasenganjs/router` pass.

## Documentation to update

- `docs/architecture.md`, section 3.3: client loaders in the data strategy.

## Commit

`feat(router): run client loaders on navigation`

[Decision 0027]: ../../decisions/0027-page-data-travels-in-turbo-stream.md
[Decision 0033]: ../../decisions/0033-the-router-reports-what-it-does.md
[Decision 0035]: ../../decisions/0035-client-loaders-run-in-the-browser.md
