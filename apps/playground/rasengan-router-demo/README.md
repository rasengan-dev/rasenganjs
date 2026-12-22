# rasengan-router-demo

A mission desk that runs on `@rasenganjs/router` and its server loaders (RFC-0018). Use it to check a change of the
router by hand: each page shows one behavior, and says what it should do.

```bash
pnpm run dev
```

Then the same in production, since the two go through different code:

```bash
pnpm run build
pnpm run serve
```

## How to read it

- **The flight recorder**, at the bottom, shows the state of the router, the matched routes, and each data request
  with the routes it asked for. Its "Loaders" setting makes every loader ten times faster or three times slower.
- **The stamps** under the panels show how many times the loader of a route ran, where, and for how long. A stamp
  flashes when its loader runs again.
- Everything is kept in the memory of the server: restart it to start over.

## What to try

| Path                     | Shows                                                      | Expected                                                                                         |
| ------------------------ | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `/missions/glass-bridge` | `Pending`, a streamed promise, `revalidate({ routes })`    | From a link: the skeleton after 300 ms, the page after 900, the reports 1.6 seconds later        |
| `/missions`              | Search parameters, `shouldRevalidate`                      | The list dims while it loads, and stays. With "fast", nothing flashes                            |
| `/missions/new`          | An API route, `useBlocker()`, `useBeforeUnload()`          | Leaving a half filled form asks first. Posting moves the count of the header                     |
| `/squad`                 | A nested layout with a loader, `pendingDelay`, `prefetch`  | Only the panel loads: the run of `squad/layout` does not move. A name hovered first opens faster |
| `/vault`                 | `throw redirect()`, a cookie read by a loader              | 302 to `/gate` from the address bar, 202 on `/vault.data`                                        |
| `/cargo`                 | The types turbo-stream keeps                               | Each prop arrives with its type                                                                  |
| `/trials`                | `notFound()`, `ErrorBoundary`, a rejected streamed promise | Statuses 404 and 500, the layouts stay. In production, no message of a server error              |
| `/does/not/exist`        | `notFoundComponent`                                        | Status 404                                                                                       |

Try the prefetch in Chrome: a browser without `<link rel="prefetch">`, such as one embedded in an editor, asks for the
data at the click, as without it.

## Server code stays on the server

Every page imports `src/server/`, and most have a prop named after what they import, which is how a leak would
happen. After a build, this must print nothing:

```bash
grep -rl desk-records-never-leave-the-server dist/client
```

## Types

`src/register.d.ts` fills `Register` by hand, as `rasengan typegen` will one day. Run `pnpm run typecheck` after a
change of the types of the router: a link to a path that does not exist must fail.
