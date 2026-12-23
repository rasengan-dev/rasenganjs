# Code tour

> **Living document.** **How** the code is organized and who calls whom. The **why** lives in the
> [design steps](design/README.md), the [decisions](decisions/README.md) and the [proposals](proposals/README.md).
> The system as a whole is described in [architecture.md](architecture.md).
>
> Last updated: 2026-12-22.

## 1. The repository at a glance

Legend: ✅ published as stable · 🚧 published as a beta or below version 1 · ⬜ planned.

```
rasenganjs/
├── packages/                       grouped by product: what changes together lives together
│   ├── core/                       the shared base of both frameworks
│   │   ├── ✅ futon                 the HTTP layer (@rasenganjs/futon): middleware, router, request, response
│   │   └── ✅ runtime               runtime adapters (@rasenganjs/runtime): Node.js, Bun, workerd
│   ├── frontend/                   the frontend framework and what extends it
│   │   ├── ✅ rasengan              the frontend framework: Vite plugin, server rendering, command line
│   │   ├── 🚧 router                the router of the frontend framework (@rasenganjs/router)
│   │   ├── 🚧 devtools              developer tools in the browser (@rasenganjs/devtools), no interface yet
│   │   ├── ✅ mdx                   MDX pages and their components (@rasenganjs/mdx)
│   │   ├── 🚧 sitemap               sitemap generation after a frontend build
│   │   ├── ✅ i18n                  internationalization
│   │   ├── ✅ image                 image component
│   │   ├── ✅ theme                 light, dark and system themes
│   │   ├── ✅ kurama                state management
│   │   ├── ✅ kage-demo             guided product tours
│   │   └── adapters/               deployment adapters for a frontend build
│   │       ├── ✅ serve             production server for a frontend build (rasengan-serve)
│   │       ├── ✅ vercel            Vercel adapter
│   │       ├── ✅ netlify           Netlify adapter
│   │       └── 🚧 cloudflare        Cloudflare Workers adapter
│   ├── server/                     the server framework and what extends it
│   │   ├── ✅ rasengan-server       the server framework (@rasenganjs/server): modules, controllers, providers
│   │   ├── 🚧 validators            request validation
│   │   ├── 🚧 drizzle               database connections through Drizzle ORM
│   │   ├── 🚧 queue                 background jobs
│   │   ├── 🚧 ws                    WebSocket gateways
│   │   ├── 🚧 io                    browser client for the gateways
│   │   └── 🚧 openapi               OpenAPI documents and documentation pages
│   └── cli/                        tools for both products
│       ├── ✅ create-rasengan       project creation (npx create-rasengan)
│       └── ✅ shuriken              template cloning and file generation
├── apps/
│   ├── docs-v2                     the public documentation site, rasengan.dev (a Rasengan.js application)
│   ├── docs                        the previous documentation site, on version 1 of the framework
│   ├── playground/                 one application per feature, used to try changes by hand
│   └── examples/                   shadcn examples, in JavaScript and TypeScript
├── docs/                           this engineering documentation
├── scripts/                        build, pack, release and publish scripts
├── e2e/                            Playwright configuration (no specification yet)
├── bench/                          router and HTTP benchmarks against other frameworks
└── .github/workflows/              checks by zone, publishing, release notes, pull request titles
```

Every package follows the same shape: `src/` with the source, tests next to it in `src/__tests__/`, tsdown to build
ECMAScript modules and CommonJS output with type declarations into `dist/`, `vitest` for tests, and a
`CHANGELOG.md`.

A package goes in the folder of the product it belongs to: `core/` when both frameworks depend on it, `frontend/` or
`server/` otherwise, `cli/` for the tools that create or generate projects of both kinds. The folder only groups
packages: it changes neither the npm name nor the release tag (see [releasing](running/releasing.md)), and
[Decision 0023](decisions/0023-packages-grouped-by-product.md) explains the choice.

## 2. The frontend framework

`packages/frontend/rasengan/src/`:

- `index.ts`: The main export: `defineConfig()` and the public interface of `@rasenganjs/router`, re-exported.
- `plugin.ts`: The `rasengan/plugin` export: the `rasengan()` Vite plugin, `Adapters`, the default plugin list.
- `server.ts`: The `rasengan/server` export: `createRequestHandler`, the API router middleware,
  and the whole Futon interface re-exported so applications do not depend on Futon directly.
- `client.ts`: The `rasengan/client` export: `renderApp()`.
- `cli/`: The `rasengan dev` and `rasengan build` commands. Both start a child Node process on a file from `dist/`;
  `rasengan build` waits for it and exits with its code.
- `core/config/`: `defineConfig()`, the `AppConfig` type, module loading for server rendering, and
  `vite/defaults.ts`, which builds the full Vite configuration with its three environments.
- `core/plugins/index.ts`: The Vite plugins: configuration, file-based router, file-based API routes, the removal of
  server exports from route modules in the client environment (`removeServerExports()` of the router), the virtual
  module `virtual:rasengan/devtools` of the development server (`devtoolsPlugin()`), the `rasengan:server-update` event
  (`serverUpdatePlugin()`), build information, Windows path fix, and the main `rasengan()` plugin that runs after the
  build.
- `devtools/`: The bridge of the devtools (RFC-0019). `bridge.ts`: `createBridge()`, the error log and the event log,
  `isBlocking()`, and `withBridge()`, the only way the application calls the bridge. `install.ts`: `installBridge()`,
  which puts the bridge on `globalThis` and listens for the errors of the page and the updates of Vite. The bridge
  removes an error once it is fixed (RFC-0019, section 8). Both run in the browser before the application, served as
  they are from `dist/`: they import nothing at run time.
- `core/dynamic/`: `dynamicLoad()` and `lazyLoadPage()` for code splitting.
- `error-overlay/`: `ErrorBoundaryFallback`, the error boundary around the whole application. In development it gives
  what it catches to the bridge, as a `render` error; in production it shows "Application Error". The popup that shows
  errors is in `@rasenganjs/devtools`.
- `entries/template.tsx`: The components of the document template (`HeadComponent`, `BodyComponent`,
  `ScriptComponent`) and `RootComponent`, which renders the router.
- `entries/tree-position.tsx`: Keeps the `useId()` of the server in the browser. `RootElement` writes the position of
  the root element in React's tree, `atServerPosition()` hydrates the application from that position.
- `entries/client/`: `render.tsx`: `renderApp()`, hydration or first render in the browser. `router.tsx`:
  `createClientRouter()`, which starts the router with `hydrate()` and gives its errors to the bridge.
- `entries/server/`: `TemplateLayout` (the full HTML document), `render()` (streaming or static), the error page.
- `server/dev/`: The development server: Node HTTP server, Vite middleware, Futon application. `server.ts` installs
  `pages()` from `@rasenganjs/router/server` as the fallback, with the router and the render entry imported through
  Vite's module runner on each request; `pages()` answers page and data requests. `handlers.tsx` keeps the shell of a
  single-page application. `module-runner.ts`: the module runner shared by the requests, and `invalidateFile()`, which
  drops a changed file and its importers from it.
- `server/node/`: Production: `createRequestHandler()`, which runs the redirects of the configuration, then
  `pages()`; the API router middleware, static generation (`pre-render.tsx`: each path through
  `pages().prerender()`, written as `index.html` and `.data` files, with `concretePaths()` and `dataFiles()` from
  `utils.ts`), rendering to a stream.
  `match-routes-guard.ts` keeps `createMatchRoutesGuard()`, deprecated, which only calls `next()`: `pages()` answers
  404 itself.
- `server/api/flat-api-routes.ts`: `flatApiRoutes()`, API routes from files, a Futon router
  ([Decision 0013](decisions/0013-api-routes-build-a-futon-router.md)).
- `server/pages/`: What `rasengan` gives `pages()`. `render.tsx`: `renderPage()`, the render function, on
  `createStaticRouter()` and `RouterProvider`. `branch-metadata.ts`: the metadata of the matched routes.
  `config-redirects.ts`: the redirects of the configuration, as a Futon middleware.
- `server/build/`: Build options and the manifest reader that finds the assets of a page.
- `server/runtime/`: Detection of the deployment platform from environment variables.
- `scripts/`: `build-command.js`, run by `rasengan build`, and the generation of the `package.json` shipped with a
  build.

`packages/frontend/router/src/` (`@rasenganjs/router`) holds all the routing code of the frontend framework
([RFC-0018](proposals/RFC-0018-Rasengan-Router.md), [Decision 0025](decisions/0025-rasengan-owns-its-router.md)).
`rasengan` depends on it, never the reverse:

- `index.ts`: The `@rasenganjs/router` export: the route model, route building, the compiled route tree and the
  matcher.
- `model/types.ts`: The types of pages, layouts, loaders and metadata (`PageComponent`, `LayoutComponent`,
  `LoaderOptions`, `LoaderResponse`, `Metadata`, `RouterProps`).
- `model/router-component.tsx`: `RouterComponent`, the class every router is made of.
- `model/loader.ts`: Server loaders: `defineLoader()`, `LoaderArgs` (`params`, `request`, `context`),
  `LoaderResult` and `PageProps<typeof loader>` (the props through `Serialize<T>`).
- `model/route-error-response.ts`: `RouteErrorResponse`, the HTTP error a loader throws on purpose, and
  `isRouteErrorResponse()`. `instanceof` recognizes an instance of another copy of the router, through a mark
  shared with `Symbol.for`.
- `model/data-protocol.ts`: The constants of the data protocol, shared by the server and the browser
  (`X-Rasengan-Data`, `_routes`, the content type), the body of a redirect (`DataRedirect`) and `dataRequestUrl()`.
- `model/default-layout.ts`: `DefaultLayout`, the layout of a router that declares none, and `isDefaultLayout()`.
  It renders nothing: `createReactRoutes()` renders the child route in its place.
- `building/`: `defineRouter()`, `defineRoutesGroup()`, `defineStaticPaths()`, `flatRoutes()` (pages from files,
  with `normalizeSegment()` and `getPathSegments()`, which API routes use too), `generateMetadata()`, and
  `resolveMetadata()` (one value by tag for a branch, the route closest to the page winning, with the routes it hides).
  `compile-router.ts`: `compileRouter()` turns a `RouterComponent` into the route tree (`CompiledRoute`), each route
  with its route identifier, its component or module, its metadata, its loader, and the `loaderComponent` of its
  router as its default `Pending` (`pending`). `list-paths.ts`: `listPaths()`,
  every concrete path of the tree (static generation, sitemap; `rasengan` keeps the name `getAllRoutesPath()`),
  with `fillPath()`, which fills every dynamic segment of a path from one entry of `generatePaths()`.
  `preload-matches.ts`: `preloadMatches()`, which loads the lazy routes of a matched branch before rendering.
- `matcher/`: The page matcher ([Decision 0026](decisions/0026-pages-have-their-own-matcher.md)), pure, for the
  server and the browser. `matcher.ts`: `createMatcher()` compiles a tree of `RouteTreeNode` once, then `match()`
  returns the branch (each route with `params`, `pathname`, `pathnameBase`), ranked like React Router 8.5.5.
  `paths.ts`: `matchPath()`, `generatePath()`, `resolvePath()`, `resolveTo()` (route-relative `..`). Both files are
  adapted from React Router under its MIT license, kept in `THIRD_PARTY_NOTICES.md`, as are their tests in
  `src/__tests__/matcher/`. `src/__tests__/building/playgrounds.test.ts` checks that every path of the file-based
  playgrounds has a route.
- `turbo-stream/`: The `@rasenganjs/router/turbo-stream` export
  ([Decision 0027](decisions/0027-page-data-travels-in-turbo-stream.md)). `vendor/`: turbo-stream version 2, copied
  from React Router 8.5.5 under its MIT license (notice in `THIRD_PARTY_NOTICES.md`), left out of Prettier so that it
  stays comparable with its source; our changes are marked `Rasengan:`. `encode.ts`: `encode()`, with our plugins
  (route error responses, errors sanitized when `sanitizeErrors` is on, class instances flattened, anything else
  becomes `undefined`) and the time limit on pending promises. `decode.ts`: `decode()`, which rebuilds only the error
  constructors of an allow list. `plugins.ts`: the plugin identifiers, part of the wire format. `serialize.ts`:
  `Serialize<T>`, the type of data once it went through turbo-stream.
- `loading/route-data.ts`: `loadRouteData()`, which runs the loader of a layout or a page and merges its metadata
  with the component's (`mergeLoaderMetadata()`), and `notFoundMetadata`. `model/responses.ts`: `redirect()`,
  `notFound()` and `isRedirectResponse()`, for loaders. `loading/route-module.ts`: `readRouteModule()`, which reads
  a page or layout module of file-based routing: the `loader` export first, then `Page.loader` (deprecated, warned
  once per file in development), an error that names the file when both exist, `headers`, `generatePaths`, and
  `serverLoader`: whether the module declares a server loader (in the browser, the `SERVER_LOADER_EXPORT` marker
  left by the client build).
- `server/pages.ts`: `pages()`, the `@rasenganjs/router/server` export (RFC-0018, section 5): match, loaders in
  parallel, redirects (checked by `resolveRedirectLocation()`: relative to the route, external only with a scheme,
  other schemes refused), errors at the nearest error boundary with their status, sanitized by default, `headers`
  merged from the root to the leaf, HEAD requests, then the render function it receives; a second render when
  rendering throws, then a plain 500. A matcher per router, compiled on its first request. Also the data
  protocol (RFC-0018, section 6): `parseDataRequest()`, `_routes`, `{ data }` or `{ error }` by route, redirects as
  202, the `X-Rasengan-Data` header on every response. `prerender()`, on the handler it returns: one page for static
  generation, the loaders run once for the document and the data response, the hydration data marked static.
- `server/hydration.tsx`: `createHydrationScripts()`: the hydration data in inline scripts, one per chunk of the
  turbo-stream, each in its own Suspense boundary.
- `hydration/global.ts`: What the server and the browser share for hydration: the global's name, the
  `HydrationData` type, the escaping of inline scripts.
- `client/hydration.ts`: `readHydrationData()`, exported by `@rasenganjs/router/client`: decodes the hydration data
  in the browser, and `isStaticBuild()`, which reads the mark of a page generated at build time.
- `client/hydrate.ts`: `hydrate()`, exported by `@rasenganjs/router/client`: from a `RouterComponent` to a browser
  router ready to render: route tree, modules of the matched routes, hydration data, data strategy.
- `client/history.ts`: The history of the browser engine, exported by `@rasenganjs/router/client`:
  `createBrowserHistory()` writes the index of each entry in `history.state` (`idx`), to know how far a back or
  forward navigation went, falls back to `location.assign()` when `pushState()` throws (the limit of iOS), except
  for a state that cannot be cloned, builds URLs on the full address when the origin is `"null"` (Firefox), and
  accepts one listener at a time. `createMemoryHistory()` is the same history in memory, for tests; its `go()`
  calls the listener synchronously. No hash history ([Decision 0028](decisions/0028-no-fetchers-in-the-first-router.md)).
- `client/router.ts`: `createRouter()`, the browser engine without React, exported by `@rasenganjs/router/client`:
  its `state` (location, matches, loader data, errors, navigation `idle` or `loading`, revalidation, scroll,
  blockers), `subscribe()`, `navigate()`, `revalidate()`, `enableScrollRestoration()`, `getBlocker()`,
  `createHref()`, `prefetch()` (loads the lazy routes of a destination and gives the URL of its data request, for
  `<Link prefetch>`) and `dispose()`. `mapRouteProperties` sets what the engine reads from a route of the React
  bindings (`hasErrorBoundary` from `ErrorBoundary`). `navigate()` resolves a relative destination and the base path (`normalizeTo()`), refuses a
  destination on another site, commits a hash-only change at once, and gives the not-found error to the root route
  when nothing matches. The engine works on a copy of the routes, onto which it merges the parts of a `lazy` route
  once loaded. It chooses the loaders to run with React Router's rules (new routes, changed parameters, a changed
  search, the same URL again, then the route's `shouldRevalidate`) and runs them through the `dataStrategy` given
  (the one of `client/data-strategy.ts` in an application), or calls them itself. The last navigation wins: each one
  aborts the previous one with an `AbortController`, and the data, errors and redirects that arrive late are
  ignored. An error goes to the nearest route with `hasErrorBoundary`. A redirect is read as the server reads it
  (`resolveRedirectLocation()` in `pages()`): a path starting with `/` is taken as it is, a relative path is
  resolved against the redirecting route, a scheme other than `http` or `https` and a `//host` address are refused
  and become an error of the route; another site, a path outside the base path or the reload flag loads a document.
  The first load runs at creation when routes are lazy or data is missing (`initialized` is then `false`), keeping
  the errors of the server. Blockers stop `navigate()` only, never back and forward navigations. No fetchers,
  actions or forms ([Decision 0028](decisions/0028-no-fetchers-in-the-first-router.md)). Both files and their tests
  in `src/__tests__/client/` are adapted from React Router under its MIT license; the browser history is tested in
  a DOM from `jsdom`.
- `client/scroll.ts`: `applyScroll()`, exported by `@rasenganjs/router/client`: scrolls the page after a commit,
  back to the saved position, to the element the hash names, or to the top unless the navigation kept the scroll.
- `client/data-strategy.ts`: `createDataStrategy()`, `markServerLoader()` and `isServerLoader()`, exported by
  `@rasenganjs/router/client`: the `dataStrategy` of the browser engine, which sends one data request
  per navigation for the routes whose loader is marked, and lets the other routes run their loader; with `static`,
  it reads the `.data` files of a static site. Adapted from
  React Router's single fetch (notice in `THIRD_PARTY_NOTICES.md`).
- `vite/remove-server-exports.ts`: `removeServerExports()` and `isRouteModule()`, exported by
  `@rasenganjs/router/vite`: removes `loader` and `generatePaths` from a page or layout module, then the imports and
  top-level declarations that only they used, repeated until nothing changes. Parsed with Vite's `parseSync()`
  (`vite` is an optional peer dependency of the router); removed code becomes spaces, line breaks kept, so that no
  source map is needed. A module that lost its `loader` ends with the `__rasenganServerLoader` marker, on a line
  after the source.
- `types/`: The types that depend on the application, exported by `@rasenganjs/router`. `register.ts`: the
  `Register` interface (`pages`, `routeModules`), empty until the application fills it by module augmentation, and
  what is read from it: `PathOf` (the paths of a pattern, as a template literal type), `NavigateTo`, `LinkTo`,
  `PageParams`, `LoaderData`. `href.ts`: `href()`, which builds a path from a pattern and its params. The types with
  an empty `Register` are tested in `src/__tests__/types/`, those of a filled one in `type-tests/`, a project of its
  own (an augmentation applies to a whole program) that `pnpm typecheck` checks too.
- `react/`: The React bindings, exported by `@rasenganjs/router/react`, with React Router's names
  ([Decision 0029](decisions/0029-route-modules-keep-rasengan-conventions.md)). `route.ts`: `ReactRoute` (a route
  of the engine with `Component`, `ErrorBoundary`, `Pending`, `pendingDelay` and `handle`), `createBrowserRouter()`
  and `createMemoryRouter()`. `router-provider.tsx`: `RouterProvider`, which renders the state of the engine in a
  transition (like React Router, `useState` and `startTransition()` rather than `useSyncExternalStore()`, which
  cannot render in a transition), each route in its parent's `<Outlet />`, each error at its boundary (the root
  always has one), and `Pending`: at once for the routes of the first page that wait for data, and on a navigation
  after `DEFAULT_PENDING_DELAY` (300 milliseconds) in place of the first route the navigation changes; `onError`
  receives each new error of a loader and each error thrown while rendering, and `onRouteRendered` the route of each
  error boundary that commits without an error. `static-router.ts`:
  `createStaticRouter()`, the router of one rendering on the server, with the matches, data and errors that `pages()`
  gives. `context.ts`: the React contexts, shared between the copies of the router (section 11). `hooks.tsx`: `useLocation()` (without
  the base path), `useNavigate()`, `useParams()`, `useSearchParams()`, `useMatch()`, `useMatches()`, `useHref()`,
  `useResolvedPath()`, `useOutletContext()`, `useNavigation()`, `useLoaderData()`, `useRouteLoaderData()`,
  `useRouteError()`, `useRevalidator()`, `useBlocker()` and `useBeforeUnload()`. `link.tsx`: `Link` (prefetching
  through `router.prefetch()`, which renders a `<link rel="prefetch">` for the data request) and `NavLink`.
  `components.tsx`: `Navigate`, `Outlet`, `Await` (React's `use()` inside the closest `<Suspense>`) and
  `ScrollRestoration` (`applyScroll()`, with the `alwaysToTop` and `target` props `rasengan` had).
  `rasengan/`: `createReactRoutes()` (`routes.tsx`), which turns the compiled route tree into the routes of the
  bindings, and the components it renders: `ErrorBoundary`,
  `RasenganPageComponent`, `NotFoundPageComponent`, `HydrationFallback` and `MetadataProvider`. Adapted from React Router under its MIT license; the tests in
  `src/__tests__/react/` run in the `jsdom` environment of Vitest with React's `act()`.

`packages/frontend/devtools/src/` (`@rasenganjs/devtools`) holds the interface of the developer tools
([RFC-0019](proposals/RFC-0019-Devtools.md), [Decision 0030](decisions/0030-rasengan-records-devtools-show.md)).
The virtual module of `rasengan` loads it in development. It never imports `rasengan`:

- `bridge.ts`: The contract of the bridge that `rasengan` implements (`rasengan/src/devtools/`): `DevtoolsBridge`
  with its error log, its event log and the application, `BRIDGE_KEY`, `BRIDGE_VERSION`, and `getBridge()`, which
  refuses a version it does not know. Raise `BRIDGE_VERSION` when the shape changes, in both packages.
- `mount.tsx`: `mountDevtools()`. It adds a `<rasengan-devtools>` element at the end of `<body>`, with a Shadow DOM
  and a React root of its own (`identifierPrefix: 'rasengan-devtools-'`), puts the element back when the application
  replaces `<body>`, and keeps a failure of the interface in the console.
- `ui/`: the interface. `styles.ts` (the styles of the Shadow DOM as a string, the colors of both themes as custom
  properties, and the `style` attribute of the host, in `!important`, which the styles of the application cannot
  beat), `components.tsx` (the logo and the components shared by the button, the popup and the panel, `Code` and `CodeBlock`
  among them), `highlight.ts` (the colors of code: a tokenizer for JavaScript, TypeScript, JSX and JSON, shared by the
  popup and the panel),
  `FloatingButton.tsx`, `ErrorPopup.tsx` (the popup of blocking errors, a modal `<dialog>`) and `popup-state.ts` (when
  it opens and closes), `ErrorView.tsx` (what the popup and the Errors tab show of one error, and its actions),
  `Panel.tsx` (the panel: docking, height, tabs, header), `RouteTab.tsx` (the route tree, the field that tests a URL,
  the matched branch and the route selected), `route-state.ts` (where each loader of the branch ran and how long it
  took, from the events of the bridge and the data requests), `timings.ts` (`Server-Timing` on the document, and on the
  data requests, which a `PerformanceObserver` keeps as they come), `DataViewer.tsx` (the data of a loader, as text,
  one level at a time), `ErrorsTab.tsx`, `PreferencesTab.tsx`, `shortcut.ts` (the
  shortcut that opens the panel, ignored in a field), `error-details.ts` (the kind of an error, the `Response` a loader threw, the text "Copy for an
  agent" gives), `stack.ts` (the frames of a stack, which are the framework's, the source maps of the modules of the
  browser, the code around a frame read with `?raw`, `/__open-in-editor`), `Devtools.tsx` (the root component and its
  error boundary), `store.ts` (the hooks that read the bridge and the router) and `preferences.ts` (the preferences in `localStorage`, under
  `rasengan:devtools`, with the defaults when the storage is blocked or holds something else, and the button hidden in
  this tab in `sessionStorage`). The tests of the
  interface run in the `jsdom` environment of Vitest.

## 3. The server framework

### 3.1 Futon

`packages/core/futon/src/`:

- `app/`: The `Futon` class: `use()`, routes, `notFound()`, `fallback()`, `onError()`, lifecycle hooks, `fetch()`.
- `context/`: `Context` and `RuntimeContext`: the request, parameters, state, runtime information.
- `router/`: The router and its radix tree.
- `middlewares/`: Body parsing, body size limit, compression, cross-origin headers, logging, request identifiers,
  basic and bearer authentication, static files, file uploads.
- `request/`, `response/`: Helpers to read bodies and cookies, and to build responses (`json`, `html`, `redirect`,
  streams, cookies).
- `hooks/`, `errors/`, `env/`: Request hooks, HTTP errors, environment variable access.
- `adapters/`: Bridges to Express and to a plain Web `fetch` handler.
- `upload/disk.ts`: Disk storage for uploads, a separate export so the core never imports `node:fs`.

### 3.2 `@rasenganjs/server`

`packages/server/rasengan-server/src/`:

- `bootstrap.ts`: `bootstrap()`: creates the application, runs the user callback, compiles, starts the adapter,
  handles shutdown.
- `server/app.ts`: `ServerApp`: registration of modules, plugins, middleware and WebSocket routes, and `compile()`.
- `server/module.ts`: `defineModule()` and `ModuleConfig`.
- `di/`: `Container` (scopes, resolution by name, lifecycle) and the `Provider` base class.
- `controller/`, `router/`: The `Controller` base class and its router.
- `plugin/`: The `ModulePlugin` interface.
- `websocket/`: The WebSocket route registry read by the Node adapter.
- `adapter/`: Chooses the runtime adapter.
- `config/`: `defineConfig()` and the configuration holder.
- `cli.ts`, `cli/`: The `rasengan-server` command: `dev`, `build`, `start`.

`server/app.ts` and `di/container.ts` (about 770 and 490 lines) hold most of the logic.

## 4. The runtime platform

`packages/core/runtime/src/`:

- `types.ts`: `RuntimeAdapter`, `ServeOptions`, `Assets`.
- `env.ts`, `detect.ts`: `.env` parsing, file names per mode, runtime detection.
- `adapters/node/`: Node server, request conversion (including the lazy request of RFC-0005), response writing,
  WebSocket upgrades, file watcher, `.env` loading, assets.
- `adapters/bun/`: The same for Bun.
- `adapters/workerd/`: The workerd production adapter.
- `adapters/wait-until-stub.ts`: The `waitUntil()` used outside workerd: it runs the work and logs failures.
- `websocket/`: The runtime-independent WebSocket types.

## 5. The ecosystem packages

The packages that extend the server framework (`drizzle`, `queue`, `ws`, `openapi`) follow one pattern: a module
or a module plugin in `src/server/` or `src/plugin.ts`, the core logic beside it, and storage or driver adapters
in `src/adapters/` or `src/drivers/`, each behind its own export path so the core never imports a driver.
`drizzle` and `openapi` also export a Futon-only entry point (`/futon`) that needs no server framework.

## 6. The deployment adapters

Each adapter is mostly one `index.ts` that exports `configure()`, returning `{ name, prepare }`. `prepare()` reads
the build output and writes the platform's folder. `cloudflare` also generates a Worker entry and
bundles it with esbuild. `serve` is a command line program (`cli.ts`) built on Futon and the Node or Bun production
adapter.

## 7. The command line tools

`create-rasengan` (`src/main.ts`) asks its questions with Commander and consola, then clones a template from
`rasenganjs-starter` with a sparse checkout (`src/scripts/`). The list of templates and repository addresses is in
`src/constants/index.ts`.

## 8. The applications and examples

`apps/playground/` holds one small application per feature or runtime (API routes, file-based routing, the
router and its server loaders, internationalization, WebSockets, Cloudflare, Bun, Node, workerd for the server framework, a full chat
application). They depend on the workspace packages, so a change can be tried right away with `pnpm run dev`.

## 9. Tests and benchmarks

- Unit and integration tests are in each package, run with `vitest` from the package folder.
- `vitest.workspace.ts` at the root still lists `packages/core/runtime`, a folder that no longer
  exists. Running `pnpm test` at the root therefore does not cover the repository.
- `e2e/` has a Playwright configuration but no specification.
- `bench/` compares the router and the HTTP layer against other frameworks; results are kept in
  `bench/http/results-*.json`.

## 10. Weak points

- **Dependency injection reads constructor parameter names.** It relies on `Function.prototype.toString()`, so
  any tool that renames identifiers breaks it. The server framework's build turns renaming off; another bundler
  would not.
- **A page in error has an empty `<title>`**: a loader that throws gives no metadata.
- **Some packages have no tests**: `mdx`, `sitemap`, `image`, `theme`, `kage-demo`, `cloudflare`,
  `shuriken`.
- **Database connections on workerd** are kept for the whole life of the isolate, which is wrong for socket
  connections such as PostgreSQL through Hyperdrive (see the [roadmap](roadmap.md)).

## 11. Things to know before changing the code

- **Every package is an ECMAScript module package** (`"type": "module"` in each `package.json`).
- **`rasengan/server` copies Futon's exports by hand.** The list in `packages/frontend/rasengan/src/server.ts`
  follows `packages/core/futon/src/index.ts`, minus `toExpressHandler` and `toWinterCgHandler`. When Futon
  gains an export, add it to `server.ts` too ([invariant 3](invariants.md)).
- **Two detections with two different jobs.** `detectDeploymentPlatform()`, in `rasengan`, reads environment
  variables to find the deployment platform (Vercel, Netlify, local). `detectRuntime()`, in `@rasenganjs/runtime`,
  finds the JavaScript runtime (Node.js, Bun, workerd). Do not merge them.
- **Server-only code stays out of the browser entry point.** API route code, such as `flatApiRoutes()`, is exported
  from `rasengan/server` only, never from `rasengan`.
- **The removal of server exports follows scopes.** `removeServerExports()` keeps a top-level import when the module
  still reads it, and a prop, a parameter or a variable of the same name is not a reading of it. A mistake there
  sends a server module to the browser, or removes code that is used: change it with a test in each direction.
  An import that was never read (`import React from 'react'`, `import './page.css'`) is left to the bundler.
- **In development, the devtools load first, the entry after the React Refresh preamble.** The script of
  `virtual:rasengan/devtools` comes before the client of Vite, which it imports: moved after it, the bridge misses the
  error Vite sends while the page loads. The virtual module loads the interface once the document is parsed, so that
  it never runs before the preamble. `TemplateLayout` writes `<script type="module" src="/src/index">` right after
  the preamble, never with `async` and never through React's
  `bootstrapModules` (which adds `async`): an `async` entry runs before the preamble while a page is still streaming,
  and the page does not hydrate (`$RefreshSig$ is not defined`). Production loads its entry the same way, from the
  manifest.
- **`useId()` depends on every array of children above a component.** The server renders the application inside the
  whole document and the browser hydrates `#root` alone, so the server writes the position of the root element in
  `data-rg-position` and `atServerPosition()` reproduces it (`entries/tree-position.tsx`). What surrounds the
  application inside `#root` must have the same number of children on both sides: one, `ErrorBoundaryFallback`, in
  `TemplateLayout` on the server and in `render.tsx` in the browser. The devtools render in a root of their own. The file follows the format of React's identifiers, which React does not
  document: `hydrate-document.test.tsx` fails when an upgrade of React changes it.
- **Virtual modules** are created with `createVirtualModule()` in `server/virtual/`. Their resolved identifiers
  start with `\0`, as Vite expects. A bare import in a virtual module is resolved from the root of the application,
  where pnpm does not show the dependencies of `rasengan`: `devtoolsPlugin()` resolves `@rasenganjs/devtools` from a
  file of `rasengan`, and asks Vite to optimize it as `rasengan > @rasenganjs/devtools`.
- **Vite keeps an old copy of `@rasenganjs/devtools`** in a playground's `.rasengan/deps/` after the package is
  rebuilt: delete that folder ([running/developing.md](running/developing.md#try-a-change-in-a-playground)).
- **The application never calls the bridge of the devtools directly.** It goes through `withBridge()`
  (`devtools/bridge.ts`), which does nothing in production and keeps a failure of the devtools in the console.
- **The router can be loaded twice in one application.** The application bundle carries its own copy of
  `@rasenganjs/router` (through `flatRoutes()` in the virtual router module), while `rasengan`, from `node_modules`,
  loads another. Never compare a router value by identity (`===`, `instanceof`) across that boundary: mark it, as
  `isDefaultLayout()` does with a `Symbol.for()` key. For the same reason the React contexts of the bindings are kept
  on `globalThis` under a `Symbol.for()` key: with one context per copy, `<Outlet />` renders nothing on the server.
  Tests run on one copy and do not show the bug; a real build served by `rasengan-serve` does.
- **Routes are loaded lazily**, through the `lazy()` of each route. Before hydration, `preloadMatches()` loads the routes
  that match the current address, so the first render does not fall back to a loading state.
- **Windows paths.** The `vite-plugin-rasengan-fix-c-path` plugin fixes paths that start with a drive letter
  (`C:\`). Keep it in mind when touching path handling.
- **Adding or moving a package** means updating the single map in `scripts/pkg-path.ts` and the list in
  `scripts/release.ts` (see [releasing](running/releasing.md)).
