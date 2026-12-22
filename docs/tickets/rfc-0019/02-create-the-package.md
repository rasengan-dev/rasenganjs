# 02: Create the `@rasenganjs/devtools` package

|            |                                                           |
| ---------- | --------------------------------------------------------- |
| Depends on | None                                                      |
| Where      | `packages/frontend/devtools/`                             |
| RFC-0019   | Section 1 (packages), section 3 (bridge), [Decision 0030] |

## Context

The package that holds the interface. This ticket creates it with the type of the bridge and nothing to see yet.

## Read before starting

- [Decision 0030] and [Decision 0022].
- `packages/frontend/router/package.json`, `tsdown.config.ts` and `vitest.config.ts`, as a model.
- `docs/running/releasing.md`: what a new published package needs.

## To do

- Create the package: ECMAScript modules, CommonJS and type declarations, `CHANGELOG.md`, `README.md`, tests, type
  check.
- `react` and `react-dom` as peer dependencies, `@rasenganjs/router` as a dependency, never `rasengan`.
- Export the type `DevtoolsBridge` with the types of its error log and its event log (section 3), and
  `mountDevtools(bridge)`, which does nothing yet.
- Export `getBridge()`, which reads `Symbol.for('rasengan.devtools')` and reports a version it does not know in the
  console.

## Out of scope

- Loading it from `rasengan`: ticket 03.

## Finished when

- `pnpm run build`, `pnpm run typecheck` and the tests of the package pass from the root.
- An import of the package on the server, without a `document`, does not throw.

## Documentation to update

- `docs/architecture.md` and `docs/code-tour.md`: the new package.
- `docs/glossary.md`: "Devtools" and "Bridge".

## Commit

`feat(devtools): create the @rasenganjs/devtools package`

[Decision 0022]: ../../decisions/0022-library-package-outputs.md
[Decision 0030]: ../../decisions/0030-rasengan-records-devtools-show.md
