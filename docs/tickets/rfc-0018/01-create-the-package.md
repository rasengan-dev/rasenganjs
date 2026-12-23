# 01: Create the `@rasenganjs/router` package

|            |                                                  |
| ---------- | ------------------------------------------------ |
| Depends on | None                                             |
| Where      | `packages/frontend/router/`, `scripts/`, `docs/` |
| RFC-0018   | Section 1 (packages and layers), [Decision 0025] |

## Context

Every later ticket moves code into, or writes code in, `@rasenganjs/router`. This ticket creates the empty package
with its entry points, its build and its place in the release, and nothing else.

## Read before starting

- [Decision 0022]: what every library ships (ECMAScript modules, CommonJS, type declarations, changelog).
- [Decision 0023]: packages grouped by product.
- `packages/frontend/sitemap/` as a model of a small frontend package built with tsdown.
- `docs/running/releasing.md` and `scripts/pkg-path.ts`, `scripts/release.ts`.

## To do

- Create `packages/frontend/router/` with `package.json` (`@rasenganjs/router`, version `0.1.0`, MIT), `tsconfig.json`,
  `tsdown.config.ts`, `README.md`, `CHANGELOG.md` and `src/`.
- Declare the entry points, each with an empty `index.ts` that exports nothing yet: `.`, `./react`, `./client`,
  `./server`, `./vite`, `./turbo-stream`.
- Peer dependencies: `react` and `react-dom` (same ranges as `rasengan`). Dependency: `@rasenganjs/futon`
  (`workspace:*`), used by `./server` only.
- Add a `vitest` setup and one placeholder test so `pnpm --filter @rasenganjs/router test` runs.
- Add `@rasenganjs/router` (`workspace:*`) to the dependencies of `rasengan`.
- Register the package in `scripts/pkg-path.ts` and `scripts/release.ts`.

## Out of scope

- Any routing code: it moves in ticket 02.

## Finished when

- `pnpm --filter @rasenganjs/router build` produces every entry point in `dist/`, with types.
- `pnpm run typecheck` is clean, and `rasengan` still builds.

## Documentation to update

- `docs/code-tour.md`: the new package in the tree of section 1 and in section 2.
- `docs/architecture.md`: the package in the list of frontend packages.
- `docs/running/releasing.md`: the tag, the folder and the release level (level 1, needs futon; `rasengan` moves
  after it).
- `docs/invariants.md`: a new rule, "`rasengan` depends on `@rasenganjs/router`, never the reverse", sourced from
  [Decision 0025].

## Commit

`feat(router): create the @rasenganjs/router package`

[Decision 0022]: ../../decisions/0022-library-package-outputs.md
[Decision 0023]: ../../decisions/0023-packages-grouped-by-product.md
[Decision 0025]: ../../decisions/0025-rasengan-owns-its-router.md
