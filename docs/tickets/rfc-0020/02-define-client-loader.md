# 02: `defineClientLoader()` and the `clientLoader` export

|            |                                                                                                                           |
| ---------- | ------------------------------------------------------------------------------------------------------------------------- |
| Depends on | 01                                                                                                                        |
| Where      | `packages/frontend/router/src/model/`, `packages/frontend/router/src/loading/`, `packages/frontend/rasengan/src/index.ts` |
| RFC-0020   | Section 2, [Decision 0035]                                                                                                |

## Context

The model of a client loader: how it is declared, what it receives, what it returns, and how the router reads it
from a route module. Nothing runs it yet.

## Read before starting

- [Decision 0035].
- `router/src/model/loader.ts`: `defineLoader()`, `LoaderArgs`, `PageProps`.
- `router/src/loading/route-module.ts`: `readRouteModule()`.
- `router/src/turbo-stream/serialize.ts`: `Serialize<T>`.

## To do

- `ClientLoaderArgs<L>`: `params`, `request`, and `serverLoader()` typed as `Promise<Serialize<result of L>>` when
  `L` is given; absent otherwise.
- `defineClientLoader<L>()`: returns the function as it is, like `defineLoader()`. With `L`, it requires the result
  to be assignable to the serialized result of `L`. It accepts a `hydrate` property.
- `PageProps<typeof clientLoader>` works like `PageProps<typeof loader>`.
- `readRouteModule()` returns `clientLoader` (the export, then `Page.clientLoader`) in `RouteModuleParts`.
- `rasengan` re-exports `defineClientLoader` and `ClientLoaderArgs`.
- Type tests in `router/type-tests/`: a mismatched shape is an error, `serverLoader` is absent without `L`.

## Out of scope

- Running the client loader: ticket 03.
- Params typed by pattern: ticket 10.

## Finished when

- The type tests pass, and `pnpm run typecheck` is clean.
- `readRouteModule()` has unit tests for the export and for the property.

## Documentation to update

- `docs/glossary.md`: "Client loader".

## Commit

`feat(router): declare client loaders`

[Decision 0035]: ../../decisions/0035-client-loaders-run-in-the-browser.md
