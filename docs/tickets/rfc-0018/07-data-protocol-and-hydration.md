# 07: The data protocol and hydration data in turbo-stream

|            |                                                                                   |
| ---------- | --------------------------------------------------------------------------------- |
| Depends on | 05, 06                                                                            |
| Where      | `packages/frontend/router/src/server/`, `packages/frontend/rasengan/src/entries/` |
| RFC-0018   | Section 6 (data protocol), section 7 (hydration), [Decision 0027]                 |

## Context

`pages()` answers documents. This ticket adds data requests to it, with the protocol of [Decision 0027], and moves
hydration data from plain JSON to turbo-stream, streamed with the render.

## Read before starting

- [Decision 0027].
- React Router 8.5.5: `lib/server-runtime/single-fetch.ts` (`singleFetchLoaders`, `generateSingleFetchResponse`,
  redirects) and `lib/dom/ssr/single-fetch.tsx` (`StreamTransfer`, `singleFetchUrl`).
- `handleDataRequest()`, `isDataRequest()` and `stripDataSuffix()` in `rasengan`.

## To do

- In `pages()`: `<path>.data` and `<path>/_.data`; `_routes` filtering, removed from the URL loaders see; the body
  maps route identifiers to `{ data }` or `{ error }`; redirects as 202 with `{ redirect, status, replace, reload }`
  and no `Location`; `X-Rasengan-Data: yes` on every response; `Content-Type: text/x-script`.
- Hydration: the server writes the turbo-stream of the loader data in inline scripts as React renders (escaping
  `<`, `>`, `&`, U+2028 and U+2029, with the nonce when one is set). The template of `rasengan` receives what to
  write from the router.
- In the browser, `rasengan` decodes the stream before creating React Router's browser router, and passes the result
  as `hydrationData`.
- Delete `handleDataRequest()`, `isDataRequest()` and `stripDataSuffix()` from `rasengan`.

## Out of scope

- The browser sending data requests: ticket 09.

## Finished when

- `curl` on `/<page>.data` and `/<page>.data?_routes=<id>` returns the expected turbo-stream, in development and in
  production; a redirecting loader returns 202.
- A page whose loader returns a `Date` hydrates with a `Date`; a page whose loader returns a promise streams it.

## Documentation to update

- `docs/architecture.md`, section 3.1 (data requests) and 3.3 (hydration).
- `docs/glossary.md`: "Data request".

## Commit

`feat(router): add the data protocol and stream hydration data in turbo-stream`

[Decision 0027]: ../../decisions/0027-page-data-travels-in-turbo-stream.md
