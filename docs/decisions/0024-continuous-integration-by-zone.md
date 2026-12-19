# Decision 0024: Continuous integration checks only the zones a change touches

|            |                                                                  |
| ---------- | ---------------------------------------------------------------- |
| State      | Accepted                                                         |
| Date       | 2026-12-19                                                       |
| Replaces   | None                                                             |
| Comes from | Decision 0023 (packages grouped by product), roadmap question Q6 |

## Context

Until this decision, continuous integration built every package and checked the types, on every pull request,
and ran no test. A failing test was only found at release time.

Since [Decision 0023](0023-packages-grouped-by-product.md), `packages/` has one folder per zone: `core`, `frontend`,
`server` and `cli`. No package depends on a package of another zone, except on `core`.

## Decision

`.github/workflows/ci.yml` builds, type-checks and tests the zones a change touches, one job per zone:

- a change in `frontend`, `server` or `cli` checks that zone;
- a change in `core` checks `core`, `frontend` and `server`;
- a change to a file shared by every package (the lockfile, the workspace, `scripts/`) checks every zone;
- a change anywhere else checks nothing.

The rules live in one file, `.github/areas.yml`. A last job, "CI result", sums up the zones and is the check to
require before merging.

## Options set aside

- **Check every package on every change.** Simple, but a change to the server framework would wait for the
  frontend tests, which build and serve a real application.
- **Let pnpm pick the changed packages and their dependents** (`pnpm --filter "...[origin/main]"`). Finer, but the
  jobs would not show the zones, and a change to a shared file would need its own rule anyway.
- **One workflow per zone, with `paths` filters.** A workflow that does not start leaves a required check
  waiting forever, so no check could be required.

## Consequences

- A package must declare a `test` script, and one without tests runs `vitest run --passWithNoTests`.
- A dependency from one zone to another (other than `core`) must be added to the rules, or a change could break
  a zone that is not checked.
- The pull request lists the files changed through the GitHub API, so the job that chooses the zones needs the
  `pull-requests: read` permission.

## Revisit when

- A package of one zone depends on a package of another zone that is not `core`.
- Checking a zone takes long enough that checking only the changed packages would pay off.
