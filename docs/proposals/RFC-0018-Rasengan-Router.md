# RFC-0018: A router of our own (`@rasenganjs/router`)

|                   |                                                                                   |
| ----------------- | --------------------------------------------------------------------------------- |
| State             | Implemented, not released                                                         |
| Date              | 2026-12-20                                                                        |
| Replaces          | None                                                                              |
| Decision expected | Replace React Router in `rasengan` with `@rasenganjs/router`, in the phases below |

Accepted on 2026-12-21, implemented on 2026-12-22. Decisions: [Decision 0025], [Decision 0026], [Decision 0027], [Decision 0028],
[Decision 0029]. Tickets: [`tickets/rfc-0018/`](../tickets/rfc-0018/README.md).

Tracked in issue [#197]. Related: [#196] (loaders), [#195] (React Server Components).

[#195]: https://github.com/rasengan-dev/rasenganjs/issues/195
[#196]: https://github.com/rasengan-dev/rasenganjs/issues/196
[#197]: https://github.com/rasengan-dev/rasenganjs/issues/197
[Decision 0025]: ../decisions/0025-rasengan-owns-its-router.md
[Decision 0026]: ../decisions/0026-pages-have-their-own-matcher.md
[Decision 0027]: ../decisions/0027-page-data-travels-in-turbo-stream.md
[Decision 0028]: ../decisions/0028-no-fetchers-in-the-first-router.md
[Decision 0029]: ../decisions/0029-route-modules-keep-rasengan-conventions.md

## Problem

The frontend framework renders pages with React Router 8. It uses React Router in **data mode**, not in framework
mode. The surface it depends on is small:

- `createStaticHandler` and `StaticHandlerContext`, in `server/node`, `server/dev` and `pre-render`: they run the
  loaders on the server and build the context that rendering reads.
- `createBrowserRouter` and `RouterProvider`, in `entries/client/render.tsx`: the navigation engine in the browser.
  Hydration reads `window.__staticRouterHydrationData`, written as plain JSON.
- `matchRoutes`, in `match-routes-guard.ts` and `generate-routes.tsx`: the structural 404 guard and route building.
- `RouteObject`, extended in `routing/types.ts`: the route model.
- `Outlet`, `useLocation` and `useMatches`, in the routing components and the metadata provider.
- About fifteen hooks and components re-exported from `routing/index.ts` (`useNavigate`, `useParams`, `NavLink`,
  `useFetcher` and others). These are the contract with users: they import them from `rasengan`, never from
  `react-router`.

This dependency now stands in the way of several pieces of work:

1. **Two routers for one server.** Futon matches requests with its own radix tree. Pages then go through React
   Router's matcher a second time, in the fallback handler and in the `matchRoutes` guard
   ([Decision 0012]).
2. **Loaders that run on the server only** ([#196]). In data mode, loaders run in the browser on client
   navigation, and they ship in the client bundle with everything they import. Making them server only means
   working around data mode, or adopting React Router's framework mode, which brings its own Vite plugin and its
   own conventions next to ours.
3. **End-to-end types.** Types for params and loader data have to be generated around React Router's types,
   which assume React Router's route modules, not Rasengan pages.
4. **React Server Components** ([#195]). The [experiment Q10](../experiments/q10-react-server-components.md)
   works, but it relies on React Router's `unstable_` interface for React Server Components and on an internal global
   (`window.__reactRouterDataRouter`) to revalidate after a server action.
5. **The `.data` requests.** The server already answers `.data` requests, but the convention was copied from React
   Router without its protocol, and it had two bugs (production did not handle data requests, and the suffix was
   never stripped). Nothing in the browser sends these requests yet.
6. **Major versions.** Each major version of React Router (the last one was 7 to 8, in RFC-0007) is work we did not
   choose, on a schedule we do not set.
7. **Routing is spread across `rasengan`.** The route model and its building live in `routing/` (about 3,850 lines),
   but request handling for pages is split between `server/dev/handlers.tsx`, `server/dev/utils.ts`,
   `server/node/index.tsx`, `server/node/match-routes-guard.ts` and `server/node/pre-render.tsx`, and hydration
   lives in `entries/client/render.tsx`. The same work (match, run the loaders, redirect, answer data requests) is
   written twice, once for development and once for production, and the two copies already drifted apart once.

[Decision 0012]: ../decisions/0012-one-fallback-handler-for-pages.md

### What a replacement has to carry

The source of React Router 8.5.5 was read to list its responsibilities. Its `lib/` folder holds about 36,800 lines.
The file `router/router.ts` alone holds about 8,100, of which about 6,500 (with `history.ts`) are the browser
engine. Its tests hold about 96,000 lines, 41,000 of them for the engine. **The tests are the real cost**: they
cover interrupted navigations, revalidation races, redirects and blocking, and many are named after a reported
bug.

The points below are the ones a replacement must handle. They shape the proposal.

Browser engine:

- **The last navigation wins.** Each navigation aborts the previous one with an `AbortController`. Loaders are not
  stopped: their result is ignored.
- **Default revalidation rules**, in order: the option given at the call site, then the URL being reloaded, then a
  changed search string, then changed params or path for that route, then the route's `shouldRevalidate`.
- **Redirects.** A relative location is resolved against the route that redirected. A new origin, or a location
  outside the base path, reloads the whole document. `javascript:` locations and `///host` paths are rejected.
- **Browser traps.** iOS limits `pushState` to 100 calls, after which React Router falls back to
  `location.assign`. Firefox can report the origin `"null"`. A pathname must be encoded the same way on push and on
  back navigation.
- **Fetchers** are the riskiest part (about 830 lines of race handling). This proposal leaves them out.

Server and data transport:

- **A redirect in a data response is never a real 3xx.** React Router answers 202 with the target in the body;
  otherwise `fetch` would follow the redirect by itself.
- `/a/` maps to `/a/_.data`, so that routes with and without a trailing slash stay distinct. A `_routes` query
  parameter names the loaders to run.
- A marker header tells the router's own error responses apart from those of a content delivery network or a proxy.
- Errors are sanitized in production, including the errors of promises that reject after the response started.
- Streaming stops after a timeout (4,950 milliseconds) slightly shorter than React's, so rejections can still be
  sent.
- When rendering throws, the page is rendered a second time with the error; if that fails too, a plain 500 is sent.
- JSON written inline in the HTML escapes `<`, `>`, `&`, U+2028 and U+2029, and inline scripts take a nonce.

Matching:

- Each segment adds to a score: static 10, dynamic 3, dynamic with a suffix 3.5, index route 2, catch-all minus 2.
  Two routes with the same score keep their definition order only when they are siblings.
- Optional segments are expanded into several branches, at most 12.
- React Router is itself replacing this matcher with `@remix-run/route-pattern`, behind a flag.

Types:

- A `Register` interface, filled by a generated file through module augmentation, gives `href()`, params and loader
  data their types.
- `Serialize<T>` describes the wire format, not JSON: a `Date` or a `Map` keeps its type.

## Goals

- `rasengan` no longer depends on `react-router`.
- **All the routing code of `rasengan` moves into `@rasenganjs/router`**: the route model, route building, the
  routing components, page request handling, data requests and hydration. `rasengan` keeps what is about the
  application (configuration, Vite plugin, document template, rendering, development server) and calls the router.
- Pages and layouts keep their conventions: file names, `defineRouter()`, `metadata`, `generatePaths`, and the
  loader result `{ props, meta }`. Hooks keep their names.
- One matcher, written for Rasengan's segment rules, used on the server and in the browser.
- Pages are served by a Futon handler, `pages()`. Futon middleware applies to pages, and loaders receive the Futon
  context.
- Loaders declared with `export const loader` run on the server (or at build time), never in the browser
  ([#196]).
- Data travels in turbo-stream: `Date`, `Map`, `Set`, `BigInt` and promises keep their type, and promises stream.
- Types come from one generated `Register`: `href()`, `<Link to>`, params and loader data are checked.
- The design leaves room for React Server Components ([#195]) without relying on another project's unstable
  interface.

## Non-goals

- **Fetchers, actions and forms in this version.** No `useFetcher`, `Form`, `useSubmit` or `action`. Mutations go
  through API routes ([RFC-0008]), followed by a revalidation. Fetchers can come later, in their own proposal.
- **Validated search parameters** (a schema per route). Deferred until after this proposal.
- **Lazy route discovery** (React Router's "fog of war"). The browser receives the whole route manifest.
- **Blocking back and forward navigation.** `useBlocker` handles push and replace only.
- **View transitions of our own.** React's `<ViewTransition>` covers them; React Router has deprecated its own.
- **Hash history and routes declared in JSX** (`<Routes>`, `<Route>`, `useRoutes`).
- **Using the router outside Rasengan.** The package is public, but it is written for Rasengan first.
- **React Server Components themselves.** They stay in [#195]; this proposal only keeps the door open.

[RFC-0008]: RFC-0008-Api-Routes.md

## Proposal

### 1. Packages and layers

```
rasengan                       what almost every application imports
  hooks, Link, NavLink, Outlet, Await, defineLoader, PageProps, redirect, notFound, href

@rasenganjs/router             the engine
  ├─ .                         route model, defineRouter(), flatRoutes(), matcher, paths, types
  ├─ ./react                   RouterProvider, contexts, hooks, components
  ├─ ./client                  createRouter() for the browser, history
  ├─ ./server                  pages(): the Futon handler and the data protocol
  ├─ ./vite                    the transform that removes server-only exports from route modules
  └─ ./turbo-stream            encode() and decode()
```

`rasengan` re-exports the public part of `./react` and the helpers, as it re-exports React Router today. The
package lives in `packages/frontend/router`.

The dependency goes one way only: `rasengan` depends on `@rasenganjs/router`, never the reverse. The router depends
on `react` and `react-dom` (peer dependencies) and on `@rasenganjs/futon` (for `./server` only). It knows nothing of
`rasengan.config.js`, Vite or the document template; what it needs from them, it receives as arguments. Section 12
lists what moves.

### 2. Route modules

The file conventions do not change: `[id]` is a dynamic segment, `[_locale]` an optional dynamic segment, `_edit`
an optional static segment, `(group)` a group that does not appear in the path, `layout.tsx` a layout. What changes
is that a page or a layout file can export these names:

| Export             | Runs             | Role                                              |
| ------------------ | ---------------- | ------------------------------------------------- |
| `default`          | both             | The component                                     |
| `loader`           | server, or build | Removed from the client bundle                    |
| `clientLoader`     | browser          | Third phase of [#196]                             |
| `metadata`         | both             | Unchanged                                         |
| `generatePaths`    | build            | Removed from the client bundle                    |
| `headers`          | server           | Headers of the document response                  |
| `shouldRevalidate` | browser          | Overrides the default revalidation rules          |
| `ErrorBoundary`    | both             | The route's error boundary                        |
| `Pending`          | browser          | Shown while the route loads, and during hydration |

A page with a server loader:

```tsx
// src/app/_routes/users/[id].page.tsx
import {
  defineLoader,
  redirect,
  notFound,
  type PageProps,
  type Metadata,
} from 'rasengan';
import { db } from '@/server/db'; // removed from the client bundle with the loader

export const metadata: Metadata = {
  title: 'User',
  description: 'A user profile',
};

export const loader = defineLoader(async ({ params, request, context }) => {
  // `context` is the Futon context: environment, runtime, workerd bindings.
  const user = await db.user.find(params.id);
  if (!user) throw notFound();
  if (!user.active) throw redirect('/users');

  return {
    props: {
      user, // a Date stays a Date
      activity: db.activity.list(user.id), // a promise, streamed to the page
    },
    meta: { title: user.name },
  };
});

export function ErrorBoundary() {
  const error = useRouteError();
  return (
    <p>{isRouteErrorResponse(error) ? error.status : 'Something went wrong'}</p>
  );
}

export function Pending() {
  return <Spinner />;
}

export default function User({ user, activity }: PageProps<typeof loader>) {
  return (
    <>
      <h1>{user.name}</h1>
      <Suspense fallback={<Spinner />}>
        <Await resolve={activity}>
          {(items) => <ActivityList items={items} />}
        </Await>
      </Suspense>
    </>
  );
}
```

Rules:

- **The loader keeps returning `{ props, meta }`.** It may also `throw redirect(location, status?)` or
  `throw notFound()`. The `redirect` key of the result stays accepted, so that existing loaders keep working.
- **`Page.loader = ...` stays accepted**, isomorphic as today, with a deprecation warning in development. When a
  module has both `export const loader` and `Page.loader`, the build fails and names the file.
- **A Vite plugin in the client environment** removes `loader` and `generatePaths` from page and layout modules,
  then lets Vite drop the imports that became unused. This plugin is what keeps server code out of the browser
  ([#196], section 1).
- **`Pending`** replaces the router-wide `loaderComponent` route by route. `loaderComponent` stays, as the default
  `Pending` of every route of its router.
- **Route identifier.** Each route has a stable identifier: for file-based routing, the file path under `_routes/`
  without its extension (`users/[id]`, `users/layout`); for configuration-based routing, the path of the page,
  unless the page sets `id`. The identifier appears in `useRouteLoaderData(id)`, in `revalidate({ routes })` and in
  the data protocol.

### 3. Configuration-based routing

`defineRouter()` and `defineRoutesGroup()` stay the public interface. Only their output changes: a route tree of our
own (`RouteNode`) instead of React Router's `RouteObject`. `imports`, `layout`, `pages`, `loaderComponent`,
`notFoundComponent` and `useParentLayout` keep their meaning.

A server loader cannot be removed from a component property. Configuration-based routing therefore keeps
`Page.loader`, isomorphic, until [#196] settles how a server loader is declared there.

### 4. The matcher

One matcher, in `@rasenganjs/router` (no React), used by `pages()` on the server and by the browser engine.

- **Syntax**: static segments, `:name`, `:name?`, optional static segments (`edit?`), index routes, layouts without
  a path, and a catch-all for the not-found route. This is exactly what `normalizeSegment()` produces today.
- **Result**: a branch, meaning the list of matched routes from the root to the leaf, with the params of each level,
  the matched path and the base path that children resolve against.
- **Ranking**: a score per branch close to React Router's (static above dynamic above catch-all, index routes
  first), so that existing applications match the same routes. Ties are broken by definition order between
  siblings.
- **Compiled once.** The route tree is turned into a matcher at build time (server) and at startup (browser), not
  on each request.
- **Decoding**: each segment is decoded on its own; an encoded `/` stays encoded.
- **Utilities**: `matchPath()`, `generatePath()`, `resolvePath()`, and route-relative `..` for links.

React Router's tests on matching and path resolution (`matchRoutes`, `matchPath`, `generatePath`, `resolvePath`,
ranking) are adapted to run against this matcher. React Router is published under the MIT license; the adapted
tests keep its notice.

### 5. The server handler: `pages()`

`pages()` is a Futon handler. Rasengan installs it itself, as the fallback of its Futon application, in development,
in `@rasenganjs/serve` and in the deployment adapters. A custom server can install it too:

```ts
import { Futon } from 'rasengan/server';
import { pages } from '@rasenganjs/router/server';

const app = new Futon();
app.use(auth()); // Futon middleware runs before pages
app.fallback(pages({ build }));
```

It replaces at once `createStaticHandler`, the `matchRoutes` guard and the data request handler. For each request:

```
Request
  → match the path (no match: render the not-found route, status 404)
  → path ends in ".data"? → data request (section 6)
  → run the loaders of the matched branch in parallel, with { params, request, context }
      → a thrown redirect() or a result with "redirect": answer the redirect
      → a thrown notFound() or error: render the nearest ErrorBoundary, with its status
  → merge the headers() exports from the root to the leaf
  → render the document to a Web stream, with the hydration data written inline
  → Response
```

Details carried over from React Router:

- **Status codes**: the status of a thrown response wins; a thrown error gives 500; no match gives 404.
- **Errors in production** are replaced by "Unexpected Server Error", without a stack, in the hydration data and
  in streamed promises that reject.
- **A second render** when rendering throws, at the nearest error boundary; if that fails too, a plain 500.
- **HEAD requests** keep the headers and status and drop the body.
- **Redirect validation**: relative locations resolve against the route that redirected; `javascript:`, `data:` and
  similar schemes are refused; an external location must be written explicitly (with a scheme).

### 6. The data protocol

Client navigations fetch data from the server with one request per navigation:

```
GET /users/42.data?_routes=users/layout,users/[id]
```

- **URL**: the page path followed by `.data`. A path that ends in `/` becomes `/_.data` (`/a/` gives `/a/_.data`).
  `_routes` lists the route identifiers whose loaders must run; without it, every loader of the branch runs.
  `_routes` is removed before the loaders see the URL.
- **Body**: turbo-stream (section 7). It maps each route identifier to `{ data }` or `{ error }`.
- **Redirects**: status 202, never 3xx, with `{ redirect, status, replace, reload }` in the body. The `Location`
  header is removed. `reload` asks for a full document load (new origin, outside the base path).
- **Marker**: every response from `pages()` carries `X-Rasengan-Data: yes`. A response without it (a 404 or a 429
  from a content delivery network or a proxy) is handled as a plain error.
- **Only GET.** There are no actions in this version, so there is no request body and no cross-site request
  forgery check to make.
- **Static generation**: at build time, next to each HTML file, a `.data` file holds the data of every route of the
  branch. The browser then fetches it without `_routes`.

The data protocol is reachable by anyone. A loader must check authentication and permissions itself, like an API
route ([#196], section 5). The public documentation says so plainly.

### 7. Serialization: turbo-stream

Data is written with turbo-stream, both in the data protocol and in the hydration data.

- **Types kept**: `undefined`, `NaN`, infinities, `-0`, `BigInt`, `Date`, `URL`, `RegExp`, `Set`, `Map`, `Error`,
  `Symbol.for()` symbols, objects with a `null` prototype, and promises. Shared and circular references are kept.
- **Streaming**: the first line holds the data; each promise is written later, on its own line, when it settles.
- **Plugins** of our own encode route errors (status, status text, data) and sanitized errors.
- **Hydration**: the server writes the stream in inline scripts as React renders, so that a promise returned by a
  loader resolves on the client when it resolves on the server. The browser decodes it before hydrating.
- **Source**: React Router vendors turbo-stream version 2 (about 950 lines, MIT). We vendor the same code in
  `@rasenganjs/router/turbo-stream`, with its notice, rather than depend on the npm package ([Decision 0027]).

### 8. The browser engine

`createRouter()` in `@rasenganjs/router/client` holds the navigation state and talks to the history. It is a smaller
engine than React Router's, because there are no fetchers and no actions.

- **State**: location, matches, loader data, errors, navigation (`idle` or `loading`), revalidation (`idle` or
  `loading`), scroll position to restore, blockers.
- **Navigation**: resolve the target (relative paths, base path), match it, abort the previous navigation, choose
  the routes to load, fetch their data in one data request (or run their `clientLoader`), handle a redirect or an
  error, then commit: update the history, the state and the scroll.
- **Revalidation**: the default rules of React Router, without the rules that concern actions, then
  `shouldRevalidate`. `revalidate({ routes })` reloads the given routes, or every route of the current branch.
- **History**: the browser history with an index in the history state, to know how far a back or forward
  navigation went. The `pushState` limit of iOS and the `"null"` origin of Firefox are handled as React Router
  handles them.
- **Hydration**: the engine starts from the hydration data. A route whose data is missing (single-page application,
  or `clientLoader.hydrate`) shows its `Pending` component until its loader ends.
- **Code splitting**: each route module is loaded when first matched; the modules of the first page are preloaded
  by the server with `modulepreload` links.
- **Development**: when a route module changes, the engine swaps the route and keeps the current data.

React Router's tests on navigation, interruption, revalidation, redirects, scroll restoration and hydration are
adapted, as for the matcher.

### 9. Components and hooks

The names stay those of React Router, so that applications change their imports only if they import from
`react-router` directly.

Components:

```tsx
<Link to="/users/42" prefetch="intent" replace state={{ from: 'list' }} />
<Link to={href('/users/:id', { id: user.id })} />
<NavLink to="/settings" end>{({ isActive, isPending }) => 'Settings'}</NavLink>
<Navigate to="/login" replace />
<Outlet context={{ theme }} />
<ScrollRestoration />
<Await resolve={promise} errorElement={<Oops />}>{(value) => value}</Await>
```

- `prefetch` takes `"none"`, `"intent"`, `"viewport"` or `"render"`. It loads the route modules and the data of the
  target.
- `<Link to>` takes a string, checked against the generated `Register` (section 10).
- `reloadDocument`, `preventScrollReset` and route-relative links (`relative="route"`, the default) behave as in
  React Router. A click with a modifier key, or with a `target` other than `_self`, is left to the browser.

Hooks kept:

- `useLocation`, `useNavigate`, `useParams`, `useSearchParams`.
- `useMatch`, `useMatches`, `useHref`, `useResolvedPath`, `useOutletContext`.
- `useNavigation`: `idle` or `loading`, there is no `submitting` state.
- `useLoaderData<typeof loader>()` and `useRouteLoaderData(id)`.
- `useRouteError` and `isRouteErrorResponse`.
- `useRevalidator()`: `revalidate()` and `revalidate({ routes })`.
- `useBlocker`, for push and replace navigations; `useBeforeUnload`.
- Helpers: `matchPath`, `generatePath`, `href`, `redirect`, `notFound`.

Removed, announced as breaking changes: `useFetcher`, `useRoutes`, `createRoutesFromChildren` and `matchRoutes`.
`Form`, `useSubmit` and `useActionData` were never re-exported.

A mutation, without fetchers:

```tsx
const { revalidate } = useRevalidator();

async function save(body: FormData) {
  await fetch('/api/users/42', { method: 'PATCH', body });
  await revalidate({ routes: ['users/[id]'] });
}
```

### 10. Types

`rasengan typegen` writes a file that fills a `Register` interface through module augmentation:

```ts
declare module 'rasengan' {
  interface Register {
    pages: {
      '/users/:id': { params: { id: string } };
      '/:locale?': { params: { locale?: string } };
    };
    routeModules: {
      'users/[id]': typeof import('./src/app/_routes/users/[id].page');
    };
  }
}
```

- `href()` and `<Link to>` accept only paths that exist. A path with params is checked with template literal types,
  so `"/users/42"` is accepted and `"/user/42"` is not.
- `PageProps<typeof loader>` and `useLoaderData<typeof loader>()` give the props as they arrive in the browser,
  through `Serialize<T>`, modeled on turbo-stream: `Date`, `Map`, `Set`, `BigInt` and `Promise` keep their type,
  functions become `undefined`.
- `useParams()` is typed when given a route, and loose otherwise.

The generator, its watch mode in development and its speed (measured in an earlier prototype: about 80
milliseconds for 1,000 routes) are covered by the work on types that [#196] depends on. This proposal only fixes
the shape of `Register`.

### 11. Compatibility

For an application that imports only from `rasengan`:

- **No change**: file conventions, `defineRouter()`, `metadata`, `generatePaths`, the result `{ props, meta }`,
  the names of the hooks and components listed in section 9.
- **Changes in behavior**: a loader declared with `export const loader` runs on the server on client navigation.
  `Page.loader` keeps running in both places, with a warning.
- **Breaking**: the four removed exports of section 9, `generateRoutes` (section 12), and the `RouteObject` type,
  which no longer extends React Router's.

An application that imports from `react-router` directly must move its imports to `rasengan`.

### 12. Moving the routing code out of `rasengan`

Every piece of `rasengan` that decides which route answers a URL, loads its data or renders the route tree moves
into `@rasenganjs/router`. The rest stays. Files below are under `packages/frontend/rasengan/src/`.

#### What moves

Route model and route building, to `@rasenganjs/router` (the root entry, no React where possible):

- `routing/types.ts`: the types of pages, layouts, loaders, metadata and route nodes (`PageComponent`,
  `LayoutComponent`, `LoaderOptions`, `LoaderResponse`, `Metadata`, `RouteNode`, `Module`). `RouteObject`, which
  extends React Router's, is replaced by the router's own route type.
- `routing/interfaces.tsx` (`RouterComponent`), `routing/utils/define-router.tsx`,
  `routing/utils/define-routes-group.tsx` and `routing/utils/define-static-paths.tsx`.
- `routing/utils/flat-routes.tsx`: `flatRoutes()`, `normalizeSegment()` and `getPathSegments()`. `flatRoutes()`
  already receives the modules as an argument (the result of `import.meta.glob`), so it needs no Vite.
- `routing/utils/generate-routes.tsx`: today it turns a `RouterComponent` into React Router routes (837 lines).
  It is rewritten as the compilation of a `RouterComponent` into the router's route tree. `getAllRoutesPath()` and
  `preloadMatches()` move with it.
- `routing/utils/generate-metadata.tsx`: merging the metadata of a branch, from the root to the leaf.

React bindings, to `@rasenganjs/router/react`:

- `routing/components/index.tsx`: `ErrorBoundary`, `RasenganPageComponent`, `NotFoundPageComponent`, `CustomLink`
  (which becomes `Link`) and `ScrollRestoration`.
- `routing/components/fallback.tsx`.
- `routing/providers/metadata.tsx`: updating the document head on each navigation.

Request handling, to `@rasenganjs/router/server` (all of it becomes `pages()`):

- `server/dev/handlers.tsx`: `handleDocumentRequest()`, `handleDataRequest()` and `handleRedirectRequest()`.
- `server/dev/utils.ts`: `isDocumentRequest()`, `isDataRequest()`, `stripDataSuffix()`, `isRedirectResponse()`,
  `extractMetaFromRRContext()` and `extractHeadersFromRRContext()`.
- `server/node/match-routes-guard.ts`: the structural 404 guard, which becomes the first step of `pages()`.
- `server/node/index.tsx`: the routing part of `createRequestHandler()` (match, loaders, redirects, data requests).
  What is left of the function sets up the Futon application and calls `pages()`.
- `server/node/pre-render.tsx` and `server/node/utils.ts` (`filterRoutesForPrerender()`): the list of paths to
  generate and the data of each page. Writing the files to disk stays in `rasengan`.

Hydration, to `@rasenganjs/router/client`:

- `entries/client/render.tsx`: creating the browser router from the hydration data. `rasengan` keeps the entry
  file, which becomes a call to the router's `hydrate()`.

The Vite transform that removes `loader` and `generatePaths` from page and layout modules is written in
`@rasenganjs/router/vite`, as a function, because only the router knows which exports are server only. The Vite
plugin of `rasengan` calls it.

#### What stays in `rasengan`

- **The Vite plugin** (`core/plugins/index.ts`): the virtual modules, the `import.meta.glob` calls on `_routes/`
  and `_api/`, the build environments.
- **The document template** (`routing/components/template.tsx`, `entries/server/index.tsx`): `Head`, `Body` and
  `Script`. The router gives the template what it must write: hydration data, `modulepreload` links, metadata. The
  template file moves out of `routing/`, since it is not routing.
- **Rendering** (`server/node/rendering.ts`, `entries/server/entry.server.tsx`): turning a React tree into a Web
  stream. `pages()` receives the render function as an option.
- **The development server and its module runner** (`server/dev/server.ts`, `server/dev/module-runner.ts`):
  reloading routes on each request in development, then calling `pages()`.
- **Redirects from the configuration** (`isStaticRedirectFromConfig()`): they become a Futon middleware placed
  before `pages()`.
- **The development error overlay** (`routing/error-overlay/`): development tooling, not routing. It moves out of
  `routing/` and plugs into the router's error boundaries.
- **API routes** (`routing/utils/flat-api-routes.ts`): they build a Futon router, not a page tree. The file stays,
  moves out of `routing/`, and imports `normalizeSegment()` from the router so that both conventions cannot drift
  apart ([Decision 0025]).
- **`dynamicLoad()`** (`core/dynamic/index.tsx`): it stays, and imports `Module` and `RouteNode` from the router.

When the migration ends, the `routing/` folder of `rasengan` no longer exists.

#### Public interface and ecosystem packages

- `rasengan` keeps exporting what it exports today (`defineRouter`, `flatRoutes`, `RouterComponent`,
  `PageComponent`, `Metadata`, the hooks), by re-exporting it from the router. Applications see no change in their
  imports.
- `generateRoutes` is removed from the public interface: it returns React Router routes, which no longer exist. The
  router exports a function that compiles a `RouterComponent` into its route tree instead.
- `@rasenganjs/sitemap` (`src/collect-routes.ts`) uses `generateRoutes` and `getAllRoutesPath`. It moves to the
  router's function, in the same phase.
- `@rasenganjs/i18n` uses `useLocation`, `useNavigate` and `useParams` from `rasengan`. It needs no change.
- The fixture of `@rasenganjs/serve` mentions a bundled copy of `react-router` in a test; the test is updated at
  the cutover.

#### Tests

The tests of `rasengan` that cover routing move with the code they test, under `src/__tests__/`:

- the whole `unit/routing/` folder (`define-router`, `define-routes-group`, `define-static-paths`, `flat-routes`,
  `flat-routes-tree`, `generate-metadata`, `metadata-provider`, `components`), except `flat-api-routes`, which
  stays with API routes;
- `integration/generate-routes.test.ts` and `integration/generate-routes-advanced.test.ts`;
- `unit/server/match-routes-guard.test.ts`, and the routing part of `integration/dev-handlers.test.tsx` and
  `unit/server/dev-utils.test.ts`.

Tests that use React Router's types are rewritten against the router's interface.

## Options set aside

- **Keep React Router and work around it.** The server loaders of [#196] can be done with a `dataStrategy`, and the
  first phase below does exactly that. Long term, types, the data protocol and React Server Components would keep
  depending on another project's internals and unstable interface.
- **Move to React Router's framework mode.** It brings its own Vite plugin, its own route configuration and its
  own entry files, next to Rasengan's. Rasengan would become a layer over another framework.
- **Use `@remix-run/route-pattern` as the matcher.** It is a good trie, but it is at version 0.22, React Router
  itself still keeps it behind a flag, and our segment rules are simple enough to compile ourselves. The matcher is
  also the piece the server and the browser share, so we want to own it.
- **JSON instead of turbo-stream.** A `Date` would become a string, the types would need a JSON-shaped
  `Serialize<T>`, and streaming promises would need a second format later.
- **Fetchers and actions in this version.** They hold most of React Router's race conditions. API routes and
  `revalidate({ routes })` cover mutations until a separate proposal.
- **Write the new router inside `rasengan`**, in its `routing/` folder, without a new package. Fewer packages, but
  the routing code would stay mixed with the application code, the server would keep two copies of request
  handling, and the ecosystem packages could not depend on the router without depending on the whole framework.
- **A new hook interface, in the style of TanStack Router** (`useParams({ from })`, `<Link to params>`). Better
  types, but every application would have to be rewritten. Template literal types on string paths give most of
  the safety without the rewrite.

## Risks and open questions

Risks:

- **The browser engine is the hard part.** Interruptions, redirects during a navigation, scroll restoration and
  hydration each have years of bug fixes behind them in React Router. Adapting its tests is the main protection;
  running both engines against the same tests during the second phase is the second.
- **Ecosystem libraries** that read React Router's context (breadcrumbs, analytics, some component libraries)
  stop working. The public documentation lists the ones we know.
- **Streaming hydration data** must stay in step with React's streaming render; a mistake leaks a promise that
  never resolves in the browser.
- **Moving the code while it is in use.** `rasengan` is released; each move must keep its public exports
  identical. Moving files first, without changing behavior, then changing them, keeps each step reviewable.
- **The size of the work.** The phases are ordered so that each one ships something useful on its own.

Questions answered at acceptance (2026-12-21):

1. **Share the matcher with Futon?** No. The router has its own matcher, Futon keeps its radix tree; a common core
   can be considered later ([Decision 0026]).
2. **Route identifiers in configuration-based routing**: the path of the page, unless the page sets `id`
   ([Decision 0026]).
3. **turbo-stream**: vendored from React Router's copy, with its notice ([Decision 0027]).
4. **`Pending` timing**: shown after a short delay, with a default value and a setting per route
   ([Decision 0029]).
5. **The catch-all segment** (`[...slug]`): later, outside this proposal. The matcher supports a catch-all for the
   not-found route only ([Decision 0029]).
6. **`Page.loader`**: deprecated with a warning in development, removed in the next major version of `rasengan`
   ([Decision 0029]).
7. **API routes**: `flat-api-routes.ts` stays in `rasengan` and imports `normalizeSegment()` from the router
   ([Decision 0025]).

## Plan

The phases follow [#196] where they meet it.

1. **Move the route model.** Create `@rasenganjs/router` and move into it, without changing behavior, the route
   model and route building of section 12 (`types.ts`, `defineRouter()`, `flatRoutes()`, `generate-metadata.tsx`)
   with their tests. `rasengan` re-exports them; its public interface does not change.
2. **Matcher and route tree.** The matcher, the compilation of a `RouterComponent` into the router's route tree,
   and the adapted matching tests. `rasengan` uses them for the 404 guard and for route building; React Router
   still renders. `@rasenganjs/sitemap` moves to the new compilation function.
3. **Server.** `pages()` on Futon replaces the request handling listed in section 12, in development and in
   production: one implementation instead of two. The data protocol, turbo-stream, `export const loader` and the
   Vite transform that removes it from the client. React Router's browser router stays, with a `dataStrategy` that
   sends one data request per navigation. This phase delivers the first phase of [#196].
4. **Static generation.** The list of paths and the data of each page come from the router; `.data` files are
   written at build time next to the HTML files.
5. **Browser engine and React bindings**, behind a setting in the application configuration. The routing
   components, the metadata provider and hydration move to the router. The same tests run against both engines.
6. **Cutover.** The new engine becomes the default, `react-router` leaves the dependencies of `rasengan`, the
   `routing/` folder of `rasengan` is gone, the removed exports are announced, and the public documentation is
   updated.
7. **After this proposal**: `clientLoader` (third phase of [#196]), validated search parameters, React Server
   Components ([#195]), fetchers if they are still wanted.

The work is finished when:

- `react-router` is no longer a dependency of `rasengan`, and `rasengan` has no `routing/` folder left.
- Page requests are handled by `pages()` alone, in development, in production and during static generation.
- Every playground under `apps/playground/` works in development and in production, in server rendering, static
  generation and single-page application modes.
- The adapted tests and the existing tests of `rasengan` pass, and `pnpm run typecheck` is clean.
- A loader declared with `export const loader` is absent from the client build and runs on the server on client
  navigation.
- The size of the client bundle of a reference playground is measured before and after, and is not larger.
