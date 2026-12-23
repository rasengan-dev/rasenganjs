# Decision 0039: Loaders under React Server Components keep the same declarations

|            |                                                                   |
| ---------- | ----------------------------------------------------------------- |
| State      | Accepted                                                          |
| Date       | 2026-12-23                                                        |
| Replaces   | None                                                              |
| Comes from | [RFC-0020](../proposals/RFC-0020-Loaders-One-Model.md), section 9 |

## Context

React Server Components come behind `sageMode.rsc` ([#195]). In a `'use client'` module, the default export becomes
a client reference on the server, and a `loader` export next to it cannot run as a server loader. The rule must be
written before [#195] starts, so that it builds on the same declarations.

[#195]: https://github.com/rasengan-dev/rasenganjs/issues/195

## Decision

- Under `sageMode.rsc`, `export const loader` runs in the `rsc` environment. A server component receives its data
  as props; a client component below it reads it with `useLoaderData()`.
- Client navigations get data and rendered elements in one payload (`<path>.rsc`), instead of `<path>.data`.
- A `'use client'` route module cannot export `loader`. The build fails, names the file, and says to move the loader
  into a server module ([Decision 0037]) set with `Page.loader`, or to move `'use client'` to a component the page
  renders. No sibling `[id].loader.ts` convention.
- `clientLoader` is allowed in `'use client'` route modules only, with the rules of [Decision 0035].
- [#195] implements these rules; RFC-0020 has no ticket for them.

[Decision 0035]: 0035-client-loaders-run-in-the-browser.md
[Decision 0037]: 0037-server-modules-carry-server-loaders.md

## Options set aside

- **A sibling `[id].loader.ts` file.** A new file convention, where a server module already covers the case.
- **Ignoring the `loader` of a `'use client'` module.** The page would render without its data, silently.

## Consequences

- The proposal of [#195] starts from these rules, and may change them only by replacing this decision.
- Applications write loaders the same way with and without React Server Components.

## Revisit when

The proposal of [#195] is written, or React changes how `'use client'` modules export values to the server.
