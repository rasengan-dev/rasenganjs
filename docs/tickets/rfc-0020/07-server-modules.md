# 07: Server modules: the client stub

|            |                                                                                      |
| ---------- | ------------------------------------------------------------------------------------ |
| Depends on | 01                                                                                   |
| Where      | `packages/frontend/router/src/vite/`, `packages/frontend/rasengan/src/core/plugins/` |
| RFC-0020   | Section 5, [Decision 0037]                                                           |

## Context

A module named `*.server.ts`, `*.server.tsx`, `*.server.js` or `*.server.jsx` never reaches the browser. In the
client environment it is replaced by a stub whose functions are marked as server loaders and throw when called.

## Read before starting

- [Decision 0037].
- `router/src/vite/remove-server-exports.ts`: how the module is parsed with Vite's parser.
- `router/src/client/data-strategy.ts`: `markServerLoader()`, shared through `Symbol.for`.

## To do

- `isServerModule(id)` and `stubServerModule(code, id)` in `router/src/vite/`. The stub imports
  `markServerLoader()` from `@rasenganjs/router/client` and exports, for each exported function (declarations,
  `export const x = defineLoader(...)`, re-exports), a marked function that throws "<export> of <file> runs on the
  server only". Type exports are dropped. Any other value export throws at build time, naming the file and the
  export. `export *` is refused the same way, since its names are unknown.
- A Vite plugin in `rasengan`, in the client environment only, that applies the stub. The server environments keep
  the real module.
- Remove `test.fails` from the server module test of ticket 01.

## Out of scope

- Reading the mark in configuration-based routing: ticket 08.

## Finished when

- The client build of a playground that imports a server module holds none of its code nor its imports.
- A server module that exports a constant fails the client build with the message.
- Unit tests cover each kind of export.

## Documentation to update

- `docs/architecture.md`: server modules.
- `docs/glossary.md`: "Server module".
- `docs/code-tour.md`: where the stub lives.

## Commit

`feat(router): keep server modules out of the client build`

[Decision 0037]: ../../decisions/0037-server-modules-carry-server-loaders.md
