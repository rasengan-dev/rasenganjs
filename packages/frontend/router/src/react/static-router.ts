// The router of one request, on the server (RFC-0018, ticket 15): the state
// `pages()` prepared, for `<RouterProvider>`. Nothing loads and nothing moves.
import { createPath } from '../client/history.js';
import { parsePath, type Params, type To } from '../matcher/paths.js';
import {
  IDLE_BLOCKER,
  IDLE_NAVIGATION,
  type Router,
  type RouterState,
} from '../client/router.js';
import type { RouteMatch } from '../matcher/matcher.js';
import type { ReactRoute } from './route.js';

export interface StaticRouterInit {
  /** The URL of the page. */
  url: URL;
  /** The matched branch, from the root to the leaf, as `pages()` gives it. */
  matches: {
    route: { id: string };
    params: Params;
    pathname: string;
    pathnameBase: string;
  }[];
  loaderData: Record<string, unknown>;
  errors: Record<string, unknown> | null;
}

function indexRoutes(
  routes: ReactRoute[],
  index = new Map<string, ReactRoute>()
): Map<string, ReactRoute> {
  for (const route of routes) {
    index.set(route.id, route);
    if (route.children) indexRoutes(route.children, index);
  }
  return index;
}

/**
 * Creates the router that renders one page on the server. The lazy parts of
 * the matched routes must be loaded first (`preloadMatches()`).
 */
export function createStaticRouter(
  routes: ReactRoute[],
  { url, matches, loaderData, errors }: StaticRouterInit
): Router<ReactRoute> {
  const byId = indexRoutes(routes);

  const stateMatches = matches.map((match): RouteMatch<ReactRoute> => {
    const route = byId.get(match.route.id);
    if (!route) {
      throw new Error(`No route "${match.route.id}" in the route tree`);
    }
    return {
      route,
      params: match.params,
      pathname: match.pathname,
      pathnameBase: match.pathnameBase,
    };
  });

  const state: RouterState<ReactRoute> = {
    historyAction: 'POP',
    location: {
      pathname: url.pathname,
      search: url.search,
      hash: '',
      state: null,
      key: 'default',
    },
    matches: stateMatches,
    // A route with a loader and no data (a client loader that runs after
    // hydration, RFC-0020 ticket 04) renders its `Pending`, as the browser
    // does until its first load ends
    initialized: !stateMatches.some(
      ({ route }) =>
        route.loader &&
        !Object.hasOwn(loaderData, route.id) &&
        (!errors || errors[route.id] === undefined)
    ),
    loaderData,
    errors,
    navigation: IDLE_NAVIGATION,
    revalidation: 'idle',
    restoreScrollPosition: false,
    preventScrollReset: false,
    blockers: new Map(),
  };

  const browserOnly = (name: string) => () => {
    throw new Error(
      `${name} was called while rendering on the server: call it in an effect or an event handler, or redirect from the loader.`
    );
  };

  return {
    state,
    basename: '/',
    routes,
    restoresScroll: false,
    subscribe: () => () => {},
    navigate: browserOnly('navigate()'),
    revalidate: browserOnly('revalidate()'),
    enableScrollRestoration: () => () => {},
    getBlocker: () => IDLE_BLOCKER,
    deleteBlocker: () => {},
    createHref: (to: To) =>
      createPath(typeof to === 'string' ? parsePath(to) : to),
    prefetch: async () => null,
    dispose: () => {},
  };
}
