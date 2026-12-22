# 15: Run `rasengan` on our engine, behind a setting

|            |                                                                           |
| ---------- | ------------------------------------------------------------------------- |
| Depends on | 10, 13, 14                                                                |
| Where      | `packages/frontend/rasengan/src/`, `packages/frontend/router/src/client/` |
| RFC-0018   | Plan phase 5                                                              |

## Context

Both engines must run the same applications before one replaces the other. A setting in the application
configuration chooses the engine, so the playgrounds and the tests can run on both.

## Read before starting

- `entries/client/render.tsx`, `entries/server/`, `core/config/` in `rasengan`.
- `apps/playground/` (every playground listed in `.claude/launch.json` and in `docs/running/developing.md`).

## To do

- A setting, `router: 'react-router' | 'rasengan'` under `sageMode` (default `'react-router'` in this ticket).
- `hydrate()` in `@rasenganjs/router/client`; with the setting on, `renderApp()` calls it, and `pages()` renders
  with our bindings (a static router of our own replaces React Router's static handler).
- `rasengan` re-exports hooks and components from the engine chosen at build time.
- Run the tests of `rasengan` and the playgrounds' smoke checks against both engines (a test matrix or an
  environment variable).
- Fix the differences found, in the router.
- Left by ticket 13:
  - Turn the compiled route tree into routes of the bindings, with `CompiledRoute.pending` as the `Pending` of a
    route whose module exports none.
  - Give `onError` of `RouterProvider` to the error overlay in development (`errorStore`).
  - Check that the built package knows development from production on each side (`isDevelopment()`: Vite's
    `import.meta.env.DEV`, `NODE_ENV` where it does not exist, as in the CommonJS build).
  - Check that a navigation reuses the data `<Link prefetch>` asked for: the browser keeps it only if the response
    of the data request allows it.
- Left by ticket 14: re-export `Register`, `href()` and the typed hooks from `rasengan`, so that
  `declare module 'rasengan'` fills them.

## Out of scope

- Changing the default: ticket 16.

## Finished when

- Every playground works with `router: 'rasengan'` in development and production, in server rendering, static
  generation and single-page application modes.
- The tests of `rasengan` pass with both engines.
- The client bundle size of `apps/playground/file-based-routing` is measured with both engines and noted.

## Documentation to update

- `docs/running/developing.md`: how to try a playground on each engine.
- `docs/glossary.md`: the setting, if it gets a name of its own.

## Commit

`feat(rasengan): run on the router's own engine behind sageMode.router`
