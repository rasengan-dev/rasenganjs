# Decision 0016: Only environment variables that start with `RASENGAN_` reach browser code

|            |                                                                                             |
| ---------- | ------------------------------------------------------------------------------------------- |
| State      | Accepted                                                                                    |
| Date       | Version 1, before 2026-06-28                                                                |
| Replaces   | None                                                                                        |
| Comes from | The code: `envPrefix: 'RASENGAN_'` in `core/config/vite/defaults.ts`, confirmed by RFC-0010 |

## Context

Vite replaces `import.meta.env` references in client code with the values of environment variables at build time.
Any variable it exposes ends up in a JavaScript file that anyone can download. Secrets (database addresses, keys)
live in the same environment as public settings.

## Decision

The frontend framework sets Vite's `envPrefix` to `RASENGAN_`. Only variables whose name starts with `RASENGAN_` are
exposed to browser code. Every other variable stays on the server. Users cannot change this through `vite` in
`rasengan.config.js`: `envPrefix` is a reserved key.

## Options set aside

- **Vite's default `VITE_` prefix.** It would tie the application's variable names to the build tool.
- **A configurable prefix.** One more way to expose a secret by mistake, for no clear need.

## Consequences

- A variable meant for the browser must be renamed with the prefix.
- A secret is exposed only if someone names it with the prefix on purpose.

## Revisit when

The framework changes build tool, or users show a real need for a second public prefix.
