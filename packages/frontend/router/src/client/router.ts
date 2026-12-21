/*
 * The browser engine: navigation state and navigations (RFC-0018, section 8;
 * ticket 11). Adapted from React Router 8.5.5
 * (packages/react-router/lib/router/router.ts: createRouter, navigate,
 * startNavigation, completeNavigation, normalizeTo, mergeLoaderData,
 * isHashChangeOnly, getShortCircuitMatches),
 * https://github.com/remix-run/react-router
 *
 * Copyright (c) React Training LLC 2015-2019
 * Copyright (c) Remix Software Inc. 2020-2021
 * Copyright (c) Shopify Inc. 2022-2023
 *
 * Published under the MIT license. The full notice is in THIRD_PARTY_NOTICES.md,
 * at the root of this package.
 *
 * No fetchers, no actions, no forms ([Decision 0028]): only navigations, and
 * so no submission states. Loading the data of a navigation is the job of a
 * `LoadNavigation` function; until ticket 12, the engine commits without
 * loading anything.
 */

import {
  createMatcher,
  getResolveToMatches,
  type RouteMatch,
  type RouteTreeNode,
} from '../matcher/matcher.js';
import {
  invariant,
  joinPaths,
  resolveTo,
  stripBasename,
  validateNavigationTarget,
  type Path,
  type To,
} from '../matcher/paths.js';
import { RouteErrorResponse } from '../model/route-error-response.js';
import type { HydrationData } from '../hydration/global.js';
import {
  createLocation,
  createPath,
  type History,
  type HistoryAction,
  type Location,
} from './history.js';

/** The navigation in progress, or `idle`. */
export type Navigation<Route extends RouteTreeNode = RouteTreeNode> =
  | {
      state: 'idle';
      location: undefined;
      matches: undefined;
      historyAction: undefined;
    }
  | {
      state: 'loading';
      /** Where the navigation goes. */
      location: Location;
      matches: RouteMatch<Route>[];
      historyAction: HistoryAction;
    };

/** The navigation state when nothing is in progress. */
export const IDLE_NAVIGATION: Navigation<never> = Object.freeze({
  state: 'idle',
  location: undefined,
  matches: undefined,
  historyAction: undefined,
});

/** The state of the engine, as the React bindings render it. */
export interface RouterState<Route extends RouteTreeNode = RouteTreeNode> {
  /** How the current location was reached. */
  historyAction: HistoryAction;
  /** The location the page shows. */
  location: Location;
  /** The matched branch, from the root to the leaf. */
  matches: RouteMatch<Route>[];
  /** Whether the data of the first page is there. */
  initialized: boolean;
  /** The data of each route whose loader ran without throwing, by route identifier. */
  loaderData: Record<string, unknown>;
  /** The error each error boundary renders, by route identifier; `null` when nothing failed. */
  errors: Record<string, unknown> | null;
  /** The navigation in progress. */
  navigation: Navigation<Route>;
  /** A revalidation of the current page in progress (ticket 12). */
  revalidation: 'idle' | 'loading';
  /**
   * Where to scroll after the last navigation: a saved position, `false` to
   * leave the scroll as it is (the server rendered the page), `null` when
   * nothing is saved for this location (ticket 12 saves positions).
   */
  restoreScrollPosition: number | false | null;
  /** The last navigation asked to keep the scroll position (`preventScrollReset`). */
  preventScrollReset: boolean;
}

export interface RouterInit<Route extends RouteTreeNode = RouteTreeNode> {
  /** The compiled route tree. */
  routes: Route[];
  history: History;
  /** The base path of the application, `/` by default. */
  basename?: string;
  /** The outcome of the loaders of the first page, written by the server. */
  hydrationData?: HydrationData | null;
}

export interface NavigateOptions {
  /** Replace the current entry of the history instead of adding one. */
  replace?: boolean;
  /** The state to keep with the new entry of the history. */
  state?: unknown;
  /** Keep the scroll position after the navigation. */
  preventScrollReset?: boolean;
  /**
   * How a relative destination resolves: against the route tree (`route`, the
   * default: `..` goes up one route) or the URL (`path`: `..` goes up one segment).
   */
  relative?: 'route' | 'path';
  /** The route a relative destination resolves from: the leaf by default. */
  fromRouteId?: string;
}

export type RouterSubscriber<Route extends RouteTreeNode = RouteTreeNode> = (
  state: RouterState<Route>
) => void;

/** The browser engine. */
export interface Router<Route extends RouteTreeNode = RouteTreeNode> {
  readonly state: RouterState<Route>;
  readonly basename: string;
  readonly routes: Route[];
  /** Calls `subscriber` on each change of state. Returns the function that unsubscribes. */
  subscribe(subscriber: RouterSubscriber<Route>): () => void;
  /**
   * Navigates `delta` entries in the history (negative for back). Resolves
   * when the navigation is committed, or interrupted by another one.
   */
  navigate(delta: number): Promise<void>;
  /**
   * Navigates to a destination, relative to the current location and route
   * (`null` stays on the current location, search and hash included).
   * Resolves when the navigation is committed, or interrupted by another one.
   * Throws when the destination is on another site.
   */
  navigate(to: To | null, options?: NavigateOptions): Promise<void>;
  /** Stops listening to the history, aborts the navigation in progress and drops the subscribers. */
  dispose(): void;
}

/** What `LoadNavigation` is given. */
export interface LoadNavigationArgs<Route extends RouteTreeNode> {
  location: Location;
  matches: RouteMatch<Route>[];
  historyAction: HistoryAction;
  /** Aborted when another navigation starts, or the router is disposed. */
  signal: AbortSignal;
  /** The state before the navigation. */
  state: RouterState<Route>;
}

/** The data of a navigation, merged into the state at commit. */
export interface LoadedNavigation {
  loaderData: Record<string, unknown>;
  errors: Record<string, unknown> | null;
}

/**
 * Loads the data of a navigation. Returns `null` when nothing has to load:
 * the navigation is then committed at once, with no `loading` state.
 */
export type LoadNavigation<Route extends RouteTreeNode> = (
  args: LoadNavigationArgs<Route>
) => Promise<LoadedNavigation> | null;

// Ticket 11: nothing loads yet. Ticket 12 replaces this stub.
const loadNothing: LoadNavigation<RouteTreeNode> = () => null;

/** The route given the not-found error when the tree has no root route to give it. */
const SHIM_ERROR_ROUTE_ID = '__shim-error-route__';

/**
 * Creates the browser engine and starts listening to the history. Its state
 * starts at the history's location, with the hydration data of the server.
 */
export function createRouter<Route extends RouteTreeNode>(
  init: RouterInit<Route>
): Router<Route> {
  return createRouterWithLoader(init, loadNothing as LoadNavigation<Route>);
}

function createDeferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

function assertUniqueIds(routes: RouteTreeNode[], seen = new Set<string>()) {
  for (const route of routes) {
    invariant(
      !seen.has(route.id),
      `Found a route id collision on id "${route.id}". Route ids must be unique.`
    );
    seen.add(route.id);
    if (route.children) assertUniqueIds(route.children, seen);
  }
}

/**
 * `createRouter()` with the function that loads the data of each navigation.
 * Internal: ticket 12 gives the real one, the tests give their own.
 */
export function createRouterWithLoader<Route extends RouteTreeNode>(
  init: RouterInit<Route>,
  load: LoadNavigation<Route>
): Router<Route> {
  invariant(
    init.routes.length > 0,
    'You must provide a non-empty routes array to createRouter'
  );
  assertUniqueIds(init.routes);

  const { history } = init;
  const routes = init.routes;
  const matcher = createMatcher(routes);

  let basename = init.basename || '/';
  if (!basename.startsWith('/')) basename = `/${basename}`;

  const subscribers = new Set<RouterSubscriber<Route>>();

  function match(location: Path): RouteMatch<Route>[] | null {
    return matcher.match(location.pathname, basename);
  }

  // When nothing matches, the not-found error goes to the root route, so that
  // its error boundary renders it
  function notFound(pathname: string) {
    const route = (
      routes.length === 1
        ? routes[0]
        : routes.find((r) => r.index || !r.path || r.path === '/') || {
            id: SHIM_ERROR_ROUTE_ID,
          }
    ) as Route;
    return {
      matches: [{ params: {}, pathname: '', pathnameBase: '', route }],
      errors: {
        [route.id]: new RouteErrorResponse(
          404,
          'Not Found',
          `No route matches URL "${pathname}"`
        ),
      },
    };
  }

  const initialLocation = history.location;
  let initialMatches = match(initialLocation);
  let initialErrors: Record<string, unknown> | null = null;
  if (initialMatches == null) {
    const result = notFound(initialLocation.pathname);
    initialMatches = result.matches;
    initialErrors = result.errors;
  }

  let state: RouterState<Route> = {
    historyAction: history.action,
    location: initialLocation,
    matches: initialMatches,
    initialized: true,
    loaderData: init.hydrationData?.loaderData ?? {},
    errors: init.hydrationData?.errors ?? initialErrors,
    navigation: IDLE_NAVIGATION,
    revalidation: 'idle',
    // A page the server rendered is already at the right scroll position
    restoreScrollPosition: init.hydrationData != null ? false : null,
    preventScrollReset: false,
  };

  // The navigation in progress, committed by completeNavigation()
  let pendingAction: HistoryAction = 'POP';
  let pendingPreventScrollReset = false;
  // Aborts the navigation in progress: the last navigation wins
  let pendingNavigationController: AbortController | null = null;
  // Settles the promise of a back or forward navigation
  let pendingPopstateNavigation: ReturnType<typeof createDeferred> | null =
    null;

  function updateState(newState: Partial<RouterState<Route>>) {
    state = { ...state, ...newState };
    // A copy: a subscriber may unsubscribe or subscribe while being called
    [...subscribers].forEach((subscriber) => subscriber(state));
  }

  // Commits a navigation: writes the history (except on POP, where the
  // browser already moved), then the state
  function completeNavigation(
    location: Location,
    newState: Partial<
      Pick<RouterState<Route>, 'matches' | 'loaderData' | 'errors'>
    >
  ) {
    const loaderData = newState.loaderData
      ? mergeLoaderData(
          state.loaderData,
          newState.loaderData,
          newState.matches || [],
          newState.errors
        )
      : state.loaderData;

    if (pendingAction === 'PUSH') {
      history.push(location, location.state);
    } else if (pendingAction === 'REPLACE') {
      history.replace(location, location.state);
    }

    updateState({
      ...newState,
      loaderData,
      historyAction: pendingAction,
      location,
      initialized: true,
      navigation: IDLE_NAVIGATION,
      revalidation: 'idle',
      restoreScrollPosition: null,
      preventScrollReset: pendingPreventScrollReset,
    });

    pendingAction = 'POP';
    pendingPreventScrollReset = false;
    pendingPopstateNavigation?.resolve();
    pendingPopstateNavigation = null;
  }

  async function startNavigation(
    historyAction: HistoryAction,
    location: Location,
    options: { preventScrollReset?: boolean } = {}
  ): Promise<void> {
    // The last navigation wins: the one in progress is aborted, and its data,
    // if it still arrives, is ignored
    pendingNavigationController?.abort();
    pendingNavigationController = null;
    pendingAction = historyAction;
    pendingPreventScrollReset = options.preventScrollReset === true;

    const matches = match(location);

    // Only the hash changed: nothing to load
    if (
      matches &&
      state.initialized &&
      isHashChangeOnly(state.location, location)
    ) {
      completeNavigation(location, { matches });
      return;
    }

    if (!matches) {
      const result = notFound(location.pathname);
      completeNavigation(location, {
        matches: result.matches,
        loaderData: {},
        errors: result.errors,
      });
      return;
    }

    const controller = new AbortController();
    pendingNavigationController = controller;
    const loading = load({
      location,
      matches,
      historyAction,
      signal: controller.signal,
      state,
    });

    if (loading === null) {
      pendingNavigationController = null;
      completeNavigation(location, { matches, loaderData: {}, errors: null });
      return;
    }

    updateState({
      navigation: { state: 'loading', location, matches, historyAction },
    });

    const loaded = await raceAbort(loading, controller.signal);
    if (controller.signal.aborted || !loaded) return;

    pendingNavigationController = null;
    completeNavigation(location, { matches, ...loaded });
  }

  // Back and forward navigations: the browser has already moved
  const unlistenHistory = history.listen(({ location }) => {
    void startNavigation('POP', location);
  });

  function navigate(
    to: number | To | null,
    options: NavigateOptions = {}
  ): Promise<void> {
    // A back or forward navigation in progress is interrupted: its promise
    // settles now, as it will never be committed
    pendingPopstateNavigation?.resolve();
    pendingPopstateNavigation = null;

    if (typeof to === 'number') {
      const deferred = createDeferred();
      pendingPopstateNavigation = deferred;
      history.go(to);
      // The memory history moves synchronously, and may already have
      // committed and cleared the pending navigation
      return deferred.promise;
    }

    const path = normalizeTo(
      state.location,
      state.matches,
      basename,
      to,
      options.fromRouteId,
      options.relative
    );

    let nextLocation: Location = createLocation(
      state.location,
      path,
      options.state ?? null
    );
    // Encode as the browser does, so that a location pushed here and the same
    // location read on a back navigation are equal
    nextLocation = { ...nextLocation, ...history.encodeLocation(nextLocation) };

    validateNavigationTarget(
      to == null
        ? history.createHref(state.location)
        : typeof to === 'string'
          ? to
          : createPath(to),
      history.createHref(nextLocation),
      history.createURL('/')
    );

    return startNavigation(options.replace ? 'REPLACE' : 'PUSH', nextLocation, {
      preventScrollReset: options.preventScrollReset,
    });
  }

  function dispose() {
    unlistenHistory();
    subscribers.clear();
    pendingNavigationController?.abort();
    pendingNavigationController = null;
  }

  return {
    get state() {
      return state;
    },
    get basename() {
      return basename;
    },
    get routes() {
      return routes;
    },
    subscribe(subscriber) {
      subscribers.add(subscriber);
      return () => {
        subscribers.delete(subscriber);
      };
    },
    navigate: navigate as Router<Route>['navigate'],
    dispose,
  };
}

/** Resolves with the data, or with `undefined` as soon as the signal aborts. */
function raceAbort<T>(
  promise: Promise<T>,
  signal: AbortSignal
): Promise<T | undefined> {
  if (signal.aborted) return Promise.resolve(undefined);
  return new Promise<T | undefined>((resolve, reject) => {
    const onAbort = () => resolve(undefined);
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      (error) => {
        signal.removeEventListener('abort', onAbort);
        if (signal.aborted) resolve(undefined);
        else reject(error);
      }
    );
  });
}

/**
 * Resolves a destination of `navigate()` into a path on the site, base path
 * included. `null` keeps the search and the hash of the current location, `.`
 * and `""` do not.
 */
export function normalizeTo(
  location: Path,
  matches: RouteMatch[],
  basename: string,
  to: To | null,
  fromRouteId?: string,
  relative?: 'route' | 'path'
): string {
  let contextualMatches: RouteMatch[];
  if (fromRouteId) {
    // The matches down to the calling route, so that a route-relative
    // destination resolves from it
    contextualMatches = [];
    for (const routeMatch of matches) {
      contextualMatches.push(routeMatch);
      if (routeMatch.route.id === fromRouteId) break;
    }
  } else {
    contextualMatches = matches;
  }

  const path = resolveTo(
    to ? to : '.',
    getResolveToMatches(contextualMatches),
    stripBasename(location.pathname, basename) || location.pathname,
    relative === 'path'
  );

  // Without a destination, the search and the hash are kept, unlike "."
  if (to == null) {
    path.search = location.search;
    path.hash = location.hash;
  }

  if (basename !== '/') {
    // A navigation to the root gives the base path as it is written, so that
    // the application decides its trailing slash
    path.pathname =
      path.pathname === '/' ? basename : joinPaths([basename, path.pathname]);
  }

  return createPath(path);
}

/**
 * The loader data after a commit: the new data, plus the data of the matched
 * routes that did not load again, down to the route that failed.
 */
function mergeLoaderData(
  loaderData: Record<string, unknown>,
  newLoaderData: Record<string, unknown>,
  matches: RouteMatch[],
  errors: Record<string, unknown> | null | undefined
): Record<string, unknown> {
  const merged: Record<string, unknown> = { ...newLoaderData };
  for (const routeMatch of matches) {
    const id = routeMatch.route.id;
    if (!Object.hasOwn(newLoaderData, id) && Object.hasOwn(loaderData, id)) {
      merged[id] = loaderData[id];
    }
    // The routes below a failed route do not render
    if (errors && Object.hasOwn(errors, id)) break;
  }
  return merged;
}

/**
 * Whether a navigation only changes the hash. Removing the hash is not such a
 * change: the browser loads the page again.
 */
export function isHashChangeOnly(a: Path, b: Path): boolean {
  if (a.pathname !== b.pathname || a.search !== b.search) {
    return false;
  }

  if (a.hash === '') {
    // /page -> /page#hash
    return b.hash !== '';
  } else if (a.hash === b.hash) {
    // /page#hash -> /page#hash
    return true;
  } else if (b.hash !== '') {
    // /page#hash -> /page#other
    return true;
  }

  // /page#hash -> /page
  return false;
}
