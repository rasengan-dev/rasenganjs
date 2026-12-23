# Architecture

> **Living document.** The system as it is today, and what is planned. It is updated in the same commit as the code
> that makes it wrong. The reasons behind each choice live in the [decisions](decisions/README.md) and the
> [proposals](proposals/README.md).
>
> Last updated: 2026-12-22.

## 1. Overview

Rasengan.js is a family of packages for building web applications with React, published from one pnpm monorepo.
It has two frameworks that share one foundation:

- **The frontend framework** (`rasengan`): a React framework on top of Vite and its own router. It renders pages on
  the server, generates static pages at build time, or serves a single-page application, depending on the
  configuration. Pages come from files (file-based routing) or from code (configuration-based routing).
- **The server framework** (`@rasenganjs/server`): a backend framework made of modules, controllers and providers,
  wired together by dependency injection.

Both are built on the same two layers:

- **Futon** (`@rasenganjs/futon`): a small HTTP layer that speaks only Web standards (`Request`, `Response`,
  streams). It has a middleware pipeline, a router, and helpers to read requests and build responses. It has no
  runtime dependency.
- **The runtime platform** (`@rasenganjs/runtime`): adapters that run a Futon application on a given JavaScript
  runtime: Node.js, Bun, or workerd (the runtime of Cloudflare Workers).

Around them sit the ecosystem packages (data, state, internationalization, queues, WebSockets and more), the
deployment adapters (Vercel, Netlify, Cloudflare, and a standalone production server), and the command
line tools that create new projects.

```
                 ┌───────────────────────────┐   ┌────────────────────────────┐
 Applications    │  Frontend framework       │   │  Server framework          │
                 │  rasengan, @rasenganjs/mdx│   │  @rasenganjs/server        │
                 └─────────────┬─────────────┘   └──────────────┬─────────────┘
                               │                                │
                 ┌─────────────▼────────────────────────────────▼──────────────┐
 HTTP layer      │  @rasenganjs/futon: middleware, router, request, response   │
                 └─────────────────────────────┬───────────────────────────────┘
                                               │
                 ┌─────────────────────────────▼───────────────────────────────┐
 Runtimes        │  @rasenganjs/runtime: Node.js, Bun, workerd adapters        │
                 └─────────────────────────────────────────────────────────────┘

 Beside them: ecosystem packages, deployment adapters, command line tools.
```

The dependencies only point downward. Futon depends on nothing in the monorepo. The runtime platform depends on
Futon. Both frameworks depend on Futon and the runtime platform. Ecosystem packages that integrate with a
framework declare it as a peer dependency, so an application never ends up with two copies of it.

## 2. The layers

### 2.1 The frontend framework

`rasengan` (version 2) is three things at once:

- **A Vite plugin** (`rasengan/plugin`). It loads `rasengan.config.js`, builds the Vite configuration with three
  build environments (client, server rendering, static generation), exposes virtual modules (the configuration,
  the file-based router, the file-based API routes, the build information), and runs the build steps after Vite
  finishes: writing `config.json`, generating static pages, and calling the deployment adapter.
- **A routing library** (`rasengan`, on `@rasenganjs/router`). The router compiles a `RouterComponent` (written by
  hand with `defineRouter()`, or built from files by `flatRoutes()`) into its route tree, where each route has a
  stable route identifier. The router's React bindings render that tree, with layouts, loaders, metadata, error
  boundaries, a not-found page and lazy loading (section 3). `rasengan` re-exports the router's public interface, so
  an application imports everything from `rasengan`.
- **A server** (`rasengan/server`). `createRequestHandler()` turns a request into a rendered page, a loader's data,
  or a redirect.

**Where loaders run** ([Decision 0029]). It depends on how a loader is declared:

| Declaration                                                       | Runs                                           | In the client bundle |
| ----------------------------------------------------------------- | ---------------------------------------------- | -------------------- |
| `export const loader` (file-based routing, with `defineLoader()`) | the server, or the build for static generation | no                   |
| `Page.loader = ...` (deprecated in file-based routing)            | the server and the browser                     | yes                  |
| `Page.loader` in configuration-based routing                      | the server and the browser                     | yes                  |

In the client environment, the Vite plugin of `rasengan` calls `removeServerExports()` from
`@rasenganjs/router/vite` on every page and layout module: it removes `loader` and `generatePaths`, then the imports
and top-level declarations that only they used, so that a server module stays out of the browser (see the limits
in [code-tour.md, section 11](code-tour.md#11-things-to-know-before-changing-the-code)). A module that
both exports `loader` and sets `Page.loader` fails the build. On the server, `readRouteModule()` reads the `loader`
export first, then `Page.loader`, and `pages()` gives loaders the Futon context as `context`. A module that lost
its `loader` export ends with `export const __rasenganServerLoader = true;`, after the source so that no position
moves: on client navigation the browser asks the server for the data of that route (section 3.3). In development, the server is a Futon application behind Node's own HTTP server, so that Vite's
development middleware keeps receiving real Node requests. In production, the handler is mounted by a deployment
adapter or by `@rasenganjs/serve`.

Since version 2, the frontend framework no longer depends on Express. Rendering uses React's Web stream renderer
(`renderToReadableStream`) and always produces a `Response`. The same code can therefore run on Node.js, Bun and
workerd. The target runtime is chosen at build time by `AppConfig.runtime`.

Files under `src/app/_api/` become API routes (RFC-0008): each file exports one handler per HTTP method, written
against Futon's `Context`. They are served by the same server as the pages.

`@rasenganjs/mdx` adds MDX pages: a Vite plugin that compiles `.mdx` and `.md` files, and components to render them
(table of contents, code blocks, headings with anchors).

`@rasenganjs/router` (`packages/frontend/router`, version 0.1.0) is the router of the frontend framework. It
replaced React Router ([RFC-0018](proposals/RFC-0018-Rasengan-Router.md),
[Decision 0025](decisions/0025-rasengan-owns-its-router.md)) and holds all the routing code. It depends on Futon (for
its server entry point) and on React as a peer dependency; `rasengan` depends on it, never the reverse. Its entry
points:

- `.`: the route model (`RouterComponent` and the types of pages, layouts and loaders), route building
  (`defineRouter()`, `flatRoutes()`), the compilation of a router into its route tree (`compileRouter()`,
  `listPaths()`), the page matcher (`createMatcher()`), the running of loaders (`loadRouteData()`), the `redirect()`
  and `notFound()` helpers, and the types of paths, links and loader data through the `Register` interface, which
  the application fills.
- `./server`: `pages()`, the handler of page requests, which `rasengan` installs in development and in production with
  a render function of its own.
- `./client`: `hydrate()`, the reading of the hydration data, the data strategy, and the browser engine without
  React: the history and `createRouter()`, which loads data through the data strategy, revalidates, follows redirects
  with the server's rules, restores the scroll and blocks navigations.
- `./react`: the React bindings over that engine: `RouterProvider`, the components and the hooks with React Router's
  names, `Pending`, and `createReactRoutes()`, which turns the compiled route tree into their routes.
- `./turbo-stream`: turbo-stream, vendored from React Router, with the plugins of the data protocol (route error
  responses, sanitized errors, a time limit on pending promises).
- `./vite`: the removal of server loaders from the client build.

`@rasenganjs/devtools` (`packages/frontend/devtools`, version 0.1.0) shows the developer tools in the browser, in
development only ([RFC-0019](proposals/RFC-0019-Devtools.md),
[Decision 0030](decisions/0030-rasengan-records-devtools-show.md)). It depends on `@rasenganjs/router`, and on React
as a peer dependency; `rasengan` depends on it. It never imports `rasengan`: it reads the bridge, an object on
`globalThis` whose type (`DevtoolsBridge`) it exports. `rasengan` installs the bridge in development and loads the
package (section 3.3). It shows a floating button, a panel and, for a blocking error, a popup over the page. The
`devtools` setting of `rasengan.config.js` (on by default) removes the button and the panel; the popup stays, so that
an application never fails in silence. `rasengan` has no
error overlay of its own any more: `ErrorBoundaryFallback`, around the application, gives the bridge what it catches.

### 2.2 The server framework

`@rasenganjs/server` builds a Futon application out of modules:

- A **module** (`defineModule()`) groups controllers and providers under a path prefix, with its own middleware. It
  can import other modules and export some of its providers to them, or be global.
- A **controller** declares routes on a router. A **provider** is a class with optional `onInit()` and
  `onDestroy()` hooks. Both receive their dependencies through their constructor.
- The **container** resolves dependencies by constructor parameter name, within the scope of the module that owns
  the provider (RFC-0003). Every provider is a singleton, created at start time.
- A **module plugin** claims an extra key of a module definition (`gateways` for `@rasenganjs/ws`, `queues` for
  `@rasenganjs/queue`, `drizzleConnection` for `@rasenganjs/drizzle`), so ecosystem packages extend modules without
  the server framework knowing about them.

`ServerApp.compile()` flattens the modules, registers providers, checks visibility, creates every provider, lets
the plugins register their keys, and returns a Futon application. `bootstrap()` does all of that and then starts
the right runtime adapter. The `rasengan-server` command line tool runs the application in development (`dev`),
bundles it with esbuild (`build`), and runs the bundle (`start`). Configuration lives in `rasengan.server.ts` or
`rasengan.server.js`.

### 2.3 The runtime platform

`@rasenganjs/runtime` defines one interface, `RuntimeAdapter`, with `serve()`, `close()`, `watch()` and an `assets`
store, and implements it for each runtime:

- **Node.js**: `NodeDevAdapter` in development, `NodeProdAdapter` in production. Converts Node requests to Web
  `Request` objects and streams `Response` bodies back with backpressure. Handles WebSocket upgrades.
- **Bun**: `BunDevAdapter` in development, `BunProdAdapter` in production. Uses `Bun.serve`.
- **workerd**: no development adapter (`wrangler dev` plays that role), `WorkerdProdAdapter` in production. Exposes
  a `fetch(request, environment, context)` handler. Has no file system: assets are empty.

Every adapter fills Futon's `ctx.runtime`: the environment variables and, on workerd, the platform bindings
(`ctx.runtime.env`), a handle to keep work running after the response (`ctx.runtime.executionCtx.waitUntil`), the
server information and the assets store (RFC-0013). The package also detects the current runtime and loads
`.env` files (RFC-0010).

### 2.4 The ecosystem packages

- `@rasenganjs/drizzle`: Drizzle ORM connections: a `DataSource` provider on the server framework, or a `drizzle()`
  helper on Futon alone. Builds on: Futon, server framework.
- `@rasenganjs/queue`: Background jobs declared in modules, with retries, delays, repeats and a dead-letter list;
  memory or Redis storage. Builds on: Server framework.
- `@rasenganjs/ws`: WebSocket gateways declared in modules, with rooms, broadcasting, heartbeat and
  acknowledgements; memory or Redis relay. Builds on: Server framework.
- `@rasenganjs/io`: The browser client for those gateways, built on the standard `WebSocket` class. Depends on no
  framework.
- `@rasenganjs/validators`: Request validation middleware, with a Zod adapter. Builds on: Futon.
- `@rasenganjs/openapi`: OpenAPI documents and documentation pages from Futon routes. Builds on: Futon, server
  framework, validators.
- `@rasenganjs/i18n`: Translations, plurals and locale routing for frontend applications. Builds on: Frontend
  framework.
- `@rasenganjs/sitemap`: `sitemap.xml` generated after a frontend build. Builds on: Frontend framework.
- `@rasenganjs/image`: An image component with lazy loading and placeholders. Depends on no framework.
- `@rasenganjs/theme`: Light, dark and system themes. Depends on no framework.
- `@rasenganjs/kurama`: A small state management library. Depends on no framework.
- `@rasenganjs/kage-demo`: Guided product tours. Depends on no framework.

### 2.5 The deployment adapters

A frontend application passes an adapter to the `rasengan()` Vite plugin. After the build, the plugin calls the
adapter's `prepare()` to turn the build output into what the platform expects.

- `@rasenganjs/vercel` (Vercel): A `.vercel/output/` folder (Build Output API version 3), with a serverless function
  when pages are rendered on the server.
- `@rasenganjs/netlify` (Netlify): A Netlify functions folder and its configuration.
- `@rasenganjs/cloudflare` (Cloudflare Workers): One bundled Worker with every build file loaded ahead of time,
  static assets, and a `wrangler.toml` (RFC-0009).
- `@rasenganjs/serve` (Any machine running Node.js or Bun): Not an adapter: a production server (`rasengan-serve`)
  that serves a build folder.

Vercel and Netlify are detected from their environment variables at build time. Cloudflare has no such
variable, so its adapter always runs.

### 2.6 The command line tools

- `create-rasengan` creates a new project by cloning a template from the `rasenganjs-starter` repository, with a
  sparse checkout. Templates cover frontend, server, Futon and monorepo projects.
- `@rasenganjs/shuriken` (`shuriken`) clones example projects and generates files.
- The `rasengan` and `rasengan-server` commands come with their frameworks.

## 3. The main flows

### 3.1 A page rendered on the server

```
Request
  → runtime adapter (development: Node HTTP server, with Vite middleware first)
  → Futon application
      → redirect from the configuration? → answer the redirect (a middleware before pages)
      → otherwise pages(), from @rasenganjs/router:
          → data request ("<path>.data", or "<path>/_.data" for a path that ends in "/")? → see below
          → match the path with the router's matcher (no match: a plain 404)
          → run the loaders of the branch in parallel
          → a redirect from a loader (thrown redirect() or "redirect" key)? → answer it
          → an error? → kept for the nearest error boundary, with its status (notFound(): 404,
            any other error: 500, sanitized in production)
          → merge the headers of the routes, from the root to the leaf
          → development only: add the duration of each loader to "Server-Timing"
          → render: renderPage() gives the result to createStaticRouter() and RouterProvider, of
            @rasenganjs/router/react,
            TemplateLayout builds the document, renderToReadableStream streams it, with the
            hydration data of pages() in inline scripts after the root element
            (rendering throws: a second render at the error boundary, then a plain 500)
  → Response, with "X-Rasengan-Data: yes"
```

The development server and `createRequestHandler()` (production, through `@rasenganjs/serve` and the deployment
adapters) install the same two steps: one implementation of page and data requests ([RFC-0018], tickets 06 and 07).

**Data requests** ([Decision 0027]). `pages()` answers them with the same matching and loaders, without rendering:

- The `_routes` query parameter lists the route identifiers whose loaders run, separated by commas; without it,
  every loader of the branch runs. Loaders see the URL of the page, without `.data` and without `_routes`.
- The body is a turbo-stream (`Content-Type: text/x-script`) that maps each route that ran to `{ data }` or
  `{ error }`, the error where it was thrown. A promise in the data is written on its own line when it settles.
  The status is the first error's, 404 for the not-found route, 200 otherwise.
- A redirect answers **202**, never a 3xx (`fetch` would follow it), with `{ redirect, status, replace, reload }` in
  the body and no `Location` header. `reload` is true for another origin.
- Errors are sanitized in production, including those of promises that reject after the response started.
- Anyone can send a data request: a loader checks authentication itself, like an API route.

**Loader durations** ([Decision 0033]). With its `timing` option, which the development server turns on and
production leaves off, `pages()` measures each loader, without the time to load its module, and adds one entry per
loader to the `Server-Timing` header of documents and data responses, redirects included:
`loader;desc="<route identifier, percent-encoded>";dur=<milliseconds>`. The entries follow a `Server-Timing` the
routes set. The not-found route, routes without a loader and routes that `_routes` leaves out have none, and a
promise that streams after the response started is not measured. The devtools read them (RFC-0019, ticket 11), and
so does the network tab of the browser.

The browser sends them on client navigation (section 3.3).

[Decision 0027]: decisions/0027-page-data-travels-in-turbo-stream.md
[Decision 0029]: decisions/0029-route-modules-keep-rasengan-conventions.md
[Decision 0033]: decisions/0033-the-router-reports-what-it-does.md
[RFC-0018]: proposals/RFC-0018-Rasengan-Router.md

### 3.2 A static site generated at build time

When `prerender` is set, the build adds a static generation environment. After it, `preRenderApp()` loads that
build and renders each page through the router, as the server would ([RFC-0018], ticket 10):

```
preRenderApp()
  → copy dist/client into static/
  → listPaths(compileRouter(router)): every concrete path; a dynamic page gives its values with
    generatePaths(), several params at once; an optional segment without a value is left out
  → keep the paths that can be files (a path that still holds a dynamic segment is reported and
    skipped), then those of prerender.routes when it is given
  → for each path: pages().prerender(path), the loaders run once and give
      → the document: static/<path>/index.html (a redirecting loader writes no HTML)
      → the data response: static/<path>.data and static/<path>/_.data (static/_.data for "/")
  → the root not-found route: static/404.html
```

`pages()` renders the page with the same render function as in production, and marks its hydration data as static
(`window.__rasenganHydration.static`). The browser reads the mark with `isStaticBuild()` and gives the data strategy
`static: true`, as it does for a single-page application (section 3.3). A static file server answers instead of
the router: a `.data` file served without `X-Rasengan-Data` is read as the data of the page (a redirect body
included, served with 200), and a missing one, or the HTML of a fallback page, becomes a route error response.
Writing the files stays in `rasengan`; incremental regeneration is not supported.

### 3.3 A page hydrated in the browser

The server writes the hydration data (the data and the errors of the loaders) as a turbo-stream, in inline scripts
placed after the root element, outside what React hydrates: the first script creates a stream on
`window.__rasenganHydration`, each following script adds one chunk as React's streaming render reaches it, the last
one closes the stream. So a promise returned by a loader settles in the browser when it settles on the server.
`createHydrationScripts()` in `@rasenganjs/router/server` builds these scripts; their text escapes `<`, `>`, `&`,
U+2028 and U+2029, and every script takes the nonce when one is given.

`renderApp()` resolves the router and gives it to `hydrate()` from `@rasenganjs/router/client`, which makes the routes
of the bindings from the compiled route tree (`createReactRoutes()`), loads the modules of the matched routes ahead of
time, decodes the hydration data with `readHydrationData()` (resolved as soon as the first chunk arrives), and creates
the browser router with it; pages generated at build time carry the same hydration data. `RouterProvider` renders
that router. With server rendering React hydrates the existing markup, from the position in React's tree that the
server wrote on the root element (`data-rg-position`), so that `useId()` gives the same identifiers on both sides; as
a single-page application it renders from scratch. `MetadataProvider` updates the document head on each navigation.
The server (`branchMetadata()`) and `MetadataProvider` build the head with the same function, `resolveMetadata()`:
every route of the branch, and for each tag the value of the route closest to the page.
In development, `RouterProvider` gives the errors of routes to the bridge of the devtools (`onError`): an error with
`errorInfo`, thrown while rendering, is a `render` error, any other one a `loader` error, a thrown `Response` included.
`notFound()`, recognized with `isRouteErrorResponse()` and status 404 before `toError()`, is recorded as an event, not
as an error. The default error boundary of the router shows a short message in development, the not-found page for a
404, the same on the server and in the browser; in production it shows "Application Error".

**The devtools in development** ([Decision 0031](decisions/0031-devtools-load-on-their-own-in-development.md)). The
first script of the document is `/@id/virtual:rasengan/devtools`, then come the client of Vite, the React Refresh
preamble and `/src/index`; the error page of the server and the shell of a single-page application have the same order.
The virtual module, given by `devtoolsPlugin()` to the development server only, imports the client of Vite, so that both
run in one step: between two module scripts the browser may already handle the error Vite sends when a module cannot be
transformed. It installs the **bridge** on `globalThis` under `Symbol.for('rasengan.devtools')`, with its listeners:
`error` in the capture phase (a script that fails to load is a `startup` error), `unhandledrejection`, and `vite:error`
through its own `import.meta.hot` (a `build` error). An uncaught error or a rejected promise is a `startup` error while
`bridge.app` is not set, a `runtime` error afterwards. Each error has its source, and `isBlocking()` says whether it
leaves the person without the page (RFC-0019, section 7): every source but `runtime` and `hydration`. The bridge keeps
an error log, where the same source, message and first stack frame make one entry that counts its occurrences, and the
last 200 events. Once the document is parsed, the module imports `@rasenganjs/devtools`, found from the folder of
`rasengan` and optimized by Vite from the start, and mounts it with `{ panel }`, from the `devtools` setting that
`devtoolsPlugin()` reads in `rasengan.config.js`. `renderApp()` then records hydration errors (`onRecoverableError`), the
error of a page the server could not render (a `server` error, set by a classic script of the error page, its JSON
escaped as the hydration data is), and, after `hydrate()`, the router and its compiled routes (`bridge.app`). The
bridge is also the `observe` function of `hydrate()` ([Decision 0033]): the engine reports each navigation (from, to,
`link`, `history` or `revalidate`, then `committed`, `interrupted` or `redirected`) and the loader of each route of
it (server or browser, the duration of a loader of the browser, `data`, `error`, `redirect` or `kept`) into the event
log. The first load reports only the loaders it runs. For the Timeline tab (RFC-0019, ticket 13) the engine also
reports when the lazy module of each route of a navigation loaded (`modules`, on the navigation event) and each prefetch that has
data to ask for (`prefetch`); the data strategy reports the data request it read, decoded, with its status and its
headers (`data-request`), so that the devtools never send it again; and `RouterProvider`, given the same `observe`
function, reports when a `Pending` showed (`pending`) and how long React took to commit a new page (`render`). A type
of event is added without a new version of the bridge: the devtools ignore a type they do not know. Every call
from the application to the bridge goes through `withBridge()`: without a bridge it does nothing, and a failure of the
bridge stays in the console.

**The popup** ([Decision 0032]). The devtools render in a Shadow DOM of their own, at the end of `<body>`, with a
second React root, outside the tree of the application: the application renders one child in `#root`, on the server
and in the browser. A new blocking error opens a modal `<dialog>` on that error. Closing it keeps the errors, and the
blocking errors that were on screen no longer open it, however many times they happen again. It closes by itself when
the last error it shows leaves. Until the panel exists, a click on the floating button opens it again, on every error
when none is blocking. For each error it shows its kind, its route, its message, the code around the first frame of
the application and the stack, the frames of the framework folded. A stack of the browser gives places in the modules
Vite transformed: the devtools follow the source map inlined in the module back to the source, then read the source
with `?raw`. A `Response` a loader threw has the router's stack: the popup shows the response the router keeps in
`state.errors` instead, with the file of the route. "Open file" calls `/__open-in-editor` of the Vite development
server, "Try again" revalidates the route of a loader error and the routes below it.

**When an error leaves** (RFC-0019, section 8). A `build` error leaves on `vite:afterUpdate`. Once `bridge.app` is
set, the bridge follows the state of the router: when a navigation or a revalidation ends, a `loader` error leaves
once the route of its error boundary has no error, and a `loader` or `render` error leaves once that route is no
longer matched. `RouterProvider` calls `onRouteRendered(routeId)` each time the error boundary of a route commits
without an error, Fast Refresh included, which mounts again a boundary that had caught one: the `render` errors of
that route leave. A page that failed to start (a `build` or `startup` error, no `bridge.app`) is reloaded by the
bridge on `vite:beforeUpdate`, since Vite reloads it only when its own overlay is on screen. `startup`, `server`,
`runtime` and `hydration` errors leave when the document reloads.

**`rasengan:server-update`.** Vite does not tell the browser when a file that only the server imports changes. The
`hotUpdate` hook of `serverUpdatePlugin()`, for the `ssr` environment, first drops from the module runner of the
requests the modules of that file and every module that imports them (`invalidateFile()` in
`server/dev/module-runner.ts`), then sends `rasengan:server-update` with the file to the browser. Vite drops them
too, but through the channel of the runner, at a time nothing can wait for: done in the hook, it is done before the
event leaves. With a `loader` error in the log, the bridge then revalidates the route of its error boundary and the
routes below it (`retryLoaders()`); without one, nothing is loaded. In the `client` environment, the same plugin
leaves out of a hot update the `?raw` modules nothing imports, which the popup of the devtools creates when it reads
the source of a stack frame, and the files only they watch: for a file of the server, Vite would reload the page.

**Client navigation** ([Decision 0027]). The browser engine runs navigations; `hydrate()` gives it
`createDataStrategy()` as its `dataStrategy`, which decides how the loaders of the routes to load run:

- When the lazy module of a page or layout loads, `createReactRoutes()` marks its loader with `markServerLoader()` if the
  module carries the server loader marker (`readRouteModule()` gives it as `serverLoader`). The strategy waits until
  every route to load has its module, then sends **one** `GET <path>.data` for the marked routes, with
  `_routes=<identifiers>` unless every route of the branch loads from the server, and decodes the turbo-stream.
- Each marked route receives its `{ data }`, or throws its `{ error }`: the nearest error boundary renders a
  `RouteErrorResponse` with its status.
- A 202 becomes a redirect `Response` that the engine follows, with its headers for a document reload (another
  origin) and for a replacement of the history entry.
- A response without `X-Rasengan-Data` (an error page of a proxy or a content delivery network) becomes a route
  error response with its status, and its text as data.
- On a static site (a generated page, or a single-page application), the request asks for the whole `.data` file,
  without `_routes`, and accepts it without `X-Rasengan-Data` (section 3.2).
- The other routes run their loader in the browser: a client loader, an isomorphic `Page.loader`, every route of
  configuration-based routing, the not-found route. A navigation where no route loads from the server sends no
  request.
- A route with a client loader (`clientLoader`, [Decision 0035](decisions/0035-client-loaders-run-in-the-browser.md))
  is never marked, even when its module has a server loader: `loadRoute()` makes the client loader its loader in the
  browser. The data strategy passes it `serverLoader()`, which sends a data request of its own for that route
  (`_routes=<id>`), only when the client loader calls it, since the shared request was decided before. On a static
  site, `serverLoader()` reads the page's `.data` file through the request of the navigation, fetched once. A
  redirect or an error of the answer is thrown from `serverLoader()`. The client loader's result becomes the route's
  data as a loader's does (`loadRouteData()`), its `meta` merged with the component's metadata.

`RouteErrorResponse` is recognized across copies of the router (a mark shared through `Symbol.for`): the
development server loads route modules through Vite and `pages()` through Node, so a `notFound()` thrown by a page
comes from another copy of the class than the one `pages()` checks.

### 3.4 A request handled by a server application

```
Request → runtime adapter → Futon application
  → global middleware → module middleware → controller middleware
  → controller handler (with its injected providers)
  → Response
```

The routes, middleware and providers are fixed by `compile()` before the first request.

## 4. The build pipeline

```
rasengan build
  → Vite reads the configuration built by createDefaultViteConfig()
  → client environment: the browser bundle and the Vite manifest
  → server environment: the server rendering bundle (skipped when prerendering)
  → static generation environment: only when prerendering
  → rasengan() plugin, after the bundles:
      writes config.json, generates static pages or the single-page shell,
      detects the deployment platform, calls adapter.prepare()
```

```
rasengan-server build
  → esbuild bundles the entry (one file, or a folder of files)
  → identifiers are never renamed, because dependency injection reads constructor parameter names
  → writes an entry file for the chosen preset: Node.js, Bun, or a workerd "export default { fetch }" module
```

## 5. Where data lives

- **Frontend configuration**: `rasengan.config.js`, read at build time. Only the server settings and redirects reach
  the running application, through the `virtual:rasengan-config` module.
- **Server framework configuration**: `rasengan.server.ts` or `rasengan.server.js`, read by the command line tool.
- **Build options of a frontend build**: `dist/client/assets/config.json`: rendering mode, prerendering, runtime,
  redirects, API settings.
- **Frontend build output**: `dist/client/` (browser bundle and Vite manifest), `dist/server/` (server rendering
  bundle), `dist/prerender/` and `static/` (static generation).
- **Environment variables**: `.env` files loaded by the runtime adapters. Only variables starting with `RASENGAN_`
  reach browser code.
- **Platform bindings on workerd**: `ctx.runtime.env`, given per request.
- **Server framework state**: Provider instances, one per class, for the life of the process.

## 6. What is planned

The [roadmap](roadmap.md) is the source of truth. In short:

- Database connections that live for one request on workerd, needed for PostgreSQL through Hyperdrive.
- Shipping the queue package (RFC-0004, fourth phase) and publishing the Drizzle package's Futon and D1 work
  (RFC-0014).
- Turning the lazy request object of the Node adapter on by default (RFC-0005).
- Request-scoped and transient providers in the server framework, deferred by RFC-0003.
  [Decision 0032]: decisions/0032-only-blocking-errors-open-the-popup.md
