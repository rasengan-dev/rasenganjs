# Decision 0009: HTTP speed work changes no public interface, and the lazy request stays behind a flag

|            |                                                                |
| ---------- | -------------------------------------------------------------- |
| State      | Accepted                                                       |
| Date       | 2026-07-21                                                     |
| Replaces   | None                                                           |
| Comes from | [RFC-0005](../proposals/RFC-0005-HTTP-Hot-Path-Performance.md) |

## Context

On Node.js, Futon served about 0.6 times the requests per second of Hono for simple GET requests, while it was
equal on Bun and equal for JSON bodies. The measurements located the cost in three places: building a full
`Request` for every request, pumping response streams chunk by chunk, and rebuilding the middleware chain on every
request.

## Decision

- Fix the three costs without changing any public interface: cache the composed chain in Futon, add a direct
  response path in the Node.js adapter, stop buffering request bodies ahead of time.
- The lazy `Request` (a light object that becomes a real `Request` only when its headers or body are read) is kept
  behind the `RASENGAN_LAZY_REQUEST=1` environment variable, for GET and HEAD requests only.
- The lazy object must stay an `instanceof Request`. Code that passes it to the `Request` constructor first calls
  `materializeRequest()`.
- The `bench/http` suite is the acceptance test: every change must improve the numbers and keep Bun unchanged.

## Options set aside

- **Use `@hono/node-server` as Futon's Node.js bridge.** A dependency on a competitor's internals, tied to its
  release pace, and of no use for the Bun and workerd adapters.
- **A native binding layer (uWebSockets.js).** License and prebuilt-binary friction, out of proportion to the gap.
- **Do nothing.** The 0.6 figure is what benchmark articles would quote, and the gap was incidental.

## Consequences

- Simple GET requests went from about 0.6 to about 0.8 times Hono with the flag on.
- Two code paths exist for GET requests until the flag becomes the default.

## Revisit when

The flag has run through one beta cycle without problems: making it the default is question Q4 in the
[roadmap](../roadmap.md).
