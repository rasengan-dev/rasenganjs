# 11: The Route tab

|            |                                   |
| ---------- | --------------------------------- |
| Depends on | 08, 09, 10                        |
| Where      | `packages/frontend/devtools/src/` |
| RFC-0019   | Section 5                         |

## Context

The answer to the first questions of the proposal: what matched, what each loader returned, how long it took and where
it ran.

## Read before starting

- Section 5 and the risk on prefetched responses.
- `compileRouter()` and `createMatcher()` in `@rasenganjs/router`.

## To do

- The route tree from `bridge.app.routes`, with the matched branch marked. A static route can be opened from there.
- A field that takes a URL and shows the route that would answer it, with its params, base path included.
- The matched branch from the root to the leaf: params, `server` or `browser`, duration, or `kept`. Server durations
  come from `Server-Timing`, for the document and for the data request of the navigation.
- A response read from the cache of a prefetch says so instead of showing a duration.
- The details of a route: its data, "Open file" when it has a source file, and "Revalidate".
- The data viewer: text only, one level at a time, with `Date`, `Map`, `Set`, `BigInt`, promises (pending, resolved,
  rejected) and cycles.

## Out of scope

- Outlines on the page: ticket 15.

## Finished when

- The durations and places are right in `rasengan-router-demo` for a first load, a navigation that keeps a layout, a
  revalidation and a prefetched link.
- It works in the three rendering modes, and with configuration-based routing.
- A loader that returns 10,000 rows, a cycle or HTML text does not slow the panel down or change it.

## Documentation to update

- `packages/frontend/devtools/README.md`.

## Commit

`feat(devtools): add the route tab`
