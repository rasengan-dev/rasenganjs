# 03: The matcher

|            |                                          |
| ---------- | ---------------------------------------- |
| Depends on | 02                                       |
| Where      | `packages/frontend/router/src/matcher/`  |
| RFC-0018   | Section 4 (the matcher), [Decision 0026] |

## Context

One matcher serves the server and the browser. It is pure (no React, no Node.js), and it returns a branch: every
route from the root to the leaf, with the params of each level.

## Read before starting

- RFC-0018, section 4, and "What a replacement has to carry", subsection "Matching".
- [Decision 0026].
- React Router 8.5.5, `packages/react-router/lib/router/utils.ts`: `flattenRoutes`, `rankRouteBranches`,
  `computeScore`, `matchRouteBranch`, `compilePath`, `matchPath`, `generatePath`, `resolvePath`, `resolveTo`.
- `normalizeSegment()` in the router: the syntax the matcher must accept.

## To do

- A route tree type of our own (`RouteNode` extended with `id`, `index`, `caseSensitive`, children) and
  `createMatcher(routes)`, compiled once.
- Supported syntax: static, `:name`, `:name?`, optional static segments, index routes, pathless layouts, a final
  `*` for the not-found route.
- Ranking: static 10, dynamic 3, index 2, catch-all minus 2, plus the number of segments; ties keep definition
  order between siblings only.
- `match(pathname, basename?)` returns the branch, each match with `params`, `pathname` and `pathnameBase`.
- Each segment decoded on its own; an encoded `/` stays encoded.
- `matchPath()`, `generatePath()` (with the same protections as React Router against `//` and schemes),
  `resolvePath()`, and route-relative `..` resolution.
- Adapt React Router's tests on matching, ranking and path resolution, keeping the MIT notice in the adapted files.

## Out of scope

- Using the matcher in `rasengan`: ticket 04.
- Optional segments beyond what `normalizeSegment()` produces; `[...slug]` (later, [Decision 0029]).

## Finished when

- The adapted tests pass, plus tests for Rasengan's segments (`[_locale]`, `_edit`, `(group)`).
- For every playground route tree, the matcher returns the same route as React Router's `matchRoutes()` for each of
  `getAllRoutesPath()`; a test checks it on `apps/playground/file-based-routing`.

## Documentation to update

- `docs/code-tour.md`: the matcher in the router's section.

## Commit

`feat(router): add the page matcher`

[Decision 0026]: ../../decisions/0026-pages-have-their-own-matcher.md
[Decision 0029]: ../../decisions/0029-route-modules-keep-rasengan-conventions.md
