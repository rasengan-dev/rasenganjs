# 09: `rasengan typegen` writes `Register`

|            |                                                                                                                         |
| ---------- | ----------------------------------------------------------------------------------------------------------------------- |
| Depends on | None                                                                                                                    |
| Where      | `packages/frontend/router/src/types/`, `packages/frontend/rasengan/src/cli/`, `packages/frontend/rasengan/src/scripts/` |
| RFC-0020   | Section 6, [Decision 0038]                                                                                              |

## Context

The shape of `Register` exists, but nothing writes it. A command compiles the route tree and writes the declaration
file that fills it.

## Read before starting

- [Decision 0038], RFC-0018, section 10.
- `router/src/types/register.ts`, `router/type-tests/register.d.ts`.
- `router/src/building/compile-router.ts` and `list-paths.ts`: the compiled tree and its patterns.
- `rasengan/src/cli/index.ts`: how `dev` and `build` are declared.

## To do

- A function in the router, `writeRegister(tree, options)`, that returns the text of the declaration file: `pages`
  (each full pattern, with its params and whether each is optional) and `routeModules` (each file-based route
  module, by route identifier, as `typeof import(...)` relative to the output file).
- `rasengan typegen` loads `app.router` through Vite's module runner, compiles it, and writes
  `.rasengan/types/register.d.ts`. A router that cannot be compiled is reported, and the command writes `pages`
  from file-based routes only.
- Measure the time for a tree of 1,000 routes and write it here.

## Out of scope

- Watch mode, the call in `rasengan build`, and the pattern argument: ticket 10.

## Finished when

- In `apps/playground/rasengan-router-demo`, after `rasengan typegen`, `<Link to="/user/42">` is a type error when
  the route is `/users/:id`, and `href('/users/:id', { id: '1' })` type-checks.
- Unit tests cover optional segments, groups, and the `[_locale]` segment.

## Documentation to update

- `docs/running/developing.md`: the command.
- `docs/code-tour.md`: where the generator lives.

## Commit

`feat(rasengan): generate the Register types with rasengan typegen`

[Decision 0038]: ../../decisions/0038-a-generated-register-types-routes.md
