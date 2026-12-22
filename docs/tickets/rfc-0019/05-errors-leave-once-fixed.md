# 05: Errors leave once they are fixed

|            |                                                                                            |
| ---------- | ------------------------------------------------------------------------------------------ |
| Depends on | 04                                                                                         |
| Where      | `packages/frontend/rasengan/src/devtools/`, `packages/frontend/rasengan/src/core/plugins/` |
| RFC-0019   | Section 8, [Decision 0032]                                                                 |

## Context

Nothing removes an error today. This ticket applies the table of section 8, and tells the browser about files that
only the server imports.

## Read before starting

- Section 8.
- Vite's client, `clearOverlayOrReloadOnFirstUpdate()`: it reloads a page that failed to start only when Vite's own
  overlay is on screen, and `rasengan` turns it off.
- `server/dev/module-runner.ts`: one runner is shared by all requests and invalidated by hot updates.

## To do

- `build` errors leave on `vite:afterUpdate`.
- `loader` errors leave when the loader of the same route succeeds, or when the page moves to a branch without that
  route. `render` errors leave when the route renders again without throwing.
- When the bridge has no `app` and holds a `build` or `startup` error, reload the document on the next update.
- A plugin with a `hotUpdate` hook for the server environment sends `rasengan:server-update` to the browser. When a
  `loader` error is in the list, the bridge calls `router.revalidate({ routes })` for its route.
- Make sure that the server has dropped the old module before the browser asks again. Write in this ticket how it was
  done.

## Out of scope

- Reloading data on each edit when nothing failed.

## Finished when

- The test of ticket 01 for errors that are never cleared passes without `test.fails`, and no `test.fails` of ticket
  01 is left.
- In a playground: fixing a syntax error clears it, also when the application had not started.
- Fixing a file that only a loader imports clears the error without touching the browser, ten times out of ten.
- Editing such a file while nothing failed sends no data request.

## Documentation to update

- `docs/architecture.md`: the `rasengan:server-update` event.

## Commit

`fix(rasengan): remove development errors once they are fixed`

[Decision 0032]: ../../decisions/0032-only-blocking-errors-open-the-popup.md
