# 13: React bindings, routing components and metadata

|            |                                                                                  |
| ---------- | -------------------------------------------------------------------------------- |
| Depends on | 12                                                                               |
| Where      | `packages/frontend/router/src/react/`, `packages/frontend/rasengan/src/routing/` |
| RFC-0018   | Section 9 (components and hooks), section 12, [Decision 0029]                    |

## Context

The React layer over the engine, with the names applications already use. The routing components and the metadata
provider of `rasengan` move here.

## Read before starting

- RFC-0018, section 9, and [Decision 0029].
- React Router 8.5.5: `lib/context.ts`, `lib/hooks.tsx` (`_renderMatches`, `useOutlet`, the hooks),
  `lib/components.tsx` (`RouterProvider`, `Outlet`, `Await`, `Navigate`), `lib/dom/lib.tsx` (`Link`, `NavLink`,
  `ScrollRestoration`, `useLinkClickHandler`, `useSearchParams`).
- `routing/components/index.tsx`, `routing/components/fallback.tsx` and `routing/providers/metadata.tsx` in
  `rasengan`.

## To do

- Contexts and `RouterProvider` (`useSyncExternalStore` over the engine, transitions for navigations).
- Nested rendering of the branch with layouts, `Outlet` and outlet context, error boundaries per route.
- `Pending`: shown after a delay (choose and document the default, settable per route with `pendingDelay`);
  `loaderComponent` is the default `Pending` of its router's routes.
- Components: `Link` (`prefetch`: `none`, `intent`, `viewport`, `render`; `replace`, `state`, `reloadDocument`,
  `preventScrollReset`, modifier clicks left to the browser), `NavLink`, `Navigate`, `Outlet`,
  `ScrollRestoration`, `Await`.
- Hooks: `useLocation`, `useNavigate`, `useParams`, `useSearchParams`, `useMatch`, `useMatches`, `useHref`,
  `useResolvedPath`, `useOutletContext`, `useNavigation`, `useLoaderData`, `useRouteLoaderData`, `useRouteError`,
  `isRouteErrorResponse`, `useRevalidator`, `useBlocker`, `useBeforeUnload`.
- Move `ErrorBoundary`, `RasenganPageComponent`, `NotFoundPageComponent`, `CustomLink` (as `Link`),
  `ScrollRestoration`, the fallback and the metadata provider, with `unit/routing/components.test.tsx` and
  `unit/routing/metadata-provider.test.tsx`. Until ticket 16, `rasengan` keeps the React Router versions it uses.
- Tests with React Testing Library for each hook and component.

## Out of scope

- Switching `rasengan` to these bindings: ticket 15.

## Finished when

- Tests pass; a test application renders a nested branch, navigates, revalidates and shows `Pending` and error
  boundaries.

## Documentation to update

- The router's README: the list of exports.

## Commit

`feat(router): add the React bindings, routing components and metadata provider`

[Decision 0029]: ../../decisions/0029-route-modules-keep-rasengan-conventions.md
