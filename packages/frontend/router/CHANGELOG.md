## Unreleased

### Features

- create the package, with empty entry points: `.`, `./react`, `./client`, `./server`, `./vite`, `./turbo-stream` (RFC-0018)
- the route model and route building, moved from `rasengan`: `RouterComponent`, `defineRouter()`, `defineRoutesGroup()`, `defineStaticPaths()`, `flatRoutes()`, `normalizeSegment()`, `getPathSegments()`, `generateMetadata()` and their types; `DefaultLayout` and `isDefaultLayout()` (RFC-0018, ticket 02)
- the page matcher: `createMatcher()`, `matchRoutes()`, `matchPath()`, `generatePath()`, `resolvePath()`, `resolveTo()`, adapted from React Router 8.5.5 under its MIT license (RFC-0018, ticket 03)
- `compileRouter()`: the route tree of a `RouterComponent`, with stable route identifiers; `listPaths()` and `preloadMatches()`, moved from `rasengan`; the optional `id` of a page (RFC-0018, ticket 04)
- `@rasenganjs/router/turbo-stream`: `encode()` and `decode()`, turbo-stream version 2 vendored from React Router 8.5.5 under its MIT license, with plugins for route error responses, error sanitization and class instances, and a time limit on pending promises; the `Serialize<T>` type; `RouteErrorResponse` and `isRouteErrorResponse()` (RFC-0018, ticket 05)
- `pages()` in `@rasenganjs/router/server`: the Futon handler of page requests (match, loaders in parallel, redirects checked, errors at the nearest error boundary with their status, sanitized by default, `headers` merged from the root to the leaf, HEAD requests, a second render when rendering throws); `redirect()`, `notFound()`, `isRedirectResponse()`, `loadRouteData()` and `mergeLoaderMetadata()`, moved from `rasengan`; the `headers` of layouts and pages (RFC-0018, ticket 06)
