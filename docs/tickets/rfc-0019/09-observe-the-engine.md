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

## Commit

`feat(router): let an observer follow navigations and loaders`

[Decision 0033]: ../../decisions/0033-the-router-reports-what-it-does.md
