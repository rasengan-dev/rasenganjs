# Decision 0014: Request handling can run from preloaded modules

|            |                                                                 |
| ---------- | --------------------------------------------------------------- |
| State      | Accepted                                                        |
| Date       | 2026-08-08                                                      |
| Replaces   | None                                                            |
| Comes from | [RFC-0009](../proposals/RFC-0009-Cloudflare-Workers-Adapter.md) |

## Context

The production request handler loaded the build output with dynamic `import()` of computed paths and read
`manifest.json` from disk. Cloudflare Workers have no file system at run time and cannot import a computed path: a
Worker must be a single bundled module.

## Decision

- `createRequestHandler()`, the route-matching guard, the API router middleware and `render()` accept an optional
  `modules` option holding the build artifacts already imported (entry, router, configuration, manifest, application
  and template components).
- When `modules` is given, nothing is read from disk and nothing is imported by path. When it is absent, behavior is
  unchanged.
- `@rasenganjs/cloudflare` generates a Worker entry that imports these artifacts statically and passes them in.
- Static files are served by Cloudflare Workers Assets (the `[assets]` block of `wrangler.toml`). The Worker only
  handles what is not a file. Single-page and static builds need no Worker at all.

## Options set aside

- **Serve static files from Workers KV or R2.** Workers Assets is the platform's own feature for this.
- **A separate request handler for workerd.** Two handlers would drift apart.

## Consequences

- Vercel, Netlify, `@rasenganjs/serve` and the development server are unaffected.
- The whole server bundle must fit within Cloudflare's script size limit.

## Revisit when

workerd supports importing by computed path, or a second file-system-free platform needs a different shape.
