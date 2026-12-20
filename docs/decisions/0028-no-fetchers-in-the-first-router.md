# Decision 0028: The first version of the router has no fetchers and no actions

|            |                                                      |
| ---------- | ---------------------------------------------------- |
| State      | Accepted                                             |
| Date       | 2026-12-21                                           |
| Replaces   | None                                                 |
| Comes from | [RFC-0018](../proposals/RFC-0018-Rasengan-Router.md) |

## Context

In React Router 8.5.5, fetchers and actions hold most of the race handling of the browser engine (about 830 lines
for fetchers alone, and many of the tests named after reported bugs). `rasengan` re-exports `useFetcher` but has no
actions, and API routes ([Decision 0013]) already give applications a place for mutations.

[Decision 0013]: 0013-api-routes-build-a-futon-router.md

## Decision

- The first version of `@rasenganjs/router` has no fetchers, no actions and no forms: no `useFetcher`, `Form`,
  `useSubmit`, `useActionData` or `action` export.
- Mutations go through API routes, followed by a revalidation: `useRevalidator().revalidate()` reloads the current
  branch, `revalidate({ routes })` reloads the given routes.
- `useNavigation()` has two states, `idle` and `loading`.
- Also left out of the first version: lazy route discovery (the browser receives the whole manifest), blocking back
  and forward navigation (`useBlocker` covers push and replace), view transitions of our own (React's
  `<ViewTransition>` covers them), hash history, and routes declared in JSX (`<Routes>`, `useRoutes`).

## Options set aside

- **Fetchers and actions from the start.** They would double the size and the risk of the browser engine before it
  has proven itself on navigations.
- **Keep `useFetcher` as a thin wrapper over `fetch`.** It would carry React Router's name without its behavior.

## Consequences

- `useFetcher`, `useRoutes`, `createRoutesFromChildren` and `matchRoutes` leave the exports of `rasengan`, as
  announced breaking changes.
- With only GET data requests, the router needs no request body handling and no cross-site request forgery check.

## Revisit when

Applications need optimistic updates or several concurrent mutations on one page. Fetchers then come in their own
proposal.
