# Decision 0034: `main` holds the next major version, `v2` maintains the current one

|            |                                                                        |
| ---------- | ---------------------------------------------------------------------- |
| State      | Accepted                                                               |
| Date       | 2026-12-23                                                             |
| Replaces   | None                                                                   |
| Comes from | Preparing version 3 of `rasengan` (RFC-0018 router, RFC-0019 devtools) |

## Context

The router of RFC-0018 replaces React Router, a breaking change, and the devtools of RFC-0019 build on it. Both are
meant for version 3 of `rasengan`. Version 2 is in use and must keep receiving fixes until version 3 is stable, and
some time after.

Until this decision the repository had one living branch, `main`, and an unmaintained `v1`.

## Decision

- `main` holds the next major version of `rasengan`, and the development of every other package.
- `v2`, cut from `main` on 2026-12-23 before the router was merged, maintains `rasengan` 2.x. Only `rasengan` is
  released from it.
- A fix that concerns both versions lands on `main` first and is copied to `v2` with `git cherry-pick -x`.
- npm distribution tags keep both lines apart: prereleases of version 3 go to `alpha` or `beta`, and a 2.x release
  published after 3.0.0 goes to `previous`. Both rules already come from `@vitejs/release-scripts`.

The process is described in [Releasing](../running/releasing.md#branches).

## Options set aside

- **A `next` branch for version 3, with `main` staying on version 2.** Every open pull request already targets
  `main`, and `next` would have to take every change of `main` for months. A maintenance branch only takes fixes,
  so it moves little.
- **Release every package from both branches.** Futon, the runtime platform and the server framework have their own
  versions, which do not follow `rasengan`. Releasing them from two branches would publish two competing lines.
- **A separate repository for version 2.** It would lose the history and the shared tooling, for a branch that only
  takes fixes.

## Consequences

- `.github/workflows/ci.yml` also runs on pushes to `v2`. Pull requests to `v2` were already checked.
- The changelog of `rasengan` on `main` does not list the 2.x versions released from `v2`.
- Fixes to `rasengan` that touch the router or the server rendering cannot be cherry-picked as they are once
  `main` runs on the new router: they are written twice.
- The documentation site will have to keep the 2.x documentation reachable once version 3 replaces it (roadmap,
  question Q12).

## Revisit when

- Version 2 stops being maintained: `v2` then becomes read-only, like `v1`.
- Version 4 starts: cut `v3` from `main` the same way.
