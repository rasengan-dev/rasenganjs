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

## Commit

`feat(rasengan): record errors before the application starts`

[Decision 0031]: ../../decisions/0031-devtools-load-on-their-own-in-development.md
