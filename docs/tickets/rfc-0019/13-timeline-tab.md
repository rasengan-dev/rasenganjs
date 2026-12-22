# 13: The Timeline tab

|            |                                                                           |
| ---------- | ------------------------------------------------------------------------- |
| Depends on | 12                                                                        |
| Where      | `packages/frontend/devtools/src/`, `packages/frontend/router/src/client/` |
| RFC-0019   | Section 10                                                                |

## Context

Second version. What happened over time: navigations, loaders, redirects and prefetches.

## Read before starting

- Section 10 and the risk on two clocks.
- `packages/frontend/router/src/turbo-stream/`: `decode()`.

## To do

- Add prefetches to the events of `observe`.
- The list of navigations with their duration and how they ended, and the loaders of the selected one as bars. A
  server loader is placed inside its request, without an exact start.
- The data response of a navigation, decoded, with its status, its headers and its size. Choose how to read it without
  sending the request twice, and write it here.
- `notFound()` and `redirect()`, with the route that threw them. Pause and clear.

## Out of scope

- Recording across a reload of the document.

## Finished when

- In `rasengan-router-demo`, a redirect, an interrupted navigation, a prefetch then a click, and a revalidation can
  each be read from the tab.
- Two hundred events do not slow the page down.

## Documentation to update

- `packages/frontend/devtools/README.md` and the page of the public site.

## Commit

`feat(devtools): add the timeline tab`
