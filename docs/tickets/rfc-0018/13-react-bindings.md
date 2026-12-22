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

## Differences from the plan

Recorded when the ticket was done, for follow-up.

- **No `useSyncExternalStore()`.** The ticket asks for both `useSyncExternalStore()` and transitions, which do not
  go together: React always renders an update of `useSyncExternalStore()` synchronously. `RouterProvider` keeps
  React Router's approach, `useState()` with `startTransition()`, so that a page already shown stays on screen
  while a `<Suspense>` boundary of the next one waits.
- **No React Testing Library.** It is not installed in the monorepo. The tests use React's `act()` and
  `createRoot()` in the `jsdom` environment of Vitest (what React Testing Library wraps), with helpers in
  `src/__tests__/react/render.tsx`. No dependency was added.
- **`import.meta` in the CommonJS build.** `ErrorBoundary` reads `import.meta.env.DEV` to know whether the
  application runs in development. The CommonJS output has no `import.meta`, so the build prints a warning and the
  code falls back to `process.env.NODE_ENV`. A literal `import.meta.env` is kept (declared in
  `src/import-meta.d.ts`) so that Vite and Vitest replace it.
- **The default `Pending` delay** is 300 milliseconds (`DEFAULT_PENDING_DELAY`), as [Decision 0029] asked the
  ticket to choose. On a navigation, `Pending` replaces the first route that the navigation changes; a navigation
  that changes no route (only the search) keeps the page.
- **`loaderComponent` as the default `Pending`** is carried by the compiled route tree (`CompiledRoute.pending`);
  turning compiled routes into routes of the bindings is left to ticket 15. Corrected in ticket 14:
  `defineRouter()` gave every router without a `loaderComponent` an empty one, which would have replaced the page
  with nothing after the delay of each slow navigation. Such a router now has no `Pending`, and the current page
  stays until the next one is ready.
- **Small changes in the moved components.** `MetadataProvider` no longer writes `"undefined"` as the title or the
  description of a page that has none. `ErrorBoundary`, in development without an `onError` reporter, shows the
  error instead of an empty page.
- **The engine gained** `mapRouteProperties` (a route with an `ErrorBoundary` catches errors), `createHref()` and
  `prefetch()` (used by `<Link prefetch>`).

Followed up in: ticket 15 (compiled routes and `pending`, `onError` and the error overlay, development detection in
the built package, prefetched data) and ticket 16 (the copies `rasengan` keeps).

## Commit

`feat(router): add the React bindings, routing components and metadata provider`

[Decision 0029]: ../../decisions/0029-route-modules-keep-rasengan-conventions.md
