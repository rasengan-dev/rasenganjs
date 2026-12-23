# 05: Single-page applications refuse server loaders

|            |                                                                                                                               |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Depends on | 01                                                                                                                            |
| Where      | `packages/frontend/router/src/vite/`, `packages/frontend/router/src/loading/`, `packages/frontend/rasengan/src/core/plugins/` |
| RFC-0020   | Section 3, [Decision 0036]                                                                                                    |

## Context

In a single-page application, an `export const loader` fails at run time with nothing pointing to the cause. It
becomes a build error, and an error of the overlay in development.

## Read before starting

- [Decision 0036], [Decision 0025] (the router knows nothing of the configuration).
- `router/src/vite/remove-server-exports.ts`.
- `rasengan/src/core/plugins/index.ts`: `removeServerExportsPlugin()`.

## To do

- `removeServerExports()` takes an option `serverLoaders: 'allowed' | 'refused'`, `'allowed'` by default. When
  refused, a route module that exports `loader` throws the message of [Decision 0036].
- `removeServerExportsPlugin()` sets it to `'refused'` when `ssr` is false and `prerender` is off.
- Check that the error reaches the overlay in `rasengan dev`, and fails `rasengan build`.
- The deprecation warning of `Page.loader` in `readRouteModule()` points to `clientLoader`.
- Remove `test.fails` from the single-page application test of ticket 01.

## Out of scope

- Loading data with client loaders in a single-page application: ticket 06.

## Finished when

- `apps/playground/file-based-routing`, switched to `ssr: false` with a page that exports `loader`, fails
  `rasengan build` with the message, and shows it in the overlay in `rasengan dev`.
- The same application with `prerender` on builds.

## Documentation to update

- `docs/architecture.md`: the transform and its option.
- `docs/code-tour.md`, section 11: a server loader in a single-page application is a build error.
- The changelog of `rasengan`: the breaking change.

## Commit

`feat(router): refuse server loaders in single-page applications`

[Decision 0025]: ../../decisions/0025-rasengan-owns-its-router.md
[Decision 0036]: ../../decisions/0036-single-page-applications-refuse-server-loaders.md
