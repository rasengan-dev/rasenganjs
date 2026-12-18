# Decision 0001: Futon stays HTTP only, real-time lives in the server framework

|            |                                                                              |
| ---------- | ---------------------------------------------------------------------------- |
| State      | Accepted                                                                     |
| Date       | 2026-07-08                                                                   |
| Replaces   | None                                                                         |
| Comes from | [RFC-0001](../proposals/RFC-0001-Runtime-Agnostic-WebSocket-Architecture.md) |

## Context

The server framework needed WebSockets on Node.js, Bun, Deno and workerd. Each runtime opens a WebSocket in its own
way: an HTTP upgrade event on Node.js, `server.upgrade()` on Bun, `Deno.upgradeWebSocket()` on Deno and a
`WebSocketPair` on workerd. A WebSocket also has a different life than a request: after the upgrade, the connection
stays open and carries messages.

Futon's job ends when a `Response` is produced. Adding long-lived connections to it would change what Futon is.

## Decision

- Futon handles requests, routing, middleware and HTTP semantics, and nothing else. It never knows about WebSockets.
- The server framework owns a WebSocket registry next to its HTTP registry, and exposes `app.websocket(path, { open,
message, close })`.
- Each runtime adapter performs the native upgrade internally and translates it into one internal WebSocket
  abstraction. No public `onUpgrade()` is exposed.
- Socket.IO is an optional ecosystem integration (`@rasenganjs/io`), built on top of this layer. It is supported on
  Node.js and Bun, and never shapes the core.

## Options set aside

- **Build real-time around Socket.IO.** It would tie the architecture to one protocol and to runtimes that can run it.
- **Put WebSockets inside Futon.** It would turn an HTTP engine into a networking engine.
- **Expose each runtime's upgrade primitive.** Applications would become runtime-specific again.

## Consequences

- The same gateway code runs on every runtime the adapters support.
- Every new runtime adapter has to implement the upgrade translation.
- Other real-time features (server-sent events, subscriptions, presence) can reuse the same registry.
- Socket.IO is not guaranteed on workerd.

## Revisit when

A runtime offers WebSockets in a way the internal abstraction cannot express, or Futon itself has to serve
long-lived connections.
