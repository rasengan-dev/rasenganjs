# Code tour

> **Living document.** **How** the code is organized and who calls whom. The **why** lives in the
> [design steps](design/README.md), the [decisions](decisions/README.md) and the [proposals](proposals/README.md).
> The system as a whole is described in [architecture.md](architecture.md).
>
> Last updated: 2026-12-10.

## 1. The repository at a glance

Legend: ✅ published as stable · 🚧 published as a beta or below version 1 · ⬜ planned.

```
rasenganjs/
├── packages/
│   ├── framework/
│   │   ├── ✅ rasengan              the frontend framework: Vite plugin, routing, server rendering, command line
│   │   ├── ✅ rasengan-server       the server framework (@rasenganjs/server): modules, controllers, providers
│   │   ├── ✅ futon                 the HTTP layer (@rasenganjs/futon): middleware, router, request, response
│   │   └── ✅ mdx                   MDX pages and their components (@rasenganjs/mdx)
│   ├── platform/
│   │   └── ✅ runtime               runtime adapters (@rasenganjs/runtime): Node.js, Bun, workerd
│   ├── ecosystem/
│   │   ├── 🚧 drizzle               database connections through Drizzle ORM
│   │   ├── 🚧 queue                 background jobs
│   │   ├── 🚧 ws                    WebSocket gateways
│   │   ├── 🚧 io                    browser client for the gateways
│   │   ├── 🚧 validators            request validation
│   │   ├── 🚧 openapi               OpenAPI documents and documentation pages
│   │   ├── 🚧 sitemap               sitemap generation after a frontend build
│   │   ├── ✅ i18n                  internationalization
│   │   ├── ✅ image                 image component
│   │   ├── ✅ theme                 light, dark and system themes
│   │   ├── ✅ kurama                state management
│   │   └── ✅ kage-demo             guided product tours
│   ├── deploy/
│   │   ├── ✅ serve                 production server for a frontend build (rasengan-serve)
│   │   ├── ✅ vercel                Vercel adapter
│   │   ├── ✅ netlify               Netlify adapter
│   │   ├── 🚧 cloudflare            Cloudflare Workers adapter
│   │   └── 🚧 uzubase               Uzubase hosting adapter
│   └── cli/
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
└── .github/workflows/              publishing, release notes, pull request title checks
```

Every package follows the same shape: `src/` with the source, tests next to it in `src/__tests__/`, `tsup` to build
ECMAScript modules and CommonJS output with type declarations into `dist/`, `vitest` for tests, and a
`CHANGELOG.md`.

## 2. The frontend framework

`packages/framework/rasengan/src/`:

| Folder or file                   | What it holds                                                                                                                                                                                                                        |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `index.ts`                       | The main export: the routing utilities and `defineConfig`                                                                                                                                                                            |
| `plugin.ts`                      | The `rasengan/plugin` export: the `rasengan()` Vite plugin, `Adapters`, the default plugin list                                                                                                                                      |
| `server.ts`                      | The `rasengan/server` export: `createRequestHandler`, the routing guard, the API router middleware, and the whole Futon interface re-exported so applications do not depend on Futon directly                                        |
| `client.ts`                      | The `rasengan/client` export: `renderApp()`                                                                                                                                                                                          |
| `cli/`                           | The `rasengan dev` and `rasengan build` commands. Both start a child Node process on a file from `dist/`                                                                                                                             |
| `core/config/`                   | `defineConfig()`, the `AppConfig` type, module loading for server rendering, and `vite/defaults.ts`, which builds the full Vite configuration with its three environments                                                            |
| `core/plugins/index.ts`          | The Vite plugins: configuration, file-based router, file-based API routes, build information, Windows path fix, and the main `rasengan()` plugin that runs after the build                                                           |
| `core/dynamic/`                  | `dynamicLoad()` and `lazyLoadPage()` for code splitting                                                                                                                                                                              |
| `routing/interfaces.tsx`         | `RouterComponent`, the class every router is made of                                                                                                                                                                                 |
| `routing/utils/`                 | `defineRouter()`, `defineRoutesGroup()`, `defineStaticPaths()`, `flatRoutes()` (pages from files), `flatApiRoutes()` (API routes from files), `generateRoutes()` (`RouterComponent` to React Router routes) and `generateMetadata()` |
| `routing/components/`            | The document template (`HeadComponent`, `BodyComponent`, `ScriptComponent`), the page wrapper, the error boundary, the not-found page, links, scroll restoration                                                                     |
| `routing/providers/metadata.tsx` | Updates the document head on each client navigation                                                                                                                                                                                  |
| `routing/error-overlay/`         | The error overlay shown in development                                                                                                                                                                                               |
| `entries/client/render.tsx`      | `renderApp()`: hydration or first render in the browser                                                                                                                                                                              |
| `entries/server/`                | `TemplateLayout` (the full HTML document), `render()` (streaming or static), the error page                                                                                                                                          |
| `server/dev/`                    | The development server: Node HTTP server, Vite middleware, Futon application, request handlers                                                                                                                                       |
| `server/node/`                   | Production: `createRequestHandler()`, the routing guard, the API router middleware, static generation (`pre-render.tsx`), rendering to a stream                                                                                      |
| `server/build/`                  | Build options and the manifest reader that finds the assets of a page                                                                                                                                                                |
| `server/runtime/`                | Detection of the deployment platform from environment variables                                                                                                                                                                      |
| `scripts/`                       | `build-command.js`, run by `rasengan build`, and the generation of the `package.json` shipped with a build                                                                                                                           |

`generate-routes.tsx` (about 840 lines) is the heart of the frontend framework: every page, layout, loader, metadata
and error boundary goes through it.

## 3. The server framework

### 3.1 Futon

`packages/framework/futon/src/`:

| Folder                      | What it holds                                                                                                                                               |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/`                      | The `Futon` class: `use()`, routes, `notFound()`, `fallback()`, `onError()`, lifecycle hooks, `fetch()`                                                     |
| `context/`                  | `Context` and `RuntimeContext`: the request, parameters, state, runtime information                                                                         |
| `router/`                   | The router and its radix tree                                                                                                                               |
| `middlewares/`              | Body parsing, body size limit, compression, cross-origin headers, logging, request identifiers, basic and bearer authentication, static files, file uploads |
| `request/`, `response/`     | Helpers to read bodies and cookies, and to build responses (`json`, `html`, `redirect`, streams, cookies)                                                   |
| `hooks/`, `errors/`, `env/` | Request hooks, HTTP errors, environment variable access                                                                                                     |
| `adapters/`                 | Bridges to Express and to a plain Web `fetch` handler                                                                                                       |
| `upload/disk.ts`            | Disk storage for uploads, a separate export so the core never imports `node:fs`                                                                             |

### 3.2 `@rasenganjs/server`

`packages/framework/rasengan-server/src/`:

| Folder or file           | What it holds                                                                                                  |
| ------------------------ | -------------------------------------------------------------------------------------------------------------- |
| `bootstrap.ts`           | `bootstrap()`: creates the application, runs the user callback, compiles, starts the adapter, handles shutdown |
| `server/app.ts`          | `ServerApp`: registration of modules, plugins, middleware and WebSocket routes, and `compile()`                |
| `server/module.ts`       | `defineModule()` and `ModuleConfig`                                                                            |
| `di/`                    | `Container` (scopes, resolution by name, lifecycle) and the `Provider` base class                              |
| `controller/`, `router/` | The `Controller` base class and its router                                                                     |
| `plugin/`                | The `ModulePlugin` interface                                                                                   |
| `websocket/`             | The WebSocket route registry read by the Node adapter                                                          |
| `adapter/`               | Chooses the runtime adapter                                                                                    |
| `config/`                | `defineConfig()` and the configuration holder                                                                  |
| `cli.ts`, `cli/`         | The `rasengan-server` command: `dev`, `build`, `start`                                                         |

`server/app.ts` and `di/container.ts` (about 770 and 490 lines) hold most of the logic.

## 4. The runtime platform

`packages/platform/runtime/src/`:

| Folder or file                | What it holds                                                                                                                                        |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `types.ts`                    | `RuntimeAdapter`, `ServeOptions`, `Assets`                                                                                                           |
| `env.ts`, `detect.ts`         | `.env` parsing, file names per mode, runtime detection                                                                                               |
| `adapters/node/`              | Node server, request conversion (including the lazy request of RFC-0005), response writing, WebSocket upgrades, file watcher, `.env` loading, assets |
| `adapters/bun/`               | The same for Bun                                                                                                                                     |
| `adapters/workerd/`           | The workerd production adapter                                                                                                                       |
| `adapters/wait-until-stub.ts` | The `waitUntil()` used outside workerd: it runs the work and logs failures                                                                           |
| `websocket/`                  | The runtime-independent WebSocket types                                                                                                              |

## 5. The ecosystem packages

The packages that extend the server framework (`drizzle`, `queue`, `ws`, `openapi`) follow one pattern: a module
or a module plugin in `src/server/` or `src/plugin.ts`, the core logic beside it, and storage or driver adapters
in `src/adapters/` or `src/drivers/`, each behind its own export path so the core never imports a driver.
`drizzle` and `openapi` also export a Futon-only entry point (`/futon`) that needs no server framework.

## 6. The deployment adapters

Each adapter is mostly one `index.ts` that exports `configure()`, returning `{ name, prepare }`. `prepare()` reads
the build output and writes the platform's folder. `cloudflare` and `uzubase` also generate a Worker entry and
bundle it with esbuild. `serve` is a command line program (`cli.ts`) built on Futon and the Node or Bun production
adapter.

## 7. The command line tools

`create-rasengan` (`src/main.ts`) asks its questions with Commander and consola, then clones a template from
`rasenganjs-starter` with a sparse checkout (`src/scripts/`). The list of templates and repository addresses is in
`src/constants/index.ts`.

## 8. The applications and examples

`apps/playground/` holds one small application per feature or runtime (API routes, file-based routing,
internationalization, WebSockets, Cloudflare, Bun, Node, workerd for the server framework, a full chat
application). They depend on the workspace packages, so a change can be tried right away with `pnpm run dev`.

## 9. Tests and benchmarks

- Unit and integration tests are in each package, run with `vitest` from the package folder.
- `vitest.workspace.ts` at the root still lists `packages/platform/rasengan-runtime`, a folder that no longer
  exists. Running `pnpm test` at the root therefore does not cover the repository.
- `e2e/` has a Playwright configuration but no specification.
- `bench/` compares the router and the HTTP layer against other frameworks; results are kept in
  `bench/http/results-*.json`.

## 10. Weak points

- **No continuous integration for tests.** The workflows publish and write release notes; nothing runs the type
  checks or the tests on a pull request.
- **Dependency injection reads constructor parameter names.** It relies on `Function.prototype.toString()`, so
  any tool that renames identifiers breaks it. The server framework's build turns renaming off; another bundler
  would not.
- **Some packages have no tests**: `mdx`, `sitemap`, `image`, `theme`, `kurama`, `kage-demo`, `cloudflare`,
  `uzubase`, `shuriken`.
- **Database connections on workerd** are kept for the whole life of the isolate, which is wrong for socket
  connections such as PostgreSQL through Hyperdrive (see the [roadmap](roadmap.md)).
- **The statuses written inside several proposals are out of date**: some say "Draft" although the code exists.
- **Root documents overlap**: `CLAUDE.md` and `AGENTS.md` repeat a large part of the architecture, and parts of it
  describe version 1 (Express).
