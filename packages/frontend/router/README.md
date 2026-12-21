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

## License

MIT. `@rasenganjs/router/turbo-stream` vendors turbo-stream version 2 (by Jacob Ebey, MIT) from React Router's copy
(React Router 8.5.5, MIT), and parts of the matcher are adapted from React Router. Their notices are in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
