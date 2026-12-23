# Decision 0029: Route modules keep Rasengan's conventions, and hooks keep their names

|            |                                                                                                                        |
| ---------- | ---------------------------------------------------------------------------------------------------------------------- |
| State      | Accepted, what the next major version removes narrowed by [Decision 0037](0037-server-modules-carry-server-loaders.md) |
| Date       | 2026-12-21                                                                                                             |
| Replaces   | None                                                                                                                   |
| Comes from | [RFC-0018](../proposals/RFC-0018-Rasengan-Router.md)                                                                   |

## Context

Replacing React Router ([Decision 0025]) could have been the moment to adopt a new interface for pages, loaders and
links. Applications built on `rasengan` 2 would then have to be rewritten. The new interface also has to fit server
loaders ([#196]) and generated types.

[#196]: https://github.com/rasengan-dev/rasenganjs/issues/196
[Decision 0025]: 0025-rasengan-owns-its-router.md

## Decision

- **File conventions do not change.** No catch-all segment in file names for now (`[...slug]` comes later, outside
  RFC-0018).
- **A page or layout module may export** `default`, `loader` (server or build), `clientLoader` (browser),
  `metadata`, `generatePaths`, `headers`, `shouldRevalidate`, `ErrorBoundary` and `Pending`.
- **A loader returns `{ props, meta }`**, as today. It may also `throw redirect(location, status?)` or
  `throw notFound()`. The `redirect` key of the result stays accepted.
- **`Page.loader = ...` is deprecated**: it keeps working, isomorphic as today, with a warning in development, and
  is removed in the next major version of `rasengan`. A module with both `export const loader` and `Page.loader`
  fails the build.
- **`Pending`** is the loading state of a route. It is shown after a short delay, to avoid a flash on fast
  navigations; the delay has a default value and can be set per route. The router-wide `loaderComponent` stays, as
  the default `Pending` of its routes.
- **Hooks and components keep React Router's names** (`useNavigate`, `useParams`, `Link`, `NavLink`, `Outlet` and
  the others listed in RFC-0018, section 9).
- **`<Link to>` takes a string**, checked against the generated `Register` with template literal types. `href()`
  builds paths with params.
- **Validated search parameters** (a schema per route) come after RFC-0018.

## Options set aside

- **Any data from loaders, as in React Router.** Every loader would change, for little gain; `throw redirect()`
  gives the useful part.
- **An interface in the style of TanStack Router** (`useParams({ from })`, `<Link to params>`). Better types, but a
  rewrite of every application.
- **Showing `Pending` at once.** It flashes on navigations that finish in a few milliseconds.
- **Supporting `Page.loader` forever.** Its code always reaches the browser, which is what [#196] fixes.

## Consequences

- An application that imports only from `rasengan` keeps its code; one that imports from `react-router` directly
  moves its imports to `rasengan`.
- The default `Pending` delay is chosen in the ticket that builds it, and documented.
- The next major version of `rasengan` removes `Page.loader`.

## Revisit when

Typed search parameters are designed, or the next major version of `rasengan` is planned.
