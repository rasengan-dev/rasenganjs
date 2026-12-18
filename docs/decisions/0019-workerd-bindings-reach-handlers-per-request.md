# Decision 0019: workerd bindings and the execution context reach handlers with each request

|            |                                                                              |
| ---------- | ---------------------------------------------------------------------------- |
| State      | Accepted                                                                     |
| Date       | 2026-08-15                                                                   |
| Replaces   | None                                                                         |
| Comes from | [RFC-0013](../proposals/RFC-0013-Futon-Workerd-Bindings-ExecutionContext.md) |

## Context

Cloudflare calls a Worker as `fetch(request, env, ctx)`. `env` holds the bindings (D1, R2, Workers KV, secrets) and
`ctx` holds `waitUntil()`. The workerd adapter passed only `request` to Futon, so a Futon application on workerd
could not read a single binding. `RuntimeContext.env` was typed as a map of strings, which fits a process
environment but not a database binding.

## Decision

- `WorkerdProdAdapter.fetchHandler` forwards `env` and the execution context to `Futon.fetch()`.
- Handlers read bindings from `ctx.runtime.env`, given with each request, and never from a global.
- `ctx.runtime.executionCtx?.waitUntil()` can be written once for every runtime. On Node.js and Bun the adapter
  provides a stand-in that runs the promise without delaying the response and logs a rejection.
- The adapter's `passthrough` option now defaults to `true`, so the entry file exports `{ fetch:
adapter.fetchHandler }`. The old Service Worker format cannot carry bindings.
- `Futon<Env>` takes an optional type parameter so `ctx.runtime.env` is typed everywhere. In `Context`, `Env` is the
  last type parameter, so existing three-parameter uses keep compiling.

## Options set aside

- **Hono's `{ Bindings, Variables }` shape.** It would also retype `ctx.state` and every `ctx.set`/`ctx.get` call,
  a larger change than the gap needed.
- **Make the adapter generic.** The type is already inferred from the application.
- **Keep the Service Worker format as the default and document it.** Bindings would stay unreachable by default.

## Consequences

- Routes registered through `app.group()` on the raw router do not get a typed `env`. This is a known gap.
- Code that assumed `env` values are strings needs a type check.
- A binding exists only during a request, so anything built from it, such as a database connection, cannot exist at
  start time. See question Q1 in the [roadmap](../roadmap.md).

## Revisit when

`ctx.state` needs typing too, or routes in groups need typed bindings.
