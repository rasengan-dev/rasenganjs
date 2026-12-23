# Decision 0037: Server modules carry server loaders, in configuration-based routing too

|            |                                                                   |
| ---------- | ----------------------------------------------------------------- |
| State      | Accepted                                                          |
| Date       | 2026-12-23                                                        |
| Replaces   | Part of [Decision 0029]: what the next major version removes      |
| Comes from | [RFC-0020](../proposals/RFC-0020-Loaders-One-Model.md), section 5 |

[Decision 0029]: 0029-route-modules-keep-rasengan-conventions.md

## Context

A loader set as a property of a component (`Page.loader`) cannot be removed from the client build, so
configuration-based routing has no server loader. [Decision 0029] removes `Page.loader` in the next major version,
which would leave configuration-based routing with no loader at all.

## Decision

- A module whose file name ends in `.server.ts`, `.server.tsx`, `.server.js` or `.server.jsx` is a server module. It
  never reaches the browser, wherever it is imported from. There is no `server/` folder convention for now.
- In the client environment, a plugin replaces each server module with a stub. Each exported function becomes a
  function marked with `markServerLoader()`, which throws "runs on the server only" when called. A server module
  may only export functions and types: any other value export fails the client build, naming the file and the
  export.
- `Page.loader` set to a marked function is a server loader: on navigation the browser gets its data through the
  data request, with the page's route identifier ([Decision 0026]). It gets no deprecation warning.
- `Page.loader` set to a plain function stays the deprecated isomorphic loader.
- `Page.clientLoader` is the client loader of configuration-based routing ([Decision 0035]).
- The next major version of `rasengan` removes the **isomorphic** `Page.loader` only. The property stays for server
  loaders and client loaders.

[Decision 0026]: 0026-pages-have-their-own-matcher.md
[Decision 0035]: 0035-client-loaders-run-in-the-browser.md

## Options set aside

- **Removing `Page.loader` assignments from the syntax tree.** Fragile beyond the simplest form, and it does not
  survive `'use client'`.
- **A `loaders` map in `defineRouter()`.** It keeps the loader away from the page and repeats the path.

## Consequences

- File-based route modules may import from server modules too; `export const loader` stays the simpler way there.
- A secret imported from a file without the `.server` suffix still reaches the browser if client code imports it.
  Server modules make the safe path easy; they do not check the others.
- [Decision 0029] gets a state line that points here.

## Revisit when

Applications ask for a `server/` folder, or the stub turns out to hide a mistake that a build error would catch.
