# Glossary

> **Living document.** One word, one meaning, in the documentation, the code and the discussions. When a term
> changes meaning or replaces another, it is corrected here first. In parentheses: the name in the code, when it
> differs.
>
> Last updated: 2026-12-22.

## The project

**Rasengan.js**: the whole family of packages, and the name of the project. When it needs to be told apart from
the rest, the frontend framework is called "the frontend framework" or `rasengan`.

**Frontend framework** (`rasengan`): the React framework built on Vite and its own router, `@rasenganjs/router`.

**Server framework** (`@rasenganjs/server`, folder `rasengan-server`): the backend framework made of modules,
controllers and providers. Also called Rasengan Server.

**Futon** (`@rasenganjs/futon`): the HTTP layer both frameworks are built on. Only Web standards, no runtime
dependency.

**Runtime platform** (`@rasenganjs/runtime`): the runtime adapters and the runtime utilities.

**Ecosystem package**: a package that adds a feature to one of the frameworks without being part of it, next to the
framework it extends: under `packages/frontend/` or `packages/server/`.

**Playground**: a small application under `apps/playground/` used to try a feature by hand.

## The frontend framework

**Application configuration** (`AppConfig`, file `rasengan.config.js`): the settings of a frontend application,
written with `defineConfig()`.

**Rendering mode**: how a frontend application produces its pages. One of three:

- **server rendering** (`ssr: true`, the default): each request renders the page on the server, then the browser
  hydrates it;
- **static generation** (`prerender`): every page is rendered once, at build time, into an HTML file, with a
  `.data` file of its loaders' data that client navigation fetches without a server;
- **single-page application** (`ssr: false`): the server sends one empty shell, the browser renders everything.

**Hydration**: attaching React to markup that the server already rendered, instead of rendering it again.

**Router** (`RouterComponent`): a tree of pages, layouts and nested routers. Written by hand with `defineRouter()`,
or built from files with `flatRoutes()`.

**File-based routing**: routes built from the files under `src/app/_routes/`. A `*.page.tsx` or `*.page.mdx` file
is a page, a `layout.tsx` file is a layout. Folder names follow these rules: `[name]` is a dynamic segment,
`[_name]` an optional dynamic segment, `(name)` a group that does not appear in the path, `_name` an optional static
segment.

**Configuration-based routing** (`config-based` in the templates): routes written in code with `defineRouter()` and
`defineRoutesGroup()`.

**Route tree** (`CompiledRoute`): what `compileRouter()` makes of a router: one route per layout, page and
not-found route, nested as they render. The matcher reads it.

**Route identifier**: the stable name of a route of the route tree
([Decision 0026](decisions/0026-pages-have-their-own-matcher.md)). File-based routing: the file path under `_routes/`
without its extension (`users/[id]`, `users/layout`). Configuration-based routing: the full path of a page
(`/users/:id`) unless the page sets `id`, and the folder of a layout followed by `layout` (`users/layout`, or `layout`
at the root). A not-found route takes the folder of its layout followed by `*`. A second route with the same
identifier gets `#2`.

**Page** (`PageComponent`): a React component bound to a path, with optional `loader`, `metadata` and
`generatePaths`.

**Layout** (`LayoutComponent`): a component that wraps the pages below it in the route tree.

**Loader**: a function that gives a page or a layout its props and metadata before it renders. It returns
`{ props, meta }`, can throw `redirect()` or `notFound()`, and any other error it throws renders the nearest error
boundary, with status 500. Three kinds:

- **Server loader**: `export const loader = defineLoader(...)` in a page or layout file. Runs on the server, or at
  build time, receives `{ params, request, context }` (`context`: the Futon context), and is removed from the client
  bundle with what only it imports. On client navigation the browser fetches its data with a data request. `PageProps<typeof loader>` gives the props the component receives.
- **Client loader**: `export const clientLoader = defineClientLoader(...)` in a page or layout file, or
  `Page.clientLoader` in configuration-based routing. Runs in the browser, in every rendering mode, and receives
  `{ params, request }`, plus `serverLoader()` when the module also has a server loader. It returns the same shape
  as a loader. `clientLoader.hydrate = true` runs it right after hydration
  ([Decision 0035](decisions/0035-client-loaders-run-in-the-browser.md)).
- **Isomorphic loader**: `Page.loader = ...`. Runs on the server for the first page and in the browser on client
  navigation, so its code reaches the browser. Deprecated in file-based routing (a warning in development), still
  the way of configuration-based routing.

**Page handler** (`pages()`, from `@rasenganjs/router/server`): the Futon handler of page requests, in development
and in production. It matches the path, runs the loaders, answers redirects and errors, merges the headers, then
calls the render function `rasengan` gives it.

**Data request**: a request for the data of a page's loaders instead of the page: `<path>.data`, or
`<path>/_.data` for a path that ends in `/`, with an optional `_routes` parameter that names the loaders to run.
`pages()` answers it in turbo-stream; a redirect answers 202 with its target in the body
([Decision 0027](decisions/0027-page-data-travels-in-turbo-stream.md)). The browser sends one per client navigation,
for the routes whose loader runs on the server, through the data strategy.

**Data strategy** (`createDataStrategy()`, from `@rasenganjs/router/client`): the function the browser
engine calls to load the routes of a navigation. It sends the data request of a navigation and gives each route its data or its
error; the routes without a server loader run their loader in the browser.

**turbo-stream**: the format of page data, in data responses and in hydration data
([Decision 0027](decisions/0027-page-data-travels-in-turbo-stream.md)). Unlike JSON it keeps `Date`, `Map`, `Set`,
`BigInt`, errors and promises, and streams each promise on its own line when it settles. Vendored in
`@rasenganjs/router/turbo-stream`.

**Route error response** (`RouteErrorResponse`): an HTTP error that a loader throws on purpose, with a status, a
status text and data. It reaches the browser as the same class; any other error is replaced by "Unexpected Server
Error" in production.

**Metadata**: the title, description, Open Graph and Twitter fields, links and meta tags of a page or a layout.

**API route**: a server route built from a file under `src/app/_api/`, exporting one handler per HTTP method
(RFC-0008).

**Template** (`src/template.tsx`): the component that shapes the HTML document, receiving `Head`, `Body` and
`Script`.

**Virtual module**: a module that does not exist on disk and that a Vite plugin generates, such as
`virtual:rasengan/router`.

**Build environment**: one of the three Vite builds a frontend build runs: client, server rendering, static
generation.

**Sage mode** (`sageMode`): the settings that turn on what is not the default yet: the React Compiler
(`reactCompiler`).

**Browser engine** (`createRouter()`, from `@rasenganjs/router/client`): the part of the router that runs in the
browser, without React: history, navigations, loading, redirects, scroll.

**Devtools** (`@rasenganjs/devtools`): the developer tools shown over the page in development: a floating button, a
panel and an error popup (RFC-0019, in progress).

**Bridge** (`DevtoolsBridge`): the object on `globalThis`, under `Symbol.for('rasengan.devtools')`, where `rasengan`
records errors and events for the devtools to show. It carries a version number.

## The server framework

**Module** (`defineModule()`, `ModuleConfig`): a group of controllers and providers, with a path prefix, middleware,
imports, exports and an optional `global` flag.

**Controller**: a class that declares routes on a router.

**Provider**: a class created and shared by the container, with optional `onInit()` and `onDestroy()` hooks.

**Container** (`Container`): the dependency injection container. It creates providers and gives each class the
providers its constructor asks for, matched by parameter name.

**Scope**: the set of providers a module can see: its own, those exported by the modules it imports, and those of
global modules (RFC-0003).

**Value provider** (`useValue`): a provider given as a ready-made value instead of a class.

**Module plugin** (`ModulePlugin`): an extension that claims an extra key of a module definition and registers what
it holds, such as gateways or queues.

**Compilation** (`compile()`): the step that turns registered modules into a Futon application, before the first
request.

**Gateway**: a class that handles WebSocket messages for a path, declared in a module (`@rasenganjs/ws`).

**Queue**: a class that declares background jobs and their handler, declared in a module (`@rasenganjs/queue`).

**Data source** (`DataSource`): the provider that gives access to the database connection (`@rasenganjs/drizzle`).

## Runtimes and deployment

**Runtime**: the JavaScript engine and platform that runs the code: Node.js, Bun or workerd.

**workerd**: the runtime of Cloudflare Workers. It has no file system, no long-lived process, and forbids using an
input or output object (a socket, a stream) across two requests.

**Isolate**: one running instance of a Worker on workerd. It can serve many requests, and disappears without
warning.

**Binding**: a resource that Cloudflare hands to a Worker with each request, such as a D1 database, a KV namespace,
an R2 bucket or a Hyperdrive configuration. Read through `ctx.runtime.env`.

**Runtime adapter** (`RuntimeAdapter`): the object that runs a Futon application on one runtime.

**Preset**: the runtime a server framework build targets: `node`, `bun` or `workerd`.

**Deployment adapter** (`AdapterConfig`): the object a frontend build hands its output to, so it becomes what a
hosting platform expects.

**Deployment platform**: the hosting service a build runs on: Vercel, Netlify, Cloudflare, or a local
machine.

**WinterCG**: the "Web-interoperable Runtimes Community Group", which defines the Web standard interfaces
(`Request`, `Response`, `fetch`) that runtimes share. "WinterCG-compatible" means "uses only those interfaces".

**Execution context** (`executionCtx`): the handle that lets work continue after a response is sent, through
`waitUntil()`.

**Assets** (`Assets`): the file store a runtime adapter gives to Futon. Backed by the file system on Node.js and
Bun, empty on workerd.

## The ecosystem packages

**Database adapter** (`DrizzleAdapter`): the object that connects Drizzle to one database driver, such as
`node-postgres` or D1.

**Connection source** (`ConnectionSource`): either a fixed configuration, or a function that reads the
configuration from the first request.

**Queue adapter** (`QueueAdapter`): the storage of a queue: memory or Redis.

**Gateway adapter** (`GatewayAdapter`): the relay that carries broadcasts between processes: memory or Redis.

## How the project works

**RFC-NNNN**: the identifier of a proposal. RFC stands for "Request for Comments". The identifier is kept because
the code refers to it in many places; in prose, write "proposal".

**Proposal**: a document written before an important piece of work, to think it through and decide. See
[proposals/](proposals/README.md).

**Decision** (`Decision NNNN`): the record of one decision, with its context, what was set aside and what follows.
Never rewritten, only replaced. See [decisions/](decisions/README.md).

**Experiment**: a measurement or prototype made to answer an open question. See [experiments/](experiments/README.md).

**Ticket**: one step of an accepted proposal, done in one commit. Deleted when the work is finished. See
[tickets/](tickets/README.md).

**Invariant**: a rule that no change may break. See [invariants.md](invariants.md).

**Open question**: something not yet decided. Lives only in the [roadmap](roadmap.md).

**Living document**: a document that describes the current state and changes with the code.

**Frozen document**: a document that records a reason or a result and is never rewritten.
