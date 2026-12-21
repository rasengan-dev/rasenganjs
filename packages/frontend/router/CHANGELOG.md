## Unreleased

### Features

- create the package, with empty entry points: `.`, `./react`, `./client`, `./server`, `./vite`, `./turbo-stream` (RFC-0018)
- the route model and route building, moved from `rasengan`: `RouterComponent`, `defineRouter()`, `defineRoutesGroup()`, `defineStaticPaths()`, `flatRoutes()`, `normalizeSegment()`, `getPathSegments()`, `generateMetadata()` and their types; `DefaultLayout` and `isDefaultLayout()` (RFC-0018, ticket 02)
- the page matcher: `createMatcher()`, `matchRoutes()`, `matchPath()`, `generatePath()`, `resolvePath()`, `resolveTo()`, adapted from React Router 8.5.5 under its MIT license (RFC-0018, ticket 03)
