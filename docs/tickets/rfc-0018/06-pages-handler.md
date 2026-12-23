# 06: `pages()`, one handler for page requests

|            |                                                                                  |
| ---------- | -------------------------------------------------------------------------------- |
| Depends on | 04                                                                               |
| Where      | `packages/frontend/router/src/server/`, `packages/frontend/rasengan/src/server/` |
| RFC-0018   | Section 5 (the server handler), section 12 (request handling), plan phase 3      |

## Context

Page request handling is written twice in `rasengan`, for development (`server/dev/handlers.tsx`) and for
production (`server/node/index.tsx`). This ticket replaces both with one Futon handler, `pages()`, still rendering
with React Router's static handler underneath, so that the next tickets change one place only.

## Read before starting

- RFC-0018, section 5, and "What a replacement has to carry", subsection "Server and data transport".
- `server/dev/handlers.tsx`, `server/dev/utils.ts`, `server/node/index.tsx`, `server/node/match-routes-guard.ts`.
- [Decision 0012] and [Decision 0011].

## To do

- `pages({ build, render })` in `@rasenganjs/router/server`, a Futon handler. `render` is the function of
  `rasengan` that turns a React tree into a Web stream; the router does not import it.
- Steps: match (no match: not-found route, 404); run the loaders of the branch; redirects (thrown `redirect()` or
  the `redirect` key); errors to the nearest error boundary with their status; `headers()` merged from the root to
  the leaf; render; a second render at the boundary if rendering throws, then a plain 500.
- `redirect()` and `notFound()` helpers, exported from the root entry and re-exported by `rasengan`.
- Production sanitization of errors, HEAD requests, redirect validation (relative to the route, refused schemes,
  explicit external targets only).
- In `rasengan`: the development server and `createRequestHandler()` both call `pages()`. Redirects from the
  configuration become a Futon middleware before it. Delete `handleDocumentRequest()`, `handleRedirectRequest()`,
  `isDocumentRequest()`, `isRedirectResponse()`, `extractMetaFromRRContext()`, `extractHeadersFromRRContext()` and
  the guard, now part of `pages()`.
- Move the routing part of `integration/dev-handlers.test.tsx`, `unit/server/dev-utils.test.ts` and
  `unit/server/match-routes-guard.test.ts` to the router.

## Out of scope

- Data requests: ticket 07. Server-only loaders: ticket 08.

## Finished when

- Every playground answers the same status, headers and HTML as before, in development and in production
  (checked by requests on the main pages, a redirect, a loader that throws, a missing page).
- No page request goes through code outside `pages()`.

## Documentation to update

- `docs/architecture.md`, section 3.1 (a page rendered on the server).
- `docs/code-tour.md`: `server/dev/` and `server/node/`.

## Commit

`feat(router): serve pages with one Futon handler in development and production`

[Decision 0011]: ../../decisions/0011-rendering-returns-a-web-stream.md
[Decision 0012]: ../../decisions/0012-one-fallback-handler-for-pages.md
