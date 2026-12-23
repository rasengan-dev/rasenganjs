# 09: Data requests from the browser, through React Router's `dataStrategy`

|            |                                                                                          |
| ---------- | ---------------------------------------------------------------------------------------- |
| Depends on | 07, 08                                                                                   |
| Where      | `packages/frontend/router/src/client/`, `packages/frontend/rasengan/src/entries/client/` |
| RFC-0018   | Plan phase 3; first phase of [#196]                                                      |

## Context

The browser still runs React Router's engine. Its `dataStrategy` option lets us decide how loaders are called: this
ticket sends one data request per navigation instead of running loaders in the browser. With it, server loaders
work on client navigation, which fixes the bug described in [#196].

## Read before starting

- [Decision 0027].
- React Router 8.5.5: `lib/dom/ssr/single-fetch.tsx` (`singleFetchLoaderNavigationStrategy`,
  `fetchAndDecodeViaTurboStream`, `unwrapSingleFetchResult`).
- `entries/client/render.tsx` in `rasengan`.

## To do

- `createDataStrategy()` in `@rasenganjs/router/client`: for the routes React Router asks to load, send one
  `GET <path>.data?_routes=...` (omit `_routes` when every route of the branch loads), decode the turbo-stream,
  return `{ data }` or `{ error }` per route.
- Handle a 202 redirect (navigate, replace, or reload the document); a response without `X-Rasengan-Data` becomes a
  route error response with its status.
- Routes whose loader is `Page.loader` (isomorphic) keep running in the browser, as today.
- `rasengan` passes the strategy to `createBrowserRouter()`.

## Out of scope

- Our own browser engine: tickets 11 to 13.

## Finished when

- In `apps/playground/file-based-routing`, navigating by link to a page with a server loader sends one `.data`
  request, the loader logs on the server and not in the browser.
- Redirects from loaders work on client navigation; a loader error shows the route's error boundary.

## Documentation to update

- `docs/architecture.md`, section 3.3.
- `apps/docs-v2`: the loaders page (server loaders, the data request is public, `Page.loader` deprecated).
- `packages/frontend/rasengan/CHANGELOG.md`.

## Commit

`feat(router): load page data from the server on client navigation`

[#196]: https://github.com/rasengan-dev/rasenganjs/issues/196
[Decision 0027]: ../../decisions/0027-page-data-travels-in-turbo-stream.md
