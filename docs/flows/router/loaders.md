# Loaders

How a page or a layout gets its data: what the application declares, what the build removes, what the server runs
on the first load, what the browser runs on hydration and on each client navigation, and what goes over the network.

Last checked against the code: 2026-12-23, after tickets 01 to 04 of RFC-0020.

Reasons: [RFC-0018] (sections 2, 5 to 8), [RFC-0020], [Decision 0027], [Decision 0029], [Decision 0035].

[RFC-0018]: ../../proposals/RFC-0018-Rasengan-Router.md
[RFC-0020]: ../../proposals/RFC-0020-Loaders-One-Model.md
[Decision 0027]: ../../decisions/0027-page-data-travels-in-turbo-stream.md
[Decision 0029]: ../../decisions/0029-route-modules-keep-rasengan-conventions.md
[Decision 0035]: ../../decisions/0035-client-loaders-run-in-the-browser.md

## 1. What the application declares

A page or layout module of file-based routing may export:

- **`loader`**, a server loader, usually written with `defineLoader()`. It runs on the server, or at build time, and
  receives `{ params, request, context }` (`context`: the Futon context, absent at build time).
- **`clientLoader`**, a client loader, written with `defineClientLoader()`. It runs in the browser and receives
  `{ params, request, serverLoader }`. It may carry `hydrate = true`.
- **`generatePaths`**, for static generation.

The component may also carry **`Page.loader`**, the deprecated isomorphic loader: it runs on the server on the first
load and in the browser afterwards. In configuration-based routing it is the only loader today.

Every loader returns `{ props, meta }`, may `throw redirect()` or `throw notFound()`, and any other error it throws
renders the nearest `ErrorBoundary`. `PageProps<typeof loader>` and `PageProps<typeof clientLoader>` type the props.
Types: `router/src/model/loader.ts`.

## 2. Build: server code leaves the client bundle

In the client environment only, `removeServerExports()` (`router/src/vite/remove-server-exports.ts`, installed by
`removeServerExportsPlugin()` in `rasengan/src/core/plugins/index.ts`) transforms each page and layout module of
`src/app/_routes/`:

1. It removes the `loader` and `generatePaths` exports, then the imports and the top-level declarations that only
   they used. Removed code becomes spaces, so positions do not move and no source map is needed.
2. A module that lost its `loader` gets one line at its end: `export const __rasenganServerLoader = true;`. This
   marker is how the browser knows that the route loads from the server.
3. A module that exports `loader` and sets `<Component>.loader` fails the build.

`clientLoader` is kept. The server environments keep the module as it is.

## 3. Reading a route module

Both sides read a module with `readRouteModule()` (`router/src/loading/route-module.ts`). It gives:

- `loader`: the `loader` export, otherwise `<Component>.loader` (with a deprecation warning in development).
- `serverLoader`: `true` when the module exports `loader`, or carries the marker of section 2.
- `clientLoader`: the `clientLoader` export, otherwise `<Component>.clientLoader`.

**In the browser**, `loadRoute()` (`router/src/react/rasengan/routes.tsx`) turns these parts into the loader of the
route, the function the engine calls:

| The module has     | Loader of the route in the browser                           |
| ------------------ | ------------------------------------------------------------ |
| `clientLoader`     | `clientLoaderOf()`: runs the client loader                   |
| `loader` only      | `loaderOf()`, marked with `markServerLoader()`: never called |
| `Page.loader` only | `loaderOf()`: runs `Page.loader` in the browser              |
| none               | `loaderOf()`: gives `{ props: {}, meta }` from the metadata  |

A client loader wins over a server loader: the route is not marked, even when the module exports `loader`. Its
`hydrate` is copied to the loader of the route. Each loader goes through `loadRouteData()`
(`router/src/loading/route-data.ts`), which merges the `meta` it returns with the `metadata` of the component.

**On the server**, `loadRoute()` of `router/src/server/pages.ts` keeps `loader` (the server loader or
`Page.loader`), and sets `clientOnly` when the module has a client loader and no loader.

## 4. First load: the server renders the page

`pages()` (`router/src/server/pages.ts`) is the Futon handler of every page request, in development, in production
and at build time.

1. **Match** the path. No match renders the not-found route, with status 404.
2. **Run the branch** (`runBranch()`): every route from the root to the leaf, in parallel. For each one,
   `loadRoute()`, then `runLoader()`:
   - a route with a loader runs it through `loadRouteData()`;
   - a `clientOnly` route runs nothing (outcome `skipped`): it gets no data;
   - a route without a loader gets `{ props: {}, meta }`.
3. **Redirects and errors.** A thrown `redirect()`, or a result with a `redirect` key, answers the redirect. A thrown
   `notFound()` or error goes to the nearest `ErrorBoundary`, with its status. In production, errors are replaced by
   "Unexpected Server Error".
4. **Headers**: the `headers` of each route, from the root to the leaf.
5. **Render.** `rasengan` renders the document through the static router (`createStaticRouter()`,
   `router/src/react/static-router.ts`). It starts with `initialized: false` when a route has a loader but no data
   (a `clientOnly` route): the branch then stops at the nearest `Pending` above that route, as in the browser
   before its first load ends.
6. **Hydration data.** The data and errors of each route are written with turbo-stream in inline scripts after the
   root element (`createHydrationScripts()`). A promise in the props is written when it settles. A `clientOnly`
   route is absent from them.

With `timing` on, each loader's duration goes into the `Server-Timing` header (`loaderTiming()`).

## 5. Hydration in the browser

`hydrate()` (`router/src/client/hydrate.ts`) builds the routes (`createReactRoutes()`), reads the hydration data
(`readHydrationData()`), loads the modules of the matched routes, and creates the engine (`createRouter()` in
`router/src/client/router.ts`) with the data strategy (`createDataStrategy()`).

The engine then decides, route by route, whether a loader must run now (`getHydrationLoads()`):

| The route                                       | Runs on hydration                         |
| ----------------------------------------------- | ----------------------------------------- |
| has data from the server                        | no                                        |
| has data, and its client loader has `hydrate`   | yes, while the page shows the server data |
| has an error from the server                    | no, even with `hydrate`                   |
| is below the route that holds an error          | no                                        |
| has a loader and no data (a `clientOnly` route) | yes, while its `Pending` shows            |

The engine is `initialized` only when no route must run. A route renders its `Pending` only while it has neither data
nor error (`isWaitingForData()` in `router/src/react/router-provider.tsx`): a route with server data keeps showing
it during its `hydrate` run, and the markup matches what the server rendered.

During this first load, `serverLoader()` returns the hydration data of the route, with no request:
`getMatchesToLoad()` gives that data to `createEngineMatch()`, whose `handler` passes a `serverLoader()` over the one
of the data strategy.

## 6. Client navigation

1. **Which routes load** (`getMatchesToLoad()`): a route that is new in this place, or has no data yet, always
   loads. A reused route reloads by default when its params changed, when the same URL is visited again, when the
   search changed, or when `revalidate()` asked; its `shouldRevalidate` has the last word. A page that has no
   `shouldRevalidate` of its own keeps its data when only the search or the hash changes (`shouldRevalidatePage()`
   in `routes.tsx`).
2. **The data strategy** (`router/src/client/data-strategy.ts`) waits until every route to load has its module, then:
   - the routes whose loader is marked share **one** request, `GET <path>.data?_routes=<identifiers>` (without
     `_routes` when every route of the branch loads from the server);
   - every other route runs its loader in the browser, with `serverLoader()` among its arguments;
   - a client loader that calls `serverLoader()` sends a request of its own, `GET <path>.data?_routes=<its id>`. It
     is not part of the shared request, decided before client loaders run. A client loader that does not call it
     sends nothing.
   - calling `serverLoader()` in a module without a server loader throws an error that names the file.
3. **On the server**, `pages()` sees the `.data` suffix (`parseDataRequest()`): it removes `.data` and `_routes`,
   runs only the listed routes, and answers a turbo-stream that maps each route identifier to `{ data }` or
   `{ error }`. A redirect answers **202** with the target in the body. Every answer carries `X-Rasengan-Data: yes`;
   an answer without it (a proxy, a content delivery network) becomes a route error with its status.
4. **The engine commits**: the new data, the errors at their boundaries, the history entry, the scroll position. A
   route whose loading lasts longer than its `pendingDelay` shows its `Pending` meanwhile.

Prefetch on hover asks the server only for marked routes: nothing is prefetched for a route with a client loader.

## 7. Revalidation

Nothing reloads after a mutation unless the application asks: `useRevalidator().revalidate()` reloads the current
branch, `revalidate({ routes })` the given routes. A route that reloads runs its client loader if it has one, and
goes through the data strategy otherwise, as in section 6.

## 8. Rendering modes

- **Server rendering** (`ssr: true`): sections 4 to 6 as written.
- **Static generation** (`prerender`): at build time, `pages().prerender()` runs section 4 for each path and writes
  the HTML file and a `.data` file holding the data of every route of the page. The page tells the browser that the
  site is static (`isStaticBuild()`), and the data strategy then fetches the whole `.data` file, without `_routes`,
  and accepts it without `X-Rasengan-Data`. `serverLoader()` reads the same file, fetched once per navigation. A
  path that was not generated has no file and answers 404.
- **Single-page application** (`ssr: false`, `prerender` off): the shell has no hydration data, so every route with
  a loader runs it in the browser on the first load, behind its `Pending`. A client loader and `Page.loader` work.
  An `export const loader` does not: its route is marked, the browser asks for a `.data` file that does not exist,
  and the route shows an error. Ticket 05 of RFC-0020 makes it a build error, ticket 06 checks the first load.

## 9. Observing loaders

The engine reports to an observer (`observe` of `hydrate()`, used by the devtools): each loader with `runsOn`
(`browser` for a client loader or `Page.loader`, `server` for a marked route), its outcome and its duration, and
each data request with its URL, status and decoded value. On the server, `Server-Timing` gives the durations
(section 4).

## 10. Not implemented yet

- Server loaders refused in a single-page application: ticket 05 of RFC-0020.
- Configuration-based routing: a `Page.loader` from a `.server.ts` module as a server loader, and
  `Page.clientLoader`: tickets 07 and 08. Today, `pages()` sets `clientOnly` for file-based modules only.
- Types of params from a page pattern in `defineLoader()` and `defineClientLoader()`: tickets 09 and 10.

## Where in the code

| File                                       | Role                                                    |
| ------------------------------------------ | ------------------------------------------------------- |
| `router/src/model/loader.ts`               | `defineLoader()`, `defineClientLoader()`, the types     |
| `router/src/vite/remove-server-exports.ts` | Removes `loader` from the client build, adds the marker |
| `router/src/loading/route-module.ts`       | `readRouteModule()`                                     |
| `router/src/loading/route-data.ts`         | `loadRouteData()`, metadata merge                       |
| `router/src/react/rasengan/routes.tsx`     | The loader of each route in the browser                 |
| `router/src/server/pages.ts`               | First load, data requests, static generation            |
| `router/src/react/static-router.ts`        | The server render, `Pending` for a route without data   |
| `router/src/client/hydrate.ts`             | Starts the browser engine                               |
| `router/src/client/router.ts`              | Which routes load, hydration, `serverLoader()` there    |
| `router/src/client/data-strategy.ts`       | The shared data request, `serverLoader()`               |

Paths are under `packages/frontend/`.
