# 08: Server and client loaders in configuration-based routing

|            |                                                                                                                                             |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Depends on | 03, 07                                                                                                                                      |
| Where      | `packages/frontend/router/src/building/`, `packages/frontend/router/src/react/rasengan/routes.tsx`, `packages/frontend/router/src/loading/` |
| RFC-0020   | Section 5, [Decision 0037]                                                                                                                  |

## Context

In configuration-based routing, `Page.loader` set to a function from a server module is a server loader: the
browser gets its data through the data request. A plain function stays the deprecated isomorphic loader.
`Page.clientLoader` is the client loader.

## Read before starting

- [Decision 0037], [Decision 0026] (route identifiers in configuration-based routing).
- `building/compile-router.ts`: where `component.loader` is read.
- `react/rasengan/routes.tsx`: `createReactRoute()` for configuration-based routes.
- `server/pages.ts`: the routes a data request may run.

## To do

- When `component.loader` carries the server mark, compile the route as a server loader: marked in the browser,
  run by `pages()` on the server (the real function, since the server build has the real module), answered by the
  data request with the page's route identifier.
- No deprecation warning for a marked `Page.loader`; the warning stays for a plain one.
- `Page.clientLoader` read in `compile-router.ts`, with the behavior of tickets 03 and 04.
- The refusal of ticket 05 applies: a marked `Page.loader` in a single-page application fails the build.
- Remove `test.fails` from the configuration-based routing test of ticket 01.

## Out of scope

- Removing the isomorphic `Page.loader`: the next major version.

## Finished when

- A configuration-based page of `apps/playground/rasengan-router-demo` whose loader comes from a server module is
  absent from the client build, and runs on the server on navigation.
- The tests of `@rasenganjs/router` pass.

## Documentation to update

- `docs/architecture.md`, section 3.3: configuration-based routes may load from the server.
- The deprecation notice of `Page.loader` in the changelog: only the isomorphic form goes away.

## Commit

`feat(router): server and client loaders in configuration-based routing`

[Decision 0026]: ../../decisions/0026-pages-have-their-own-matcher.md
[Decision 0037]: ../../decisions/0037-server-modules-carry-server-loaders.md
