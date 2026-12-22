# Rasengan Router

[![GitHub license](https://img.shields.io/github/license/rasengan-dev/rasenganjs)](https://github.com/rasengan-dev/rasenganjs/blob/main/LICENSE)

The router of [Rasengan.js](https://rasengan.dev): the route model, the matcher, page request handling, data loading
and the React bindings. It replaces React Router inside the `rasengan` package.

> **Work in progress.** This package is being built in steps, following
> [RFC-0018](https://github.com/rasengan-dev/rasenganjs/blob/main/docs/proposals/RFC-0018-Rasengan-Router.md). Some
> of its entry points are still empty. Applications keep importing routing from `rasengan`, which re-exports the
> router's public interface.

## Entry points

| Import path                       | What it will hold                                                 |
| --------------------------------- | ----------------------------------------------------------------- |
| `@rasenganjs/router`              | The route model, route building and the matcher                   |
| `@rasenganjs/router/react`        | The routing components, hooks and metadata                        |
| `@rasenganjs/router/client`       | The browser engine: history, navigation, loading and hydration    |
| `@rasenganjs/router/server`       | `pages()`, the page request handler built on `@rasenganjs/futon`  |
| `@rasenganjs/router/vite`         | The transform that removes server-only exports from route modules |
| `@rasenganjs/router/turbo-stream` | turbo-stream, vendored, with the plugins of the data protocol     |

## The browser engine

`createRouter()` from `@rasenganjs/router/client` runs the routing of the browser without React. It takes the
routes, a history and, in `rasengan`, the data strategy of the data protocol:

```ts
import {
  createBrowserHistory,
  createDataStrategy,
  createRouter,
  readHydrationData,
} from '@rasenganjs/router/client';

const router = createRouter({
  routes,
  history: createBrowserHistory(),
  hydrationData: readHydrationData(),
  dataStrategy: createDataStrategy(),
});

router.subscribe((state) => render(state));
await router.navigate('/docs');
```

- **Loading.** On each navigation the engine runs the loaders of the new routes, of the routes whose parameters
  changed, and of every route when the search changed or the same URL is opened again. A route can decide for
  itself with `shouldRevalidate`. `router.revalidate()` reloads the current page, or only the routes given.
- **The last navigation wins.** A new navigation aborts the one in progress; its data, errors and redirects are
  never committed.
- **Errors** go to the nearest route with an error boundary.
- **Redirects** follow the rules of the server: a path starting with `/` is kept as it is, a relative path is
  resolved against the route that redirected, other schemes are refused, and an address on another site loads a
  document.
- **Scroll.** `router.enableScrollRestoration()` saves the position of each entry; `applyScroll()` applies the
  result of a navigation to the page.
- **Blocking.** `router.getBlocker()` stops a navigation started by the application, for example to keep a form
  that is being filled. Back and forward navigations are not blocked.

### Hydration

`hydrate()` does all of this for a `RouterComponent`: it compiles the routes, loads the modules of the page being
shown, decodes the hydration data and creates the router.

```tsx
import { hydrate } from '@rasenganjs/router/client';
import { RouterProvider } from '@rasenganjs/router/react';

const router = await hydrate(AppRouter);

hydrateRoot(
  document.getElementById('root')!,
  <RouterProvider router={router} />
);
```

`static: true` reads the `.data` files of a static site instead of asking a server.

## The React bindings

`@rasenganjs/router/react` renders the engine with React. The names are React Router's, so that applications keep
their code.

```tsx
import { createBrowserRouter, RouterProvider } from '@rasenganjs/router/react';

const router = createBrowserRouter(routes, { hydrationData, dataStrategy });

createRoot(document.getElementById('root')!).render(
  <RouterProvider router={router} />
);
```

On the server, `createStaticRouter()` gives `<RouterProvider>` the result of `pages()` (the matches, the data and the
errors), and `createReactRoutes()` makes the routes from the tree of `compileRouter()`.

A route renders its `Component`, its `ErrorBoundary` when it fails, and its `Pending` while it loads: at once while
the first page waits for its data, and on a navigation after a delay of 300 milliseconds (`DEFAULT_PENDING_DELAY`),
so that fast navigations never flash a loading state. A route sets its own delay with `pendingDelay`, and
`<RouterProvider pendingDelay>` sets it for every route.

| Kind                     | Exports                                                                                                                                                                                                                                                                                                                                                         |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Routers                  | `RouterProvider`, `createBrowserRouter`, `createMemoryRouter`, `createStaticRouter`, `createReactRoutes`, `mapRouteProperties`, `DEFAULT_PENDING_DELAY`, the type `ReactRoute`                                                                                                                                                                                  |
| Components               | `Link` (`prefetch`: `none`, `intent`, `viewport`, `render`), `NavLink`, `Navigate`, `Outlet`, `Await`, `ScrollRestoration`                                                                                                                                                                                                                                      |
| Hooks                    | `useLocation`, `useNavigationType`, `useNavigate`, `useParams`, `useSearchParams`, `useMatch`, `useMatches`, `useHref`, `useResolvedPath`, `useOutlet`, `useOutletContext`, `useNavigation`, `useLoaderData`, `useRouteLoaderData`, `useRouteError`, `useRevalidator`, `useBlocker`, `useBeforeUnload`, `useAsyncValue`, `useAsyncError`, `useLinkClickHandler` |
| Helpers                  | `isRouteErrorResponse`, `createSearchParams`                                                                                                                                                                                                                                                                                                                    |
| Components of `rasengan` | `ErrorBoundary`, `RasenganPageComponent`, `NotFoundPageComponent`, `HydrationFallback`, `MetadataProvider`, `routeErrorMessage`                                                                                                                                                                                                                                 |

There is no `useFetcher`, `Form`, `useSubmit` or `useActionData`: a mutation calls its API, then
`useRevalidator().revalidate()`.

## Typed paths, links and loader data

The router reads the types of the application from one interface, `Register`, empty by default: every path, param
and route identifier is then accepted. Fill it by module augmentation, from the module the application imports:

```ts
declare module '@rasenganjs/router' {
  interface Register {
    // Each page, by its full pattern
    pages: {
      '/': { params: {} };
      '/users/:id': { params: { id: string } };
      '/blog/:year?': { params: { year?: string } };
      '/docs/*': { params: { '*': string } };
    };
    // Each route module, by route identifier
    routeModules: {
      'users/[id]': typeof import('./src/app/_routes/users/[id].page');
    };
  }
}
```

The file must be a module (one `import` or `export` is enough). Leave the not-found routes out: a `*` pattern
accepts every path.

```tsx
<Link to="/users/42" />; // accepted
<Link to="/user/42" />; // refused

href('/users/:id', { id: 42 }); // "/users/42"
href('/users/:id'); // refused: the params are missing

const { id } = useParams<'/users/:id'>(); // string
const data = useRouteLoaderData('users/[id]'); // what the loader of the module returns
```

- `<Link>`, `<NavLink>`, `<Navigate>` and the function of `useNavigate()` also accept a relative path written with its
  dots (`./edit`, `..`), and a search or a hash alone. Links accept `https:`, `mailto:`, `tel:` and `sms:` addresses.
- A value of type `string` is refused once pages are registered: build it with `href()`.
- A dynamic segment accepts any text, `/` included.
- `useLoaderData<typeof loader>()` and `PageProps<typeof loader>` give the data as it arrives in the browser: a
  `Date` stays a `Date`, a function becomes `undefined`.

With 1,000 registered pages and 1,000 links, TypeScript takes 0.34 seconds to check the file, against 0.06 seconds
with an empty `Register` (measured on 2026-12-22 on an Apple computer).

## License

MIT. `@rasenganjs/router/turbo-stream` vendors turbo-stream version 2 (by Jacob Ebey, MIT) from React Router's copy
(React Router 8.5.5, MIT), and parts of the matcher are adapted from React Router. Their notices are in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
