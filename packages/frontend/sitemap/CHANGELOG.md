## Unreleased

### Changes

- list the paths of the sitemap with `compileRouter()` and `listPaths()` from `@rasenganjs/router`, now a dependency, instead of `generateRoutes()` and `getAllRoutesPath()` from `rasengan` (RFC-0018, ticket 04). The paths are the same. `rasengan` no longer exports `generateRoutes()`, so this version is needed with the next version of `rasengan`.

## 1.0.0-beta.1 (2026-08-14)

### Features

- initial release: `defineSitemapConfig()` + `rasengan-sitemap` CLI, generates `sitemap.xml` after `rasengan build` completes for `prerender` mode (RFC-0011 Phase 1)
