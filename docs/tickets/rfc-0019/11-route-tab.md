# 11: The Route tab

|            |                                   |
| ---------- | --------------------------------- |
| Depends on | 08, 09, 10                        |
| Where      | `packages/frontend/devtools/src/` |
| RFC-0019   | Section 5                         |

## Context

The answer to the first questions of the proposal: what matched, what each loader returned, how long it took and where
it ran.

## Read before starting

- Section 5 and the risk on prefetched responses.
- `compileRouter()` and `createMatcher()` in `@rasenganjs/router`.

## To do

- The route tree from `bridge.app.routes`, with the matched branch marked. A static route can be opened from there.
- A field that takes a URL and shows the route that would answer it, with its params, base path included.
- The matched branch from the root to the leaf: params, `server` or `browser`, duration, or `kept`. Server durations
  come from `Server-Timing`, for the document and for the data request of the navigation.
- A response read from the cache of a prefetch says so instead of showing a duration.
- The details of a route: its data, "Open file" when it has a source file, and "Revalidate".
- The data viewer: text only, one level at a time, with `Date`, `Map`, `Set`, `BigInt`, promises (pending, resolved,
  rejected) and cycles.

## Out of scope

- Outlines on the page: ticket 15.

## Finished when

- The durations and places are right in `rasengan-router-demo` for a first load, a navigation that keeps a layout, a
  revalidation and a prefetched link.
- It works in the three rendering modes, and with configuration-based routing.
- A loader that returns 10,000 rows, a cycle or HTML text does not slow the panel down or change it.

## Documentation to update

- `packages/frontend/devtools/README.md`.

## Differences from the plan

Recorded when the ticket was done, for follow-up.

- **The design is the board "A. Dock"**: the tree at the left with the field "Test a URL" above it and an arrow on the
  static pages, the branch in the middle with its place and its duration, the route selected at the right. The tab
  comes first in the header, before Errors, as in the design; the panel opens on it when there is no error.
- **Two "Revalidate"**: the one of the branch, as in the design, loads the data of the page; the one of the route
  selected, an icon button, calls `router.revalidate({ routes: [id] })`, as section 5 of RFC-0019 says.
- **A route that kept its data shows `cached` and `0 ms`**, where the design wrote `kept`, as asked on 2026-12-22. The
  details of the route give no duration: nothing ran. In a revalidation, it says
  "Not reloaded by this revalidation".
- **The server durations of a navigation** come from the data request whose path is the `dataRequestUrl()` of the
  navigation and that started during it. A `PerformanceObserver` keeps the data requests from the start of the devtools:
  the resource buffer of the browser (250 entries) is full of the modules of Vite before the first navigation.
- **A response read from a prefetch** is recognized by its resource entry: read from the cache (no byte transferred),
  or absent while a prefetch (`link`) of the same path came before. It then shows `prefetch` and no duration.
  In `rasengan-router-demo`, Chrome does not reuse the prefetch of a link for the data request of the navigation:
  the request goes to the network again, and the panel rightly gives its time. The prefetch has no `crossorigin`
  attribute, so its mode is not the one of `fetch()`, and the response has no `Cache-Control`. This is a question for
  the router, left for a ticket of its own.
- **Data the server sent without timing it** says "Data from the server for this page": `rasengan` gives every route
  data (`{ props, meta }`), even without a loader, and the server only times the loaders it runs.
- **The parameters of a route** are those of its own path: every match of a branch shares one parameters object.
- **A promise shows the state React wrote on it** (`status`, `value`, `reason`, set by `use()`), and is read again every
  half second while pending. Calling `then()` would mark a rejected promise as handled, and hide the rejection from the
  application.
- **The static mode** is only tested in unit tests: `isStaticBuild()` is true in a prerendered build, where the
  devtools do not exist. In development, an application with `prerender` runs its loaders on the server, and the tab
  says so.
- **"Open file"** sends the file of the route without its first slash: `/__open-in-editor` resolves it from the root of
  the project, and ignores a path that does not exist.
- **Fixed on the way**: the header of the panel did not show the version of `rasengan` when the panel opened again on
  load before the application started (ticket 10). The panel now follows the bridge.
- **The arrow keys move between the tabs**, now that there are two.

Checks:

- Tests: `route-state.test.ts` (the first page with the durations of the document, the parameters of each route, a
  route without loader, a static site, a single-page application, a navigation with its data request, a prefetch used
  or not, the requests of other pages, a revalidation, a loader that threw or redirected, the loaders of the first page
  kept out of the first navigation, a redirect, the words, `Server-Timing`), `data-viewer.test.tsx` (one level at a
  time, 10,000 rows a hundred at a time, a cycle, HTML as text, a long text, a getter not called, `Date`, `Map`, `Set`,
  `BigInt`, promises without `then()`), `route-tab.test.tsx` (the application not started, then started, the branch,
  the tree and "Go to", the details, "Open file", both "Revalidate", the navigations reported, the field "Test a URL",
  the arrow keys of the tabs). 108 tests of the devtools pass.
- In `rasengan-router-demo` (server rendering, file-based routing): on `/squad/Kaede`, the durations of the first page
  are those the page prints (`layout` 120 ms, `squad/layout` 752 ms, `squad/[name]` 2.1 s). A navigation to
  `/squad/Mizu` keeps both layouts (`cached`, 0 ms) and gives `squad/[name]` 2.1 s on the server. A link prefetched on hover
  then followed gives the time of its own request. A revalidation of `squad/[name]` alone says "Revalidation" and
  "Not reloaded by this revalidation" for the layouts.
- With the loader of `/cargo` returning 10,000 rows, a cycle and HTML text (changed for the check, then put back):
  opening the data takes 26 milliseconds, the rows 35, with 100 rows rendered; the cycle stops, the HTML stays text,
  the streamed promise shows "resolved".
- In `rasengan-io-demo` (single-page application): the loaders ran in the browser, with their durations, "First page,
  rendered in the browser".
- In `rasengan-v1-test` (configuration-based routing, server rendering): the tree with its `layout#2`, no "Open file",
  "Go to" on the static pages and not on `/group/contact?`, a navigation to `/about/h` that keeps both layouts.
- `/__open-in-editor` finds the file of a route (the development server logs that no editor is open in this
  environment, and stays silent for a path that does not exist).

## Commit

`feat(devtools): add the route tab`
