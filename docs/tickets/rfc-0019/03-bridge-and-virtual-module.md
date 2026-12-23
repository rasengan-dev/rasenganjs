# 03: The bridge and its virtual module

|            |                                                                                                                                             |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Depends on | 01, 02                                                                                                                                      |
| Where      | `packages/frontend/rasengan/src/devtools/` (new), `packages/frontend/rasengan/src/core/plugins/`, `packages/frontend/rasengan/src/entries/` |
| RFC-0019   | Section 2 (loading), section 3 (bridge), [Decision 0031]                                                                                    |

## Context

Errors have to be recorded before the first module of the application runs. This ticket installs the bridge from a
script of its own. The current overlay stays, and reads its errors from the bridge.

## Read before starting

- [Decision 0031].
- `core/plugins/index.ts` and `server/virtual/index.ts`: how virtual modules are made.
- `entries/server/index.tsx`: the order of the scripts in `TemplateLayout`.
- `entries/tree-position.tsx`: the number of children must not change here.

## To do

- The bridge: error log, event log (the last 200 events), `subscribe()`. No React. Two errors with the same source,
  message and first stack frame make one entry that counts its occurrences.
- The virtual module `virtual:rasengan/devtools`, given by a plugin that applies to the development server only. It
  installs the bridge and its listeners (`error`, in the capture phase too for a script that fails to load, and
  `unhandledrejection`).
- Read `import.meta.hot` in the code of the virtual module itself, give it to the bridge, and listen to `vite:error`
  there.
- In `TemplateLayout`, write its script after the refresh preamble and before `/src/index`, in development only. Check
  the error page and the single-page application shell.
- Load `@rasenganjs/devtools` with a dynamic import after the bridge. The application does not depend on that package
  directly: with pnpm, it has to be resolved from the folder of `rasengan`. Make Vite optimize it from the start
  (`optimizeDeps.include`), or the first visit reloads the page.
- `entries/client/render.tsx` sets `bridge.app` after `hydrate()`. `errorStore` becomes a view of the bridge, and the
  listeners of `ErrorOverlayProvider` are removed.
- Guard every call from the application to the bridge: a failure goes to the console and stops there.
- Send hydration errors (`onRecoverableError`) to the bridge.

## Out of scope

- What is blocking and what is not: ticket 04.
- When an error leaves: ticket 05.

## Finished when

- The tests of ticket 01 for early errors, hydration errors and repeated errors pass without `test.fails`.
- A syntax error in a module imported by `src/index` is in the bridge, although the application did not start.
- It works in an application where `rasengan` is installed as a real folder of `node_modules`, `vite:error` included.
- `useId()` still gives the same identifiers on the server and in the browser.
- The time to hydrate `file-based-routing` in development is measured before and after, and written here.

## Documentation to update

- `docs/architecture.md`: the bridge and the order of the scripts.
- `docs/code-tour.md`: the new folder and the virtual module.
- `docs/running/releasing.md`: `rasengan` now needs `@rasenganjs/devtools`, so it moves down one release level.

## Differences from the plan

Recorded when the ticket was done, for follow-up.

- **The script of the devtools comes first, before the client of Vite**, not after the refresh preamble. Between two
  module scripts, the browser may handle the error that Vite sends when a module cannot be transformed: placed after
  the client, the bridge missed it on the first load. The virtual module imports the client of Vite (for
  `import.meta.hot`), so both now run in one step. To keep the interface after the preamble, the virtual module
  imports `@rasenganjs/devtools` once the document is parsed (`DOMContentLoaded`). Fast Refresh still works in
  `rasengan-router-demo`.
- **Provisional sources**, until ticket 04: an uncaught error, a rejected promise and the error of a page the server
  could not render are `runtime`; every error given by `RouterProvider` is `loader`; `ErrorBoundaryFallback` gives
  `render`. The new listeners already give `build` (`vite:error`), `startup` (a script that fails to load) and
  `hydration`. `isBlocking()` follows the table of section 7 and is already in the bridge: ticket 04 checks it row by
  row.
- **For ticket 04, to check**: on the error page of the server, the inline module script that sets
  `__RASENGAN_SSR_ERROR__` comes after `/src/index` in the document, so `renderApp()` may read it before it is set.
- **The error page writes `/src/index` twice**: a failed start makes one `startup` entry counted twice.
- **`compileRouter()` runs a second time** in development, for `bridge.app.routes`: `hydrate()` does not return its
  compiled routes.

Checks:

- A syntax error in `src/main.tsx` of `rasengan-router-demo` gives two entries in the bridge, the message of Vite
  (`build`) and the script that failed (`startup`), on three reloads out of three, although the application did not
  start.
- In an application installed from packed tarballs, where `rasengan` is a real folder of `node_modules` and the
  application does not depend on `@rasenganjs/devtools`: the devtools are found from `rasengan`, optimized from the
  start (no reload on the first visit), and `vite:error` reaches the bridge.
- The single-page application shell and the error page have the script first. `hydrate-document.test.tsx` passes:
  `useId()` gives the same identifiers.
- Time to hydrate `file-based-routing` in development, from the start of the navigation to the end of `renderApp()`,
  over six loads after a first one: before, 284, 205, 132, 154, 297 and 151 milliseconds (median 180); after, 144,
  185, 255, 95, 99 and 129 milliseconds (median 137). The difference is within the noise of the measure.

## Commit

`feat(rasengan): record errors before the application starts`

[Decision 0031]: ../../decisions/0031-devtools-load-on-their-own-in-development.md
