# Developing

> **Living document.** How to install the repository, build it, test it and try a change. Updated in the same commit
> as any change to a command, a port, a variable or a service to start.
>
> Last updated: 2026-12-10.

## Requirements

- Node.js 22.12.0 or later.
- pnpm 10. The repository refuses any other package manager (`npx only-allow pnpm` runs before every install).
- Bun, only to try the Bun adapters.
- Wrangler, only to try the workerd adapter or the Cloudflare deployment adapter.

## Install

```bash
git clone https://github.com/rasengan-dev/rasenganjs.git
cd rasenganjs
pnpm install
```

pnpm links the workspace packages together: a playground uses the local source of every package it depends on, with
no `npm link`.

## Build

```bash
pnpm run build
```

This runs `scripts/build.ts`, which builds every package under `packages/`. A single package builds from its own
folder with `pnpm run build`. Most packages build with `tsup` into `dist/`. A playground uses a package's `dist/`
folder, so rebuild the package after changing it.

## Check the types and run the tests

Run the tests from the package folder:

```bash
cd packages/framework/futon
pnpm run test
```

The packages with the largest test suites are `rasengan`, `futon`, `rasengan-server`, `runtime`, `serve` (which
builds a real application under `__tests__/fixture` and starts the production server against it), `queue`, `ws`
and `openapi`.

The root `pnpm test` does not cover the repository yet: `vitest.workspace.ts` lists a folder that no longer exists
(see the [roadmap](../roadmap.md)). No continuous integration runs the tests either, so run them yourself before
opening a pull request.

## Try a change in a playground

Each folder under `apps/playground/` is a small application for one feature or one runtime:

| Playground                                                                         | Shows                                                                                        |
| ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `file-based-routing`                                                               | Pages, layouts and loaders from files, the main test bed of the frontend framework           |
| `api-routes-demo`                                                                  | API routes under `src/app/_api/`                                                             |
| `rasengan-i18n-demo`                                                               | Internationalization                                                                         |
| `rasengan-cloudflare-demo`                                                         | The Cloudflare deployment adapter                                                            |
| `rasengan-server-demo`                                                             | The server framework, with WebSocket gateways                                                |
| `rasengan-server-workerd`                                                          | The server framework built for workerd                                                       |
| `rasengan-chat-demo`                                                               | A full application: a server framework backend and a frontend, talking through `ws` and `io` |
| `rasengan-runtime-demo`, `rasengan-runtime-node-demo`, `rasengan-runtime-bun-demo` | Futon on each runtime adapter                                                                |

```bash
cd apps/playground/file-based-routing
pnpm run dev
```

The frontend development server listens on port 5320 by default.

To test a production build of a frontend application, build it, then serve it:

```bash
pnpm run build
pnpm run serve
```

The `serve` script of each frontend playground runs `rasengan-serve` on the build folder.

Always check a rendering change in a production build, not only in development: the two go through different code
(Vite's server module runner in development, a real bundle in production).

## Run the documentation site

```bash
cd apps/docs-v2
pnpm run dev
```

## Commits

Commits follow the Conventional Commits format (`type(scope): description`). Pull request titles are checked
against it by `.github/workflows/semantic-pull-request.yml`.
