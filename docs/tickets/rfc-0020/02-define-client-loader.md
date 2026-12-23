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

## Differences from the plan

Recorded when the ticket was done, for follow-up.

- **The type tests are in `src/__tests__/loading/loader-types.test.ts`**, next to those of `defineLoader()`, not in
  `router/type-tests/`: `tsc --noEmit` checks them there, and `type-tests/` holds the tests that need a registered
  `Register`.
- **The public types are `ClientLoader` and `ClientLoaderArgs`.** The engine already has a `ClientLoaderFunction`
  (the loader of a route in the browser, exported from `@rasenganjs/router/client`); the new names follow `Loader`
  and `LoaderArgs`.
- **`AnyClientLoader`** (not exported from the package) is the type the router reads from a module or a component,
  before it knows its types. `LayoutComponent` and `PageComponent` gain `clientLoader?: AnyClientLoader`, for
  ticket 08.
- **With a server loader, the client loader must also return the keys that become `undefined`** through
  turbo-stream (a function in the props): returning the result of `serverLoader()`, or spreading it, gives them.
- **A module with both a `clientLoader` export and `<Component>.clientLoader`** uses the export, without an error.
  Unlike two loaders, neither is deprecated, so the export simply wins.

## Commit

`feat(router): declare client loaders`

[Decision 0035]: ../../decisions/0035-client-loaders-run-in-the-browser.md
