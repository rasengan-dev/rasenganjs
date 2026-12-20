# 02: Move the route model and route building into the router

|            |                                                                            |
| ---------- | -------------------------------------------------------------------------- |
| Depends on | 01                                                                         |
| Where      | `packages/frontend/rasengan/src/routing/`, `packages/frontend/router/src/` |
| RFC-0018   | Section 12 (what moves: route model and route building), plan phase 1      |

## Context

The first move changes **no behavior**: files move, `rasengan` re-exports them, and its public interface stays
identical. Doing the move apart from any change keeps the review readable.

## Read before starting

- RFC-0018, section 12.
- `packages/frontend/rasengan/src/routing/index.ts` and `src/index.ts`: what `rasengan` exports today.
- `docs/code-tour.md`, section 11.

## To do

- Move into `packages/frontend/router/src/` (root entry):
  - `routing/types.ts`, except `RouteObject`, which still extends React Router's type and stays in `rasengan` until
    the cutover (ticket 16);
  - `routing/interfaces.tsx` (`RouterComponent`);
  - `routing/utils/define-router.tsx`, `define-routes-group.tsx`, `define-static-paths.tsx`;
  - `routing/utils/flat-routes.tsx` (`flatRoutes()`, `normalizeSegment()`, `getPathSegments()`, `RouteNode`,
    `Module`);
  - `routing/utils/generate-metadata.tsx`.
- Make `rasengan` import them from `@rasenganjs/router` and re-export the same names from the same entry points.
- Make `routing/utils/flat-api-routes.ts` and `core/dynamic/index.tsx` import from the router.
- Move the matching tests of `src/__tests__/unit/routing/` (`define-router`, `define-routes-group`,
  `define-static-paths`, `flat-routes`, `flat-routes-tree`, `generate-metadata`) into the router's tests.

## Out of scope

- `generate-routes.tsx`, the components, the providers: later tickets.
- Any change of behavior or signature.

## Finished when

- The public exports of `rasengan` are unchanged (compare `dist/index.d.ts` before and after).
- The moved tests pass in the router; the other tests of `rasengan` pass; `pnpm run typecheck` is clean.
- `apps/playground/file-based-routing` builds and renders as before.

## Documentation to update

- `docs/code-tour.md`, section 2: the files that left `routing/`, and the router's own section.

## Commit

`refactor(router): move the route model and route building from rasengan`
