# Step 1: Vision and scope

|       |                                        |
| ----- | -------------------------------------- |
| State | Draft, waiting for the author's review |
| Date  | 2026-12-18                             |

> Once accepted, this step is **frozen**: only typing mistakes are corrected. A decision that changes becomes a
> [decision record](../decisions/README.md), noted in the "Decisions" table at the end. Open questions are tracked
> in the [roadmap](../roadmap.md#open-questions). The system as it is today is described in
> [architecture.md](../architecture.md).

## The problem

A team that builds a web application with React usually assembles several tools that were not designed together:

- a React framework for the pages, with its own way to route, load data and render on the server;
- a separate backend framework for the API, often in a different style and with different conventions;
- an HTTP server that is tied to one JavaScript runtime, most of the time Node.js;
- glue code for each hosting platform, written again for every project.

Two costs follow. First, code written against Node.js objects does not run on runtimes that only speak Web standards,
such as Cloudflare Workers, so changing host often means rewriting the server layer. Second, moving between the
frontend and the backend means switching conventions, libraries and mental models, which slows down small teams the
most.

Rasengan.js started as a React framework on Vite, React Router and Express (version 1). Version 2 rebuilt it on its
own HTTP layer, Futon, so that the same rendering and request handling code runs on Node.js, Bun and workerd, and so
that the frontend framework and the server framework share one foundation.

## Who it is for

- **Developers who know React** and want a framework that takes care of routing, rendering, building and deploying,
  so they can focus on their application. The framework aims to stay approachable for people early in their career.
- **Teams that write both the frontend and the backend in TypeScript** and want one family of tools for both: the
  frontend framework for pages and light API routes, the server framework when the backend needs modules, dependency
  injection and background work.
- **Applications that must run on more than one runtime or host**: a Node.js or Bun server, Cloudflare Workers,
  Vercel or Netlify, without changing the application code.
- **The people and agents who work on the framework itself**, who are the readers of this engineering documentation.

## What Rasengan.js is

Rasengan.js is a family of packages published from one monorepo. Each layer depends only on the layers below it.

### The frontend framework (`rasengan`)

A React framework built on Vite and its own router, `@rasenganjs/router`. It offers:

- three rendering modes, chosen by configuration: rendering on the server for each request, static pages generated
  at build time, or a single-page application;
- pages defined by files (file-based routing) or by code (configuration-based routing), with layouts, loaders,
  metadata, error boundaries, a not-found page and lazy loading;
- MDX pages, through `@rasenganjs/mdx`;
- API routes under `src/app/_api/`, served by the same server as the pages;
- automatic loading of `.env` files, with only variables that start with `RASENGAN_` reaching browser code;
- a production target runtime (Node.js, Bun or workerd) chosen at build time.

### The server framework (`@rasenganjs/server`)

A backend framework for applications that outgrow API routes. It organizes code in modules made of controllers and
providers, wired together by dependency injection that matches constructor parameters by name, without decorators.
Module plugins let ecosystem packages add their own module fields (queues, WebSocket gateways). A command line tool
runs it in development and builds it for Node.js, Bun or workerd.

### Futon (`@rasenganjs/futon`)

The HTTP layer both frameworks are built on: a middleware pipeline, a router, and helpers to read requests and build
responses. It uses only Web standards (`Request`, `Response`, streams) and has no runtime dependency. It can also be
used alone, as a small HTTP library.

### The runtime platform (`@rasenganjs/runtime`)

Adapters that run a Futon application on Node.js, Bun or workerd, and give each request what the runtime provides:
environment variables, platform bindings and the execution context on workerd, and static assets.

### Around the core

- **Ecosystem packages**, each optional: data access with Drizzle ORM (`drizzle`), background jobs (`queue`),
  WebSocket gateways and their browser client (`ws`, `io`), request validation (`validators`), OpenAPI documents
  (`openapi`), and frontend helpers (`i18n`, `theme`, `image`, `kurama`, `kage-demo`, `sitemap`).
- **Deployment adapters** for Vercel, Netlify and Cloudflare Workers, and a standalone production server
  (`@rasenganjs/serve`).
- **Command line tools** to create a project (`create-rasengan`) and to generate files (`shuriken`).

## What Rasengan.js is not

- **Not a runtime and not a hosting service.** It runs on existing runtimes and deploys to existing platforms
  through adapters.
- **Not free of Node.js during development.** Production can target Node.js, Bun or workerd, but the development
  server stays on Node.js, because Vite's development middleware requires it ([Decision 0010]).
- **Not a bundler.** Vite builds every frontend application; Rasengan.js configures it and adds build steps.
- **Futon is not a networking engine.** It handles HTTP only. Real-time communication lives in the server
  framework and its ecosystem ([Decision 0001]), which does not try to reimplement Socket.IO.
- **No React Server Components today.** They are outside the scope of version 2 and would need their own proposal.
- **Not a database or an object-relational mapper.** Data access goes through Drizzle ORM, and no package bundles a
  database driver: the application supplies its own client ([Decision 0005]).
- **No decorators or reflection metadata** in the server framework. Providers are found by constructor parameter
  names. Every provider is a single instance; request-scoped providers are an open question (Q5 in the
  [roadmap](../roadmap.md#open-questions)).

## Principles

1. **Web standards first.** Rendering, data requests and API routes take a Web `Request` and return a Web
   `Response`, so the same code runs on every supported runtime ([Decision 0011], [invariants] 4 and 6).
2. **Layers depend only downward.** Futon depends on nothing in the monorepo, the runtime platform depends on Futon,
   and both frameworks depend on both.
3. **A small core and optional packages.** A feature that not every application needs lives in its own package,
   which declares the framework it integrates with as a peer dependency ([Decision 0007], [Decision 0020]).
4. **The application owns its infrastructure.** Drivers and platform clients are passed in by the application,
   never imported by a framework's core ([Decision 0005]).
5. **Mistakes fail early and clearly.** Configuration and dependency injection mistakes stop the application at
   start time, with a message that names the module and the provider, instead of failing later in production
   ([Decision 0004], [invariants] 11).
6. **Stable interfaces.** A stable package only breaks its interface in a new major version. A package that is still
   a beta may change between versions, and says so in its changelog ([invariants] 1).
7. **Conventions where they help, code where it is needed.** Files define pages and API routes by default, and
   configuration-based routing stays available for applications that need full control.
8. **The reasons travel with the code.** Important changes start as a proposal, are recorded as decisions, and are
   split into tickets before any code is written. The documentation is updated in the same commit as the code
   ([documentation guide]).

## Decisions

| Subject                         | Decisions                                         |
| ------------------------------- | ------------------------------------------------- |
| HTTP layer and runtimes         | [Decision 0010], [Decision 0011], [Decision 0019] |
| Real-time communication         | [Decision 0001]                                   |
| Dependency injection            | [Decision 0003], [Decision 0004], [Decision 0008] |
| Ecosystem packages              | [Decision 0005], [Decision 0007], [Decision 0020] |
| Environment variables           | [Decision 0015], [Decision 0016]                  |
| Pages and API routes on servers | [Decision 0012], [Decision 0013]                  |
| Published package outputs       | [Decision 0022]                                   |

[Decision 0001]: ../decisions/0001-futon-stays-http-only.md
[Decision 0003]: ../decisions/0003-modules-are-encapsulation-boundaries.md
[Decision 0004]: ../decisions/0004-every-provider-resolved-at-start.md
[Decision 0005]: ../decisions/0005-callers-supply-driver-clients.md
[Decision 0007]: ../decisions/0007-integrations-use-peer-dependencies.md
[Decision 0008]: ../decisions/0008-server-builds-keep-identifier-names.md
[Decision 0010]: ../decisions/0010-futon-replaces-express.md
[Decision 0011]: ../decisions/0011-rendering-returns-a-web-stream.md
[Decision 0012]: ../decisions/0012-one-fallback-handler-for-pages.md
[Decision 0013]: ../decisions/0013-api-routes-build-a-futon-router.md
[Decision 0015]: ../decisions/0015-environment-files-load-before-user-code.md
[Decision 0016]: ../decisions/0016-only-prefixed-variables-reach-the-browser.md
[Decision 0019]: ../decisions/0019-workerd-bindings-reach-handlers-per-request.md
[Decision 0020]: ../decisions/0020-one-core-two-entry-points.md
[Decision 0022]: ../decisions/0022-library-package-outputs.md
[invariants]: ../invariants.md
[documentation guide]: ../README.md
