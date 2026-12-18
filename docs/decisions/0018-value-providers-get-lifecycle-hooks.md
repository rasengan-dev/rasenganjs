# Decision 0018: Value providers get lifecycle hooks

|            |                                                                  |
| ---------- | ---------------------------------------------------------------- |
| State      | Accepted                                                         |
| Date       | 2026-08-15                                                       |
| Replaces   | None                                                             |
| Comes from | [RFC-0012](../proposals/RFC-0012-DI-Value-Provider-Lifecycle.md) |

## Context

A provider registered with `{ provide: Token, useValue: instance }` returned before the container checked whether
it was a `Provider`. Its `onInit()` and `onDestroy()` never ran, even when `instance` defined both. RFC-0003 had
promised that every declared provider gets its hooks. `@rasenganjs/drizzle` and the OpenAPI package both had to work
around the gap with module-level state, and a test described the bug as intended behavior.

## Decision

When the container resolves a `useValue` entry, it stores the value in the same cache slot used for built classes
(`entry.instance`), and if the value is an instance of `Provider`, adds it to the lifecycle list. Because the cache
slot is checked first, the value is added only once, however many times it is resolved.

Only real `Provider` instances get hooks, whether the container built them or received them.

## Options set aside

- **A separate set of resolved values.** Works, but adds a second piece of state to keep in step.
- **Detect hooks by method name instead of `instanceof Provider`.** Two eligibility rules, and a plain object with
  an `onInit` method would start getting called.
- **Add to the lifecycle list from `compile()`'s resolution pass.** Misses values resolved outside that pass.

## Consequences

- `useValue` becomes a normal way to register a prepared instance, and packages can drop their module-level
  workarounds (`@rasenganjs/openapi` did, see [Decision 0020](0020-one-core-two-entry-points.md)).
- An application that relied on hooks not running for a value provider sees them run now. Shipped as a beta patch.

## Revisit when

The container gains other provider kinds, such as factories, which will need the same rule.
