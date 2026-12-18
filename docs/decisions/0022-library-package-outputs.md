# Decision 0022: Every library ships ECMAScript modules, CommonJS and type declarations, with a changelog

|            |                                                                            |
| ---------- | -------------------------------------------------------------------------- |
| State      | Accepted                                                                   |
| Date       | 2026-07-21                                                                 |
| Replaces   | None                                                                       |
| Comes from | The code: the build setup of every library package, RFC-0006 porting notes |

## Context

Applications built on the framework load packages in different ways: native ECMAScript module imports, `require()`
from older tools and test runners, and TypeScript that needs types. Releases are prepared from each package's own
changelog ([releasing](../running/releasing.md)).

## Decision

Every published library package:

- ships ECMAScript modules, CommonJS output and type declarations, described in the `exports` field of its
  `package.json`;
- keeps a `CHANGELOG.md` at its root.

Command line tools (`@rasenganjs/serve`, `@rasenganjs/shuriken`) are run, not imported, so they ship ECMAScript
modules only.

## Options set aside

- **ECMAScript modules only.** Simpler builds, but tools that still use `require()` would break.

## Consequences

- Every library has a dual build to maintain.
- Code shared at run time between the two formats must avoid module-level state that would exist twice.
- As of 2026-12-10, `@rasenganjs/openapi` and `@rasenganjs/uzubase` have no `CHANGELOG.md` yet.

## Revisit when

The tools that still need CommonJS are no longer supported by the framework.
