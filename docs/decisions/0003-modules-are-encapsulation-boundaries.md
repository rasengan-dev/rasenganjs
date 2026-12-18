# Decision 0003: Modules are encapsulation boundaries for dependency injection

|            |                                                                         |
| ---------- | ----------------------------------------------------------------------- |
| State      | Accepted                                                                |
| Date       | 2026-07-13                                                              |
| Replaces   | None                                                                    |
| Comes from | [RFC-0003](../proposals/RFC-0003-Module-Scoped-Dependency-Injection.md) |

## Context

Before this decision, `imports` in a module definition had no effect on injection. Any provider could inject any
other provider of the application, and two classes with the same name in two modules collided. The module syntax
promised boundaries the container did not enforce.

## Decision

A provider is private to its module. Code declared in module `M` can resolve a token only when it is:

1. declared in the `providers` of `M`, or
2. listed in the `exports` of a module that `M` imports, or
3. listed in the `exports` of a module marked `global: true`.

A provider's own constructor dependencies resolve in the scope of the module that owns it, not the module that
first asked for it. One instance per provider class is shared by everything that can see it.

Any other case fails at start time with a message that names the provider, the module, and the fix (add the
export, or add the import). Exporting a token the module does not declare is also a start-time error.

## Options set aside

- **A compatibility flag that keeps the old behavior.** The package was in beta, the error messages name the exact
  fix, and migration is mechanical.
- **Enforcement at compile time.** Resolution is by name, so the strongest check available without decorators or
  code generation is at start time, which [Decision 0004](0004-every-provider-resolved-at-start.md) makes certain.

## Consequences

- This was a breaking change for applications that injected across modules without imports.
- Same-named classes in sibling modules stop colliding.
- Configuration and logging modules are marked `global: true` to stay convenient.

## Revisit when

The framework adopts decorators or code generation that could check visibility before the program runs.
