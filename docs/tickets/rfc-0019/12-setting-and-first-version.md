# 12: The `devtools` setting, production checks and public documentation

|            |                                                                                                                |
| ---------- | -------------------------------------------------------------------------------------------------------------- |
| Depends on | 11                                                                                                             |
| Where      | `packages/frontend/rasengan/src/core/config/`, `packages/frontend/rasengan/src/core/plugins/`, `apps/docs-v2/` |
| RFC-0019   | Section 11, Plan                                                                                               |

## Context

What is left before the first version: a way to turn the devtools off, the proof that production has none of them, and
the public documentation.

## Read before starting

- Section 11 and the end of the plan.
- `core/config/utils/define-config.ts`: it builds its result from a fixed list of keys and drops the others.
- The `rasengan-config` skill, if it lists the settings.

## To do

- `devtools?: boolean` in `AppConfig`, on by default, copied by `defineConfig()` and given to the virtual module.
- With `false`: no button, no panel, and the popup still opens for blocking errors.
- A test that builds a playground and looks for the devtools, the bridge and the virtual module in the output, in the
  three rendering modes.
- A test that a production page and its `.data` have no `Server-Timing` header from `rasengan`.
- A page on the public site, and the setting in its configuration reference.
- Go through the list at the end of the plan, and write the results here.

## Out of scope

- The `api` key, which `defineConfig()` drops too. It is a separate bug, to fix in a commit of its own.
- Publishing the package.

## Finished when

- Every point of "The first version is finished when" in the plan is checked.

## Documentation to update

- `docs/invariants.md`: no code of the devtools in a production build, from [Decision 0031].
- `docs/roadmap.md`: the first version is done.
- `docs/architecture.md`: the setting.
- `CHANGELOG.md` of the packages.

## Commit

`feat(rasengan): add the devtools setting and check that production has none`

[Decision 0031]: ../../decisions/0031-devtools-load-on-their-own-in-development.md
