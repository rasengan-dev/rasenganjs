# 09: Observe navigations and loaders in the browser engine

|            |                                                                                          |
| ---------- | ---------------------------------------------------------------------------------------- |
| Depends on | None                                                                                     |
| Where      | `packages/frontend/router/src/client/`, `packages/frontend/rasengan/src/entries/client/` |
| RFC-0019   | Section 4, [Decision 0033]                                                               |

## Context

The state of the engine says where it is, not what it did: an interrupted navigation or a loader that was skipped
leaves no trace.

## Read before starting

- [Decision 0033].
- `packages/frontend/router/src/client/router.ts`, `hydrate.ts` and `data-strategy.ts`, with their tests.

## To do

- An optional `observe` function in `RouterInit` and in the options of `hydrate()`, with typed events.
- `navigation`: from, to, how it started (link, back or forward, `revalidate()`), when, and how it ended (committed,
  interrupted, redirected).
- `loader`: the route, where it ran (server or browser), its duration in the browser, its outcome (data, error,
  redirect, kept).
- An exception thrown by `observe` never reaches the engine.
- In development, `rasengan` gives the bridge as the observer, so that the events reach its event log.

## Out of scope

- Prefetches: ticket 13.

## Finished when

- Tests cover a plain navigation, an interrupted one, a redirect, a revalidation, a failing loader, and a layout that
  keeps its data.
- The existing tests of the engine pass unchanged.
- The size of the client bundle of `file-based-routing` is measured before and after, and written here.

## Documentation to update

- `CHANGELOG.md` of `@rasenganjs/router`.

## Differences from the plan

Recorded when the ticket was done, for follow-up.

- **The events have the shape of the bridge's** (`RouterNavigationEvent`, `RouterLoaderEvent`), without naming the
  devtools: `rasengan` gives the events to `bridge.record()` as they come.
- **The first load reports the loaders it runs, and no navigation.** Those the server ran are in the page, with their
  durations in the `Server-Timing` of the document. In a single-page application, every loader of the first page
  runs in the browser and is reported.
- **The events of the loaders come before the event of the navigation**, when it commits or redirects. An
  interrupted navigation reports none: what its loaders gave is thrown away.
- **A redirect keeps the trigger of the navigation that asked for it**, and a revalidation that restarts a navigation
  in progress keeps the trigger of that navigation. The navigation it restarts reports `interrupted`.
- **Where a loader ran**: `browser` when the engine called it, `server` when it is marked with `markServerLoader()`
  and the data strategy did not call it. A loader of the server has no duration in the browser.
- **A redirect a loader throws is `redirect`**, though the engine receives it as an error.
- **What an observer throws goes to the console** (`console.error`), and the navigation goes on.
- **Nothing is measured without an observer**: the timings are not created.
- **Two tests of `rasengan` changed**: `notFound()` and `redirect()` were checked against an event log that only
  `not-found` events filled. They now look at the `not-found` events, and the redirect test checks that the loader
  that redirected is reported.

Size of the client bundle of `apps/playground/file-based-routing` (every JavaScript file of `dist/client`):

|        | Bytes   | Gzip    |
| ------ | ------- | ------- |
| Before | 533,623 | 164,400 |
| After  | 534,826 | 164,879 |
| Change | +1,203  | +479    |

Checks:

- Router tests: `observe.test.ts` (a plain navigation, an interrupted one, a redirect, a revalidation, a loader of the
  server, a failing loader with a layout that keeps its data, the first load, back and forward, an observer that
  throws). The tests of the engine pass unchanged: 837 in all.
- In `rasengan-router-demo`, the event log after clicks: `/squad` (`layout` kept, `squad/layout` from the server,
  `squad/index` in the browser), `/missions` interrupted by `/cargo`, `/vault` redirected to `/gate`, back to
  `/cargo` (`history`), and `revalidate()` (`layout` and `cargo/index` run again).

## Commit

`feat(router): let an observer follow navigations and loaders`

[Decision 0033]: ../../decisions/0033-the-router-reports-what-it-does.md
