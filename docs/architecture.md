# Architecture

> **Living document.** The system as it is today, and what is planned. It is updated in the same commit as the code
> that makes it wrong. The reasons behind each choice live in the [decisions](decisions/README.md) and the
> [proposals](proposals/README.md).
>
> Last updated: 2026-12-10.

## 1. Overview

Rasengan.js is a family of packages for building web applications with React, published from one pnpm monorepo.
It has two frameworks that share one foundation:

- **The frontend framework** (`rasengan`): a React framework on top of Vite and React Router. It renders pages on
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
deployment adapters (Vercel, Netlify, Cloudflare, Uzubase, and a standalone production server), and the command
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
- **A routing library** (`rasengan`). It turns a `RouterComponent` (written by hand with `defineRouter()`, or built
  from files by `flatRoutes()`) into React Router routes, with layouts, loaders, metadata, error boundaries, a
  not-found page and lazy loading.
- **A server** (`rasengan/server`). `createRequestHandler()` turns a request into a rendered page, a loader's data,
  or a redirect. In development, the server is a Futon application behind Node's own HTTP server, so that Vite's
  development middleware keeps receiving real Node requests. In production, the handler is mounted by a deployment
  adapter or by `@rasenganjs/serve`.

Since version 2, the frontend framework no longer depends on Express. Rendering uses React's Web stream renderer
(`renderToReadableStream`) and always produces a `Response`. The same code can therefore run on Node.js, Bun and
workerd. The target runtime is chosen at build time by `AppConfig.runtime`.

Files under `src/app/_api/` become API routes (RFC-0008): each file exports one handler per HTTP method, written
against Futon's `Context`. They are served by the same server as the pages.

`@rasenganjs/mdx` adds MDX pages: a Vite plugin that compiles `.mdx` and `.md` files, and components to render them
(table of contents, code blocks, headings with anchors).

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

| Runtime | Development adapter                   | Production adapter   | Notes                                                                                                                             |
| ------- | ------------------------------------- | -------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Node.js | `NodeDevAdapter`                      | `NodeProdAdapter`    | Converts Node requests to Web `Request` objects and streams `Response` bodies back with backpressure. Handles WebSocket upgrades. |
| Bun     | `BunDevAdapter`                       | `BunProdAdapter`     | Uses `Bun.serve`.                                                                                                                 |
| workerd | none (`wrangler dev` plays that role) | `WorkerdProdAdapter` | Exposes a `fetch(request, environment, context)` handler. Has no file system: assets are empty.                                   |

Every adapter fills Futon's `ctx.runtime`: the environment variables and, on workerd, the platform bindings
(`ctx.runtime.env`), a handle to keep work running after the response (`ctx.runtime.executionCtx.waitUntil`), the
server information and the assets store (RFC-0013). The package also detects the current runtime and loads
`.env` files (RFC-0010).

### 2.4 The ecosystem packages

| Package                  | Role                                                                                                                    | Builds on                           |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| `@rasenganjs/drizzle`    | Drizzle ORM connections: a `DataSource` provider on the server framework, or a `drizzle()` helper on Futon alone        | Futon, server framework             |
| `@rasenganjs/queue`      | Background jobs declared in modules, with retries, delays, repeats and a dead-letter list; memory or Redis storage      | Server framework                    |
| `@rasenganjs/ws`         | WebSocket gateways declared in modules, with rooms, broadcasting, heartbeat and acknowledgements; memory or Redis relay | Server framework                    |
| `@rasenganjs/io`         | The browser client for those gateways, built on the standard `WebSocket` class                                          | None                                |
| `@rasenganjs/validators` | Request validation middleware, with a Zod adapter                                                                       | Futon                               |
| `@rasenganjs/openapi`    | OpenAPI documents and documentation pages from Futon routes                                                             | Futon, server framework, validators |
| `@rasenganjs/i18n`       | Translations, plurals and locale routing for frontend applications                                                      | Frontend framework                  |
| `@rasenganjs/sitemap`    | `sitemap.xml` generated after a frontend build                                                                          | Frontend framework                  |
| `@rasenganjs/image`      | An image component with lazy loading and placeholders                                                                   | None                                |
| `@rasenganjs/theme`      | Light, dark and system themes                                                                                           | None                                |
| `@rasenganjs/kurama`     | A small state management library                                                                                        | None                                |
| `@rasenganjs/kage-demo`  | Guided product tours                                                                                                    | None                                |

### 2.5 The deployment adapters

A frontend application passes an adapter to the `rasengan()` Vite plugin. After the build, the plugin calls the
adapter's `prepare()` to turn the build output into what the platform expects.

| Package                  | Target                             | What it produces                                                                                                          |
| ------------------------ | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `@rasenganjs/vercel`     | Vercel                             | A `.vercel/output/` folder (Build Output API version 3), with a serverless function when pages are rendered on the server |
| `@rasenganjs/netlify`    | Netlify                            | A Netlify functions folder and its configuration                                                                          |
| `@rasenganjs/cloudflare` | Cloudflare Workers                 | One bundled Worker with every build file loaded ahead of time, static assets, and a `wrangler.toml` (RFC-0009)            |
| `@rasenganjs/uzubase`    | Uzubase hosting                    | The same kind of single Worker bundle, sent to Uzubase's deployment interface                                             |
| `@rasenganjs/serve`      | Any machine running Node.js or Bun | Not an adapter: a production server (`rasengan-serve`) that serves a build folder                                         |

Vercel and Netlify are detected from their environment variables at build time. Cloudflare and Uzubase have no
such variable, so their adapters always run.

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
      → routing guard: a path that matches no route gets the not-found response
      → data request (".data" suffix or "Accept: application/json")? → run the loaders, answer JSON
      → redirect from the configuration or from a loader? → answer the redirect
      → otherwise: React Router's static handler runs the page and layout loaders,
        TemplateLayout builds the document, renderToReadableStream streams it
  → Response
```

### 3.2 A static site generated at build time

When `prerender` is set, the build adds a static generation environment. After it, `preRenderApp()` loads that
build, lists every route path (calling `generatePaths()` for dynamic segments), renders each one to an HTML file
under `static/`, and writes a `404.html` page.

### 3.3 A page hydrated in the browser

`renderApp()` resolves the router, turns it into React Router routes, loads the modules of the matched routes
ahead of time, and creates a browser router with the data the server put in the page. With server rendering it
hydrates the existing markup; as a single-page application it renders from scratch. `MetadataProvider` updates
the document head on each navigation.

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

| What                              | Where                                                                                                                                                        |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Frontend configuration            | `rasengan.config.js`, read at build time. Only the server settings and redirects reach the running application, through the `virtual:rasengan-config` module |
| Server framework configuration    | `rasengan.server.ts` or `rasengan.server.js`, read by the command line tool                                                                                  |
| Build options of a frontend build | `dist/client/assets/config.json`: rendering mode, prerendering, runtime, redirects, API settings                                                             |
| Frontend build output             | `dist/client/` (browser bundle and Vite manifest), `dist/server/` (server rendering bundle), `dist/prerender/` and `static/` (static generation)             |
| Environment variables             | `.env` files loaded by the runtime adapters. Only variables starting with `RASENGAN_` reach browser code                                                     |
| Platform bindings on workerd      | `ctx.runtime.env`, given per request                                                                                                                         |
| Server framework state            | Provider instances, one per class, for the life of the process                                                                                               |

## 6. What is planned

The [roadmap](roadmap.md) is the source of truth. In short:

- Database connections that live for one request on workerd, needed for PostgreSQL through Hyperdrive.
- Shipping the queue package (RFC-0004, fourth phase) and publishing the Drizzle package's Futon and D1 work
  (RFC-0014).
- Turning the lazy request object of the Node adapter on by default (RFC-0005).
- Request-scoped and transient providers in the server framework, deferred by RFC-0003.
