# Decision 0007: A package that integrates with a framework declares it as a peer dependency

|            |                                                                                 |
| ---------- | ------------------------------------------------------------------------------- |
| State      | Accepted                                                                        |
| Date       | 2026-07-16                                                                      |
| Replaces   | None                                                                            |
| Comes from | The code: commit `1ed0360` ("move workspace dependencies to peer dependencies") |

## Context

When an ecosystem package listed `@rasenganjs/server` as a plain dependency, an application could end up with two
copies of the server framework: its own, and the one installed under the ecosystem package. Two copies mean two
`Provider` classes, so `instanceof Provider` fails across them, and lifecycle hooks silently stop running.

## Decision

A package that plugs into a framework (`rasengan`, `@rasenganjs/server`, `@rasenganjs/futon`) declares that
framework as a peer dependency, never as a plain dependency. The application installs the framework once, and every
integration uses that single copy.

This applies to ecosystem packages (`ws`, `queue`, `drizzle`, `openapi`, `validators`, `i18n`, `sitemap`) and to
deployment adapters (`vercel`, `netlify`, `cloudflare`, `uzubase`).

## Options set aside

- **Plain dependencies with version ranges that usually deduplicate.** Deduplication depends on the package
  manager and on the ranges, so the failure would appear on some installations and not on others.

## Consequences

- Applications must install the framework themselves, which they do anyway.
- A framework that is itself the base of the application keeps its own base as a plain dependency: the server
  framework depends on `@rasenganjs/futon` and `@rasenganjs/runtime` directly (commit `fed6eb6`), and
  `@rasenganjs/serve` depends on `@rasenganjs/futon` directly.
- The same rule applies to shared libraries that patch a module instance, such as `zod` in `@rasenganjs/openapi`.

## Revisit when

The project moves to a single package that bundles the frameworks together.
