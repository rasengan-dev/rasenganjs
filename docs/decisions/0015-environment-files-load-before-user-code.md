# Decision 0015: Environment files are written into the process environment before any user code runs

|            |                                                                   |
| ---------- | ----------------------------------------------------------------- |
| State      | Accepted                                                          |
| Date       | 2026-08-10                                                        |
| Replaces   | None                                                              |
| Comes from | [RFC-0010](../proposals/RFC-0010-Environment-Variable-Loading.md) |

## Context

The `.env` files were parsed, but two bugs made it useless. The values only went into `app.env`, never into
`process.env`, so neither the application nor libraries such as `pg` saw them. And loading happened inside
`adapter.serve()`, after every user module had already been imported, so a module reading `process.env` at load
time got nothing. The frontend development server did not load the files at all.

## Decision

- `loadNodeEnvFiles()` and `loadBunEnvFiles()` in `@rasenganjs/runtime` also write each value into `process.env`
  (or `Bun.env`), in one place each.
- A variable already present in the real environment is never overwritten: the shell, continuous integration and
  the hosting platform always win over a file.
- Loading moves before user code on every surface. Commands that start a child process load in the parent and pass
  the environment to the child. `rasengan dev` and `rasengan build` load at the top of the command.
  `@rasenganjs/serve` already imports the application lazily, after loading.
- The existing parser is reused. No new configuration option.

## Options set aside

- **A configuration option to choose files or prefixes.** Not needed to fix the bugs, and the author decided
  against new configuration surface.
- **Expose variables to the browser here.** That is a separate rule
  ([Decision 0016](0016-only-prefixed-variables-reach-the-browser.md)).

## Consequences

- `process.env.DATABASE_URL` works the same in the application, in libraries, and at module load time.
- On workerd there is no process environment: configuration comes from bindings
  ([Decision 0019](0019-workerd-bindings-reach-handlers-per-request.md)).
- `.env` files must never be copied into a deployment bundle. This is checked by a test, not by new code.

## Revisit when

A runtime is added whose environment object cannot be written to.
