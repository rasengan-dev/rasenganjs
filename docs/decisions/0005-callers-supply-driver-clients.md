# Decision 0005: Ecosystem packages never bundle a driver, the caller supplies the client

|            |                                                                                                                                                                                                    |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| State      | Accepted                                                                                                                                                                                           |
| Date       | 2026-07-14                                                                                                                                                                                         |
| Replaces   | None                                                                                                                                                                                               |
| Comes from | [RFC-0004](../proposals/RFC-0004-Background-Job-Queues.md), [RFC-0006](../proposals/RFC-0006-Drizzle-ORM-Integration.md), [RFC-0014](../proposals/RFC-0014-Drizzle-Futon-Native-And-D1-Adapter.md) |

## Context

The queue package needed Redis, and no Redis client package works the same on Node.js, Bun and Deno. The database
package needed drivers (`pg`, Cloudflare D1) that only some applications use. Bundling a client would pick a runtime
for the user and pull code they never call.

## Decision

- An ecosystem package types its storage against a small structural interface of the calls it actually makes (for
  example `RedisLike`, about eight commands), and the application passes in the client it prefers.
- A driver's client package is an optional peer dependency. When a package has several drivers, each one lives
  behind its own export path (`@rasenganjs/drizzle/drivers/d1`). When it has one, the package describes the client with its own
  structural type and never imports it (the queue's Redis adapter).
- The core of the package is written only against its adapter interface and never imports a driver.
- Worker loops use only portable primitives (`setTimeout`, `Promise`, `crypto.randomUUID`). `node:child_process`,
  `node:worker_threads` and `process.on(...)` are forbidden; shutdown goes through `app.onDestroy()`.

## Options set aside

- **Depend on `ioredis` or `pg` directly.** It ties the package to one runtime and installs code applications may
  not need.
- **Implement every Drizzle driver now.** Fifteen or more adapters, most impossible to test without infrastructure
  nobody would run. The interface proves the design; drivers are added when someone needs them.

## Consequences

- The same worker runs unchanged on Node.js, Bun and Deno.
- Applications write one extra line to create and pass the client.
- The package owns its protocol (the Redis queue is hand-written Lua scripts), so correctness under load is the
  package's responsibility. See [Decision 0021](0021-queue-workers-reserve-only-what-they-can-run.md).

## Revisit when

A single client package becomes reliable on every supported runtime.
