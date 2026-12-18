# Decision 0008: Server framework builds never rename identifiers

|            |                                                                                                   |
| ---------- | ------------------------------------------------------------------------------------------------- |
| State      | Accepted                                                                                          |
| Date       | 2026-07-20                                                                                        |
| Replaces   | None                                                                                              |
| Comes from | The code: commit `13b1c17` ("preserve dependency injection parameter names through minification") |

## Context

The server framework's container resolves a provider's dependencies by reading the names of its constructor
parameters from the compiled class. esbuild's `minify: true` also renames local identifiers, constructor parameters
included. A production build therefore broke every provider that relied on implicit constructor injection, with no
error at build time. A review of RFC-0003 found the problem on 2026-07-20.

## Decision

`rasengan-server build` always sets `minifyIdentifiers: false`, whatever the `minify` option says. Syntax and
whitespace minification stay on. The rule is tested by `build-di.test.ts`.

## Options set aside

- **Require an explicit list of dependencies on every provider.** It removes the convenience the container is
  built around.
- **Decorators with emitted metadata.** It needs a compiler option and a reflection library, and changes how every
  provider is written.

## Consequences

- Production bundles are somewhat larger than a fully minified build.
- A class name is part of a package's public contract. Renaming or wrapping an exported provider (such as
  `DataSource` in `@rasenganjs/drizzle`) breaks injection in other files, so such packages test the class name.
- Any other build tool used on server framework code must keep identifier names too.

## Revisit when

The container stops resolving by name.
