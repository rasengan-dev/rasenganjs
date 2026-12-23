# 10: Types in development and in the build, and params by pattern

|            |                                                                                                                                           |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Depends on | 02, 09                                                                                                                                    |
| Where      | `packages/frontend/rasengan/src/core/plugins/`, `packages/frontend/rasengan/src/scripts/`, `packages/frontend/router/src/model/loader.ts` |
| RFC-0020   | Section 6, [Decision 0038]                                                                                                                |

## Context

The generated file stays up to date in development, is written before each build, and lets loaders type their
params from a page pattern.

## Read before starting

- [Decision 0038].
- Ticket 09.
- `rasengan/src/core/plugins/index.ts`: the watcher of route modules.

## To do

- In `rasengan dev`, rewrite the file when a route module is added, removed or renamed, and when the router file
  changes. Writing an identical file is skipped, so that the editor does not reload types for nothing.
- `rasengan build` writes the file before building.
- `defineLoader<Pattern>()` and `defineClientLoader<Pattern, L>()` type `params` with `PageParams<Pattern>`.
- The playgrounds include `.rasengan/types` in their `tsconfig.json` and ignore `.rasengan/` in git.
- List the change to make in the starter templates (`rasenganjs-starter` and `chidori`, in their own
  repositories): include the file in `tsconfig.json`, ignore `.rasengan/`.

## Out of scope

- Changing the starter templates themselves: they live in other repositories.

## Finished when

- Adding a page in `rasengan dev` makes its path accepted by `<Link to>` without a restart.
- `defineLoader<'/users/:id'>(async ({ params }) => params.id.length)` type-checks without a non-null assertion.
- `pnpm run typecheck` is clean.

## Documentation to update

- `docs/running/developing.md`: the file and when it is written.
- `docs/architecture.md`: the build writes the types first.

## Commit

`feat(rasengan): keep the route types up to date in development and in the build`

[Decision 0038]: ../../decisions/0038-a-generated-register-types-routes.md
