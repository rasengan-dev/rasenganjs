# 08: Server loaders and the transform that removes them from the client

|            |                                                                                 |
| ---------- | ------------------------------------------------------------------------------- |
| Depends on | 06                                                                              |
| Where      | `packages/frontend/router/src/`, `packages/frontend/rasengan/src/core/plugins/` |
| RFC-0018   | Section 2 (route modules), [Decision 0029]; first phase of [#196]               |

## Context

A loader declared with `export const loader` runs on the server, or at build time, and never reaches the browser.
This ticket adds the declaration, its types and the transform; ticket 09 makes the browser use it.

## Read before starting

- [#196], sections 1 and 7.
- [Decision 0029].
- `flatRoutes()` in the router (how page and layout modules are read).
- `core/plugins/index.ts` in `rasengan` (the client environment of the Vite plugin).

## To do

- `defineLoader(fn)` and the types `LoaderArgs` (`params`, `request`, `context`: the Futon context) and
  `PageProps<typeof loader>` (props through `Serialize<T>`, ticket 05).
- `flatRoutes()` reads `mod.loader`, then `mod.default.loader`. A module with both fails the build with a message
  that names the file.
- `Page.loader = ...` logs a deprecation warning once per page in development.
- `pages()` passes the Futon context to loaders.
- `@rasenganjs/router/vite`: `removeServerExports(code, id)` removes `loader` and `generatePaths` from page and
  layout modules, then lets unused imports be dropped. Use the parser Vite already provides; no new dependency
  without asking.
- The Vite plugin of `rasengan` calls it in the client environment only.
- Tests: the transform on modules with and without server exports, with imports used only by the loader, with
  `export { loader }` and `export const loader = defineLoader(...)`.

## Out of scope

- Configuration-based routing keeps `Page.loader` ([RFC-0018], section 3).
- `clientLoader` (third phase of [#196]).

## Finished when

- In `apps/playground/file-based-routing`, a page with `export const loader` importing a server-only module builds,
  and neither the loader nor the module appears in `dist/client/`.
- A module with both declarations fails the build with the expected message.

## Documentation to update

- `docs/architecture.md`: where loaders run.
- `docs/glossary.md`: "Loader" (server loader, isomorphic `Page.loader`).

## Commit

`feat(router): declare server loaders and remove them from the client build`

[#196]: https://github.com/rasengan-dev/rasenganjs/issues/196
[Decision 0029]: ../../decisions/0029-route-modules-keep-rasengan-conventions.md
[RFC-0018]: ../../proposals/RFC-0018-Rasengan-Router.md
