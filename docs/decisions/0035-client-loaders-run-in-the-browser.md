# Decision 0035: A client loader runs in the browser, and calls the server loader only when it asks

|            |                                                        |
| ---------- | ------------------------------------------------------ |
| State      | Accepted                                               |
| Date       | 2026-12-23                                             |
| Replaces   | None                                                   |
| Comes from | [RFC-0020](../proposals/RFC-0020-Loaders-One-Model.md) |

## Context

[RFC-0018] made `export const loader` run on the server only. An application has no supported loader that runs in
the browser: no browser cache, no way to combine server data with browser state, and no loader at all in a
single-page application, except the deprecated `Page.loader` ([Decision 0029]).

[RFC-0018]: ../proposals/RFC-0018-Rasengan-Router.md
[Decision 0029]: 0029-route-modules-keep-rasengan-conventions.md

## Decision

- A page or layout module may export `clientLoader`, declared with `defineClientLoader()`. It runs in the browser,
  in every rendering mode. It returns `{ props, meta }`, like a loader, and may `throw redirect()` or
  `throw notFound()`.
- On a client navigation and on a revalidation, a route with a `clientLoader` runs it, and its `loader` does not
  run on its own. The client loader calls `serverLoader()` when it wants the server data.
- On the first load, the client loader does not run when the server gave data for the route.
  `clientLoader.hydrate = true` makes it run right after hydration. A route with a `clientLoader` and no `loader`
  has no server data: the server renders its `Pending` component and the client loader runs after hydration.
- `serverLoader()` is given only when the module exports `loader`. During hydration it returns the hydration data.
  In server rendering it sends its own data request for its route (`_routes=<id>`). In static generation it reads
  the page's `.data` file, fetched once per navigation.
- The routes of a navigation that have a `loader` and no `clientLoader` keep sharing one data request
  ([Decision 0027]).
- The `meta` of a client loader replaces the `meta` of the route's loader in the browser. The document rendered by
  the server keeps the loader's `meta`.
- `defineClientLoader<typeof loader>()` types `serverLoader()` and checks that the client loader returns the
  loader's serialized shape.

[Decision 0027]: 0027-page-data-travels-in-turbo-stream.md

## Options set aside

- **`serverLoader()` joins the single data request.** The data strategy would have to know, before client loaders
  run, which of them will call it.
- **A cache inside the router.** Every application wants a different one; the client loader lets it choose.
- **Running the client loader on the first load by default.** The page would load its data twice.

## Consequences

- A route with both loaders gets server data on the first load and client data afterwards. The public
  documentation explains it, and the type check of `defineClientLoader()` catches most mismatches.
- Each `serverLoader()` call in server rendering is one more request in the navigation.
- The devtools timeline shows client loaders as running in the browser, through the router's observer
  ([Decision 0033]).

[Decision 0033]: 0033-the-router-reports-what-it-does.md

## Revisit when

Applications ask for client loaders whose server data arrives in the shared request, or for a cache of the router.
