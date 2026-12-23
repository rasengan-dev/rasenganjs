# Decision 0038: A generated `Register` types paths, links, params and loader data

|            |                                                                   |
| ---------- | ----------------------------------------------------------------- |
| State      | Accepted                                                          |
| Date       | 2026-12-23                                                        |
| Replaces   | None                                                              |
| Comes from | [RFC-0020](../proposals/RFC-0020-Loaders-One-Model.md), section 6 |

## Context

[RFC-0018], section 10, fixed the shape of `Register` (`router/src/types/register.ts`), but nothing writes it.
`href()`, `<Link to>` and `useParams()` accept anything unless the application writes `Register` by hand, and the
params a loader receives are `Record<string, string | undefined>`.

[RFC-0018]: ../proposals/RFC-0018-Rasengan-Router.md

## Decision

- `rasengan typegen` writes `.rasengan/types/register.d.ts`, which fills `Register` by module augmentation: `pages`
  (each full pattern and its params, from the compiled route tree) and `routeModules` (each route module, by route
  identifier).
- The file is ignored by git. `rasengan dev` rewrites it when a route module is added, removed or renamed.
  `rasengan build` writes it before building. The `tsconfig.json` of the starter templates includes it.
- `defineLoader()` and `defineClientLoader()` accept a page pattern to type their params:
  `defineLoader<'/users/:id'>(...)`.
- A configuration-based router that cannot be compiled at type generation time falls back to the loose types.
- Type generation is part of RFC-0020, in tickets of their own that do not depend on client loaders.

## Options set aside

- **One generated types file per route**, as React Router does. More precise, but hundreds of files and an import
  in every route module. It can come later if it is asked for.
- **A committed file next to `src/`.** It would conflict on every branch that adds a route.

## Consequences

- An application that wrote `Register` by hand removes it, or the two declarations conflict.
- Continuous integration type-checks against the routes of the commit, since `rasengan build` writes the file;
  `pnpm run typecheck` without a build needs `rasengan typegen` first.

## Revisit when

Applications ask for types per route without passing a pattern, or the generation becomes slow on large route trees.
