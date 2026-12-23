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

## Differences from the plan

Recorded when the ticket was done, for follow-up.

- **`devtoolsPlugin()` reads the setting itself**, from `rasengan.config.js`, as the router of `_api/` reads its prefix:
  the plugin has no access to the configuration that `rasengan()` loads. A file that is missing or cannot be read
  leaves the devtools on.
- **`mountDevtools(bridge, { panel: false })`** is how the setting reaches the interface. Without the panel, the
  bridge and the interface still load, for the popup; the shortcut does nothing, the panel does not open again on
  load, the data requests are not watched, and the popup offers no "Open in panel" (its close button says "Close").
- **The production test builds `rasengan-router-demo`**, copied to a temporary folder, in the three rendering modes,
  then serves the server build. It looks for what only the devtools have: their interface (`rdt-root`, the name of
  the element, its title) and the code of the bridge that records (`installBridge`, `createBridge` and the others).
  `withBridge()`, the lookup of a bridge that production code keeps, is allowed: it reads one key and finds nothing.
  `_api/` is removed for the static and single-page builds, which refuse it. The build of a single-page application
  does not exit once done (a message port stays open after `index.html` is written): the test stops it once it prints
  its last line. It needs the packages built, as continuous integration does before the tests, and takes 7 seconds.
- **The public page is `/docs/configuring/devtools`**, in the Configuring section, and the configuration reference
  has the `devtools` option.

To follow up:

- **A server loader in a single-page application** (`export const loader`, taken out of the browser bundle) reads its
  data from a `.data` file, which the development server answers with the HTML page. The error says `200 OK:
  <!DOCTYPE html>`: it should say that this loader needs a server. `rasengan-router-demo` cannot run as a single-page
  application for this reason.
- **The build of a single-page application does not exit by itself** (see above): `rasengan build` waits forever.
  Probably the template imported to write `index.html`, whose module graph keeps a message port open.
- From ticket 07, still open: the stack of a loader error from the server marks a wrong line (`[kind].page.tsx:5:1`).

## Checks

"The first version is finished when", from the plan:

- **The table of section 7**, in `rasengan-router-demo` and `file-based-routing` (a temporary page whose loader and
  component throw on demand), in server rendering:
  - a loader that throws on the server: the popup, "Loader error";
  - a component that throws, reached by a navigation: the popup, "Render error"; it leaves once the route renders
    without throwing;
  - an error thrown from a timer, a promise nobody handles: no popup, the count goes up;
  - `notFound()`: no popup, no error;
  - a mismatch at hydration (a `<span>` that differs between the server and the browser, in `main.tsx`): no popup,
    one `hydration` error;
  - `main.tsx` that throws on the server only: the popup, "Server error";
  - a module that Vite cannot transform: see the next point.
- **The same table in a single-page application**, in `file-based-routing` (`ssr: false`): the loader runs in the
  browser and opens the popup, the render error, the timer and `notFound()` behave as in server rendering. The server
  rows do not apply. `rasengan-router-demo` cannot run as a single-page application (see "To follow up").
- **A syntax error in `main.tsx`, imported by `src/index`**, in both applications, in server rendering and as a
  single-page application: the popup, "Build error", "The application could not start", the line marked, while
  `bridge.app` is not set. Fixed, the page reloads by itself and has no error.
- **No devtools in a production build**: `production-build.test.ts` (7 tests) passes in the three rendering modes, and
  the page `/squad/Kaede` and its `.data`, served by `rasengan-serve`, have no `Server-Timing` header.
- **`useId()`**: on `/` of `rasengan-router-demo`, the `Orb` component gives `_R_57a_` and `_R_9ba_` on the server and
  in the browser, with the devtools on and with `devtools: false`, and the bridge records no hydration error.
- **`devtools: false`** in `rasengan-router-demo`: no button, no panel even when the preference asks to open it
  again, and `/trials/loader` still opens the popup, without "Open in panel".
- **The time to hydrate** `/squad` of `rasengan-router-demo` in development, from the start of the navigation to the
  first effect of `App` (a temporary `performance.mark()`), six reloads each, the loaders of the page included:

  | Case                                         | Times (milliseconds)         | Median |
  | -------------------------------------------- | ---------------------------- | ------ |
  | No script of the devtools (patched out)      | 883, 868, 850, 881, 855, 878 | 873    |
  | `devtools: false` (bridge and popup)         | 856, 884, 867, 884, 891, 876 | 880    |
  | Devtools on, the panel open on the Route tab | 903, 901, 892, 862, 899, 888 | 895    |

  About 20 milliseconds with the panel open, close to the spread of one case (30 milliseconds).

- **`pnpm run typecheck`** is clean. The tests of `rasengan` (256), `@rasenganjs/router` (837) and
  `@rasenganjs/devtools` (109) pass.

## Commit

`feat(rasengan): add the devtools setting and check that production has none`

[Decision 0031]: ../../decisions/0031-devtools-load-on-their-own-in-development.md
