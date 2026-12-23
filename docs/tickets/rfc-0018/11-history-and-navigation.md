# 11: Browser engine: history and navigation state

|            |                                                 |
| ---------- | ----------------------------------------------- |
| Depends on | 03                                              |
| Where      | `packages/frontend/router/src/client/`          |
| RFC-0018   | Section 8 (the browser engine), [Decision 0028] |

## Context

The first half of our browser engine: the history and the state machine of a navigation, without React. Data
loading comes in ticket 12. The engine has no fetchers and no actions ([Decision 0028]).

## Read before starting

- RFC-0018, section 8, and "What a replacement has to carry", subsection "Browser engine".
- React Router 8.5.5: `lib/router/history.ts` (browser history with `idx`), `lib/router/router.ts`: `createRouter`,
  `navigate`, `startNavigation`, `completeNavigation`, `normalizeTo`, `isHashChangeOnly`, `getShortCircuitMatches`.

## To do

- `createBrowserHistory()`: push, replace, back and forward navigation with an index in the history state; the
  fallback to `location.assign` when `pushState` throws (iOS limit), except on `DataCloneError`; URL building that
  handles the `"null"` origin; one listener at a time. A memory history for tests.
- `createRouter({ routes, history, basename, hydrationData })` with `state` (location, matches, loader data,
  errors, navigation `idle` or `loading`, revalidation, scroll position to restore), `subscribe()`, `navigate()`,
  `dispose()`.
- `navigate(to, { replace, state, preventScrollReset })`: resolve relative targets and the base path, match,
  reject external targets, handle hash-only changes without loading, the not-found route when nothing matches.
- The last navigation wins: each navigation aborts the previous one with an `AbortController`.
- For now, commit without loading data (a stub that ticket 12 replaces).
- Adapt React Router's tests on history, navigation and path resolution that do not involve fetchers or actions.

## Out of scope

- Loaders, revalidation, redirects, scroll restoration in the DOM: ticket 12. React: ticket 13.

## Finished when

- The adapted tests pass, with the memory history and with a DOM environment for the browser history.

## Documentation to update

- `docs/code-tour.md`: the browser engine in the router's section.

## Commit

`feat(router): add the browser history and the navigation state`

[Decision 0028]: ../../decisions/0028-no-fetchers-in-the-first-router.md
