# Decision 0011: Server rendering uses Web Streams and returns a Response

|            |                                                            |
| ---------- | ---------------------------------------------------------- |
| State      | Accepted                                                   |
| Date       | 2026-08-06                                                 |
| Replaces   | None                                                       |
| Comes from | [RFC-0007](../proposals/RFC-0007-Futon-Vite8-Migration.md) |

## Context

Rendering used `renderToPipeableStream` and piped into the Node.js response object, with a timer calling `abort()`
after a delay. Neither exists outside Node.js.

## Decision

- Rendering uses `renderToReadableStream` from `react-dom/server.edge`, and returns a `Response` built with
  Futon's `streamResponse()`.
- Cancellation uses an `AbortController` with a timer, in place of the `abort()` function.
- Server rendering, data requests and API routes all return Web `Response` objects. Nothing writes to a Node.js
  response.
- Static generation builds a `Request` directly, without a fake request and response pair.

A spike on 2026-08-06 confirmed the same behavior on four points: the shell is ready, a shell error, an error after
the shell, and an abort.

## Options set aside

- **Keep the Node.js stream and convert it.** Rendering would stay tied to Node.js.

## Consequences

- The same rendering code runs on Node.js, Bun and workerd.
- `stream.allReady` resolves even when a streamed error happened. Code that waits on it for a full render (for
  example for crawlers) must not take it as a success signal.
- This is a prerequisite for React Server Components, which remain a separate future proposal.

## Revisit when

React changes its server rendering interface.
