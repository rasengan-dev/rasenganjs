# Decision 0030: `rasengan` records, `@rasenganjs/devtools` shows

|            |                                                                                     |
| ---------- | ----------------------------------------------------------------------------------- |
| State      | Accepted                                                                            |
| Date       | 2026-12-22                                                                          |
| Replaces   | The point of [Decision 0025](0025-rasengan-owns-its-router.md) on the error overlay |
| Comes from | [RFC-0019](../proposals/RFC-0019-Devtools.md)                                       |

## Context

The error overlay of `rasengan` mixes two things: catching errors, and showing them. Developer tools need a larger
interface (a button, a panel, a popup) that reads more than errors. [Decision 0025] keeps the development error overlay
in `rasengan`.

## Decision

- A new package, `@rasenganjs/devtools` (`packages/frontend/devtools`), holds the whole interface: the button, the
  panel and the error popup. The overlay of `rasengan` is removed.
- `rasengan` records errors and events in a **bridge**, an object on `globalThis` under
  `Symbol.for('rasengan.devtools')`, which has no interface and does not use React.
- `ErrorBoundaryFallback` and the production error screen stay in `rasengan`.
- `rasengan` depends on `@rasenganjs/devtools`, which depends on `@rasenganjs/router`. The devtools never import
  `rasengan`: they read the bridge, whose type they export.
- The rest of [Decision 0025] does not change.

## Options set aside

- **Grow the overlay inside `rasengan`.** Recording and showing would stay mixed, and each fix of the interface would
  need a release of the framework.
- **A plugin for TanStack Devtools, or a dock in Vite DevTools.** The button and the popup would not be ours. The
  bridge leaves both possible later.
- **A browser extension.** It cannot show an error to a person who has not installed it.

## Consequences

- One more package to publish. A production server installs it, but never loads it.
- The shape of the bridge is a contract between two packages: it carries a version number.

## Revisit when

An ecosystem package needs a panel of its own: a public plugin interface then needs a proposal.

[Decision 0025]: 0025-rasengan-owns-its-router.md
