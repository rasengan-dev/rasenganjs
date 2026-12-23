# 01: Reproduce the gaps with tests

|            |                                                                                        |
| ---------- | -------------------------------------------------------------------------------------- |
| Depends on | None                                                                                   |
| Where      | `packages/frontend/router/src/__tests__/`, `packages/frontend/rasengan/src/__tests__/` |
| RFC-0020   | Problem                                                                                |

## Context

Each gap of RFC-0020 gets a failing test first, marked `test.fails`, so that the ticket that closes it removes the
mark. The tests describe behavior, not the code that will produce it.

## Read before starting

- RFC-0020, sections "Problem" and 1 to 5.
- `router/src/__tests__/vite/` (the transform), `router/src/__tests__/client/` (the data strategy and the engine).

## To do

- **Single-page application**: `removeServerExports()` called for a single-page application on a module that
  exports `loader` throws, with a message that names the file and says `clientLoader`, `ssr` and `prerender`.
- **Client loader on navigation**: a route module that exports `clientLoader` runs it on a client navigation, and
  no data request is sent for that route.
- **`serverLoader()`**: a client loader that calls `serverLoader()` gets the data of its route's `loader`, through
  `GET <path>.data?_routes=<id>`.
- **Hydration**: with `clientLoader.hydrate = true`, the client loader runs once after hydration; without it, it
  does not run.
- **Server module**: the client build of a module named `x.server.ts` contains none of its code, and its exported
  function throws when called.
- **Configuration-based routing**: a `Page.loader` imported from a server module is fetched through the data request
  on navigation, and gets no deprecation warning.

## Out of scope

- Making any of these tests pass.

## Finished when

- Each test above exists, fails for the reason it describes, and is marked `test.fails` with the ticket that closes
  it in a comment.
- The test suites of `@rasenganjs/router` and `rasengan` pass.

## Documentation to update

None.

## Commit

`test(router): reproduce the loader gaps of RFC-0020`
