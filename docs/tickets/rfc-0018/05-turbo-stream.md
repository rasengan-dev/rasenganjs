# 05: turbo-stream, vendored, with our plugins

|            |                                              |
| ---------- | -------------------------------------------- |
| Depends on | 01                                           |
| Where      | `packages/frontend/router/src/turbo-stream/` |
| RFC-0018   | Section 7 (serialization), [Decision 0027]   |

## Context

Data responses and hydration data are encoded with turbo-stream version 2, vendored from React Router's copy.

## Read before starting

- [Decision 0027].
- React Router 8.5.5: `packages/react-router/vendor/turbo-stream-v2/` (about 950 lines) and the plugins in
  `lib/server-runtime/single-fetch.ts` (encode side) and `lib/dom/ssr/single-fetch.tsx` (decode side).

## To do

- Copy turbo-stream version 2 into `src/turbo-stream/vendor/`, with React Router's MIT notice and the original
  copyright.
- `encode(value, { signal, timeout, sanitizeErrors })` returning a `ReadableStream<Uint8Array>`, and
  `decode(stream)` returning the value with live promises.
- Plugins: route error responses (status, status text, data); errors replaced by "Unexpected Server Error" without
  a stack when `sanitizeErrors` is on, including rejected promises; class instances flattened to plain objects;
  anything else that cannot be encoded becomes `undefined`.
- Timeout: every pending promise is rejected after `timeout` (default 4,950 milliseconds) or when `signal` aborts.
- On decode, only an allow list of error constructors is rebuilt.
- The `Serialize<T>` type, modeled on what turbo-stream keeps (`Date`, `Map`, `Set`, `BigInt`, `URL`, `RegExp`,
  `Error`, `Promise`; functions become `undefined`).
- Tests: round trips of every supported type, streamed promises, rejected promises, sanitization, timeout, abort.

## Out of scope

- Writing the stream into HTML: ticket 07.

## Finished when

- Tests pass; `Serialize<T>` has type tests (`expectTypeOf`).
- `@rasenganjs/router/turbo-stream` exports `encode`, `decode` and `Serialize`.

## Documentation to update

- `packages/frontend/router/README.md`: the license notice for the vendored code.

## Commit

`feat(router): vendor turbo-stream with route error plugins`

[Decision 0027]: ../../decisions/0027-page-data-travels-in-turbo-stream.md
