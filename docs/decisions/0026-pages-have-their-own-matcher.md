# Decision 0026: Pages have their own matcher, separate from Futon's, with stable route identifiers

|            |                                                      |
| ---------- | ---------------------------------------------------- |
| State      | Accepted                                             |
| Date       | 2026-12-21                                           |
| Replaces   | None                                                 |
| Comes from | [RFC-0018](../proposals/RFC-0018-Rasengan-Router.md) |

## Context

[Decision 0012] made React Router the only page matcher, and set aside mirroring the page tree in Futon's router
because two engines could disagree. With React Router leaving ([Decision 0025]), pages need a matcher. Futon's radix
tree returns one handler per request; pages need a branch (every route from the root to the leaf, with the params
of each level). React Router is itself moving to `@remix-run/route-pattern`, still behind a flag.

## Decision

- `@rasenganjs/router` has its own matcher, written for Rasengan's segment rules: static segments, `:name`,
  `:name?`, optional static segments, index routes, layouts without a path, and a catch-all used by the not-found
  route only.
- The same matcher runs on the server (in `pages()`) and in the browser. Page paths are matched by it alone.
- It returns a branch, ranks routes close to React Router's score so that existing applications match the same
  routes, decodes each segment on its own, and is compiled once, not on each request.
- Futon keeps its radix tree for API routes and server applications. No common matching core for now.
- Every route has a stable identifier: for file-based routing, the file path under `_routes/` without its extension
  (`users/[id]`, `users/layout`); for configuration-based routing, the path of the page, unless the page sets `id`.

## Options set aside

- **`@remix-run/route-pattern`.** At version 0.22 and still behind a flag in React Router; the matcher is the piece
  the server and the browser share, so we want to own it.
- **A common core with Futon's radix tree.** The two answer different questions (one handler, or a branch). Sharing
  is possible later, once both are stable.
- **A required `id` in configuration-based routing.** Every existing router would have to change.

## Consequences

- The structural 404 guard of [Decision 0012] uses the router's matcher instead of React Router's `matchRoutes()`.
- React Router's tests on matching, ranking and path resolution are adapted to this matcher.
- Route identifiers appear in `useRouteLoaderData(id)`, `revalidate({ routes })` and the data protocol; changing
  the rule later is a breaking change.

[Decision 0012]: 0012-one-fallback-handler-for-pages.md
[Decision 0025]: 0025-rasengan-owns-its-router.md

## Revisit when

Futon's router and the page matcher show the same structure and the same speed, or a new segment rule (such as a
catch-all in file names) is added.
