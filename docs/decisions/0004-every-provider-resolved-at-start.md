# Decision 0004: Every declared provider is resolved at start time

|            |                                                                         |
| ---------- | ----------------------------------------------------------------------- |
| State      | Accepted                                                                |
| Date       | 2026-07-13                                                              |
| Replaces   | None                                                                    |
| Comes from | [RFC-0003](../proposals/RFC-0003-Module-Scoped-Dependency-Injection.md) |

## Context

The container built a provider only the first time something injected it. Two problems followed. A provider that
nothing injects, such as a scheduler or a connection warm-up, never had its `onInit()` called. And a mistyped
parameter name or a visibility error stayed hidden until the first request that reached it.

## Decision

`compile()` gains a resolution pass. After registration and after module plugins run, every declared provider is
built, in module order, then the `onInit()` hooks run. On shutdown, `onDestroy()` hooks run in the reverse order of
resolution.

Providers are resolved after module plugins, so a provider that injects a gateway sees `gateway.server` already set
by `@rasenganjs/ws` when its `onInit()` runs.

## Options set aside

- **Keep lazy construction.** Applications that want lazy construction are optimizing the wrong layer: heavy work
  belongs in `onInit()`, not in constructors.

## Consequences

- Every wiring mistake fails before the first request.
- `onInit()` runs for every provider, including ones nothing injects.
- Start time grows with the number of providers.
- On workerd, an isolate can disappear without warning, so `onDestroy()` may never run there. See question Q2 in
  the [roadmap](../roadmap.md).
- `compile()` does not wait for the `onInit()` hooks before serving. See question Q3 in the
  [roadmap](../roadmap.md).

## Revisit when

The framework adds request-scoped providers, which cannot be built at start time.
