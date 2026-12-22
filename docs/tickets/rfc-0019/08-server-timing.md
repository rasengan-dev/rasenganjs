# 08: Loader durations from the server

|            |                                                                                      |
| ---------- | ------------------------------------------------------------------------------------ |
| Depends on | None                                                                                 |
| Where      | `packages/frontend/router/src/server/`, `packages/frontend/rasengan/src/server/dev/` |
| RFC-0019   | Section 4, [Decision 0033]                                                           |

## Context

The browser cannot know how long a loader took on the server. `pages()` says it in a standard header, in development.

## Read before starting

- [Decision 0033].
- `packages/frontend/router/src/server/pages.ts`: `runBranch()`, `runLoader()`, `mergeHeaders()`, `dataFrom()` and
  `documentFrom()`.

## To do

- A `timing` option on `pages()`, off by default. When it is on, measure each loader, without the time to load its
  module.
- Write `Server-Timing: loader;desc="<route identifier, percent-encoded>";dur=<milliseconds>` on documents and data
  responses, redirects (202) included. Add to a `Server-Timing` header set by the application, do not replace it.
- The not-found route and routes without a loader are left out.
- Turn it on in the development server.

## Out of scope

- Reading it: ticket 11.
- Durations of promises that stream.

## Finished when

- `curl -I` on a page and on its `.data` shows one entry per loader, in development only.
- A test checks an identifier with brackets and with characters outside Latin, and that nothing is written when the
  option is off.

## Documentation to update

- `docs/architecture.md`, on page requests.
- `CHANGELOG.md` of `@rasenganjs/router`.

## Differences from the plan

Recorded when the ticket was done, for follow-up.

- **The durations have one decimal** (`dur=700.3`), measured with `performance.now()`.
- **A loader that throws is measured too**, and so is a loader that answers a redirect: the time was spent all the
  same.
- **Routes that `_routes` leaves out have no entry**: their loader did not run.
- **`desc` is percent-encoded with `encodeURIComponent()`**: `squad/[name]` gives `squad%2F%5Bname%5D`. The devtools
  decode it with `decodeURIComponent()`.
- **The `rasengan` changelog** says that development responses carry the header.

Checks:

- Router tests: `server-timing.test.ts` (an identifier with brackets, with quotes, with characters outside Latin;
  documents, data, a loader that throws, redirects as 302 and as 202, routes without a loader, the not-found route,
  `_routes`, a `Server-Timing` set by a route, nothing when the option is off). 828 tests pass.
- `curl -I` on the development server of `rasengan-router-demo`: `/squad/Kaede` and `/squad/Kaede.data` give
  `layout`, `squad%2Flayout` and `squad%2F%5Bname%5D` (about 700 milliseconds, the delay of the demo);
  `/trials/loader.data` (500), `/vault` (302) and `/vault.data` (202) have their entries too.
- Production leaves the option off: neither `createRequestHandler()` nor `preRenderApp()` passes it.

## Commit

`feat(router): report loader durations in Server-Timing`

[Decision 0033]: ../../decisions/0033-the-router-reports-what-it-does.md
