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

## Commit

`feat(router): report loader durations in Server-Timing`

[Decision 0033]: ../../decisions/0033-the-router-reports-what-it-does.md
