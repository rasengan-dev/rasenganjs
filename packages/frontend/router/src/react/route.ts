import type { ComponentType } from 'react';
import {
  createBrowserHistory,
  createMemoryHistory,
} from '../client/history.js';
import type { InitialEntry } from '../client/history.js';
import {
  createRouter,
  type ClientRoute,
  type Router,
  type RouterInit,
} from '../client/router.js';

/**
 * A route as the React bindings render it: a route of the browser engine,
 * with its components ([Decision 0029]: `ErrorBoundary` and `Pending` are
 * exports of a route module).
 */
export interface ReactRoute extends ClientRoute {
  children?: ReactRoute[];
  /** What the route renders. Without it, the route renders its child route. */
  Component?: ComponentType | null;
  /** Renders the errors of the route's loader and of the routes below it. */
  ErrorBoundary?: ComponentType | null;
  /**
   * Shown while the route loads: after `pendingDelay` on a navigation, and at
   * once while the first page waits for its data. The router-wide
   * `loaderComponent` of `rasengan` is the default `Pending` of its routes.
   */
  Pending?: ComponentType | null;
  /** Milliseconds before `Pending` shows on a navigation; the router's delay by default. */
  pendingDelay?: number;
  /** Anything the application keeps with the route, given by `useMatches()`. */
  handle?: unknown;
}

/**
 * What the engine reads from a route of the React bindings: a route with an
 * `ErrorBoundary` catches the errors below it. Give it to `createRouter()`
 * as `mapRouteProperties`.
 */
export function mapRouteProperties(route: ReactRoute): Partial<ReactRoute> {
  return route.ErrorBoundary ? { hasErrorBoundary: true } : {};
}

type ReactRouterOptions = Omit<
  RouterInit<ReactRoute>,
  'routes' | 'history' | 'mapRouteProperties'
>;

/** Creates the engine on the browser's history, for routes of the React bindings. */
export function createBrowserRouter(
  routes: ReactRoute[],
  options: ReactRouterOptions = {}
): Router<ReactRoute> {
  return createRouter({
    ...options,
    routes,
    history: createBrowserHistory({ window: options.window }),
    mapRouteProperties,
  });
}

/** Creates the engine on a history in memory: for tests, and outside a browser. */
export function createMemoryRouter(
  routes: ReactRoute[],
  options: ReactRouterOptions & {
    initialEntries?: InitialEntry[];
    initialIndex?: number;
  } = {}
): Router<ReactRoute> {
  const { initialEntries, initialIndex, ...rest } = options;
  return createRouter({
    ...rest,
    routes,
    history: createMemoryHistory({ initialEntries, initialIndex }),
    mapRouteProperties,
  });
}
