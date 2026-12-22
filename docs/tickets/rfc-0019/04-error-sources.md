# 04: Give each error its source, and leave `notFound()` out

|            |                                                                                                                                       |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Depends on | 03                                                                                                                                    |
| Where      | `packages/frontend/rasengan/src/devtools/`, `packages/frontend/rasengan/src/entries/`, `packages/frontend/router/src/react/rasengan/` |
| RFC-0019   | Section 7, [Decision 0032]                                                                                                            |

## Context

The popup opens for blocking errors only, so each error needs a precise source. Today, a page the server cannot render
looks like a rejected promise, and `notFound()` looks like an error.

## Read before starting

- [Decision 0032] and the table of section 7.
- `toError()` and `ErrorBoundary` in `packages/frontend/router/src/react/rasengan/error-boundary.tsx`.
- `packages/frontend/router/src/react/router-provider.tsx`: the calls to `onError`.

## To do

- The sources `build`, `startup`, `render`, `loader`, `server`, `runtime` and `hydration`, and one function that says
  which are blocking.
- Tell a loader error from a render error: `onError` receives `errorInfo` only for an error thrown while rendering. An
  error at the first load of the application, before `bridge.app` is set, is a `startup` error.
- Recognize `notFound()` with `isRouteErrorResponse()` and status 404, **before** `toError()`. Record it as an event,
  not as an error. Any other thrown `Response` is a loader error.
- The default `ErrorBoundary` shows a short message in development instead of nothing, the not-found one for a 404,
  the same on the server and in the browser. The server gives an `onError` too (`reportedInBrowser`, in
  `server/pages/render.tsx`), which only hides that message: remove it if nothing else needs it.
- Escape the error written by `renderErrorPage()`, as the hydration data is (`<`, `>`, `&`, U+2028 and U+2029).

## Out of scope

- The popup itself: ticket 07. Until then, the current overlay still opens for every error of the bridge.

## Finished when

- The tests of ticket 01 for the source of server errors, `notFound()` and `</script>` pass without `test.fails`.
- One test per row of the table of section 7 checks the source and whether it is blocking.
- In `rasengan-router-demo`, `notFound()` in a loader shows a message on the page and no error, also on a route without
  an `ErrorBoundary` of its own (the playground has none: add one for the check).

## Documentation to update

- `docs/architecture.md`: the sentence on `onError` and the error overlay.

## Commit

`fix(rasengan): give each development error its source, and leave notFound() out`

[Decision 0032]: ../../decisions/0032-only-blocking-errors-open-the-popup.md
