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

## How the server drops the old module

The `hotUpdate` hook of `serverUpdatePlugin()`, for the `ssr` environment, drops the evaluated modules of the changed
file from the module runner of the requests, with every module that imports them up to the route modules and the
router (`invalidateFile()` in `server/dev/module-runner.ts`), and only then sends `rasengan:server-update`. Vite
watches the file before it calls the hook (`onFileChange()` drops the result of its transform), so the next
`runner.import()` evaluates the new code. Vite drops the modules from the runner too, by a `full-reload` message on
the channel of the runner, then imports its entry points again: that message is handled at a time nothing can wait
for, which is why the hook does not rely on it. A runner that no request created yet has nothing to drop.

## Differences from the plan

Recorded when the ticket was done, for follow-up.

- **The router gives `onRouteRendered(routeId)`**, a prop of `RouterProvider` that RFC-0019, section 4 does not list:
  `RenderErrorBoundary` calls it when it commits without an error (`componentDidMount` and `componentDidUpdate`).
  Nothing else tells that a route rendered again without throwing: Fast Refresh mounts again a boundary that had
  caught an error, without rendering its parents. Chosen over a delay after each update, which depends on the timing
  of Fast Refresh.
- **An error is kept by the route of its error boundary**, as the engine keys `state.errors`, not by the route whose
  loader threw. A `loader` error leaves once that route has no error; `retryLoaders()` revalidates that route and the
  routes below it, so that the loader that threw runs again.
- **A render error outside the router** (`ErrorBoundaryFallback`, around the application) has no route, and leaves
  only when the document reloads.
- **The current overlay made the browser reload the page** on each change of a file of the server: it reads the
  source of a stack frame as `?raw`, which puts the file in the graph of the browser, with no hot module boundary.
  `serverUpdatePlugin()` leaves these modules out of the hot updates of the `client` environment. Ticket 07 can drop
  this filter if the popup reads sources another way.
- **A page that failed to start reloads on `vite:beforeUpdate`**, before Vite applies an update the page cannot
  accept.

Checks, in `rasengan-router-demo`, with a page and a file of the server added for the check and removed since (a
loader that returns the text of `src/server/probe.ts`):

- Ten times out of ten, breaking `probe.ts` then fixing it without touching the browser: the error left, the page
  showed the new text, and the page never reloaded. The data request after each fix was the one of `retryLoaders()`.
- Editing `probe.ts` while nothing failed: `rasengan:server-update` reached the browser, and no data request left.
- A syntax error in a page, the application started: a `build` error, then nothing once fixed, without a reload.
- A syntax error in `src/main.tsx`: a `build` and a `startup` error, no `bridge.app`. Once fixed, Vite sent a hot
  update (not a reload), the bridge reloaded the page, and the application started without an error.

## Commit

`fix(rasengan): remove development errors once they are fixed`

[Decision 0032]: ../../decisions/0032-only-blocking-errors-open-the-popup.md
