/*
 * The browser engine (RFC-0018, section 8; tickets 11 and 12): navigation
 * state, navigations, loading, revalidation, redirects, scroll positions,
 * blocking and hydration. Adapted from React Router 8.5.5
 * (packages/react-router/lib/router/router.ts: createRouter, navigate,
 * revalidate, startNavigation, handleLoaders, completeNavigation,
 * startRedirectNavigation, getMatchesToLoad, shouldRevalidateLoader,
 * isNewLoader, isNewRouteInstance, getRouteHydrationStatus,
 * processRouteLoaderData, mergeLoaderData, findNearestBoundary, the blocker and
 * scroll restoration functions, normalizeTo, isHashChangeOnly,
 * getShortCircuitMatches), https://github.com/remix-run/react-router
 *
 * Copyright (c) React Training LLC 2015-2019
 * Copyright (c) Remix Software Inc. 2020-2021
 * Copyright (c) Shopify Inc. 2022-2023
 *
 * Published under the MIT license. The full notice is in THIRD_PARTY_NOTICES.md,
 * at the root of this package.
 *
 * No fetchers, no actions, no forms ([Decision 0028]): only navigations, and
 * so no submission states. Back and forward navigations are not blocked.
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
  warning,
  type Params,
  type Path,
  type To,
} from '../matcher/paths.js';
import { RouteErrorResponse } from '../model/route-error-response.js';
import { isRedirectResponse } from '../model/responses.js';
import type { HydrationData } from '../hydration/global.js';
import { dataRequestUrl } from '../model/data-protocol.js';
import {
  isServerLoader,
  REDIRECT_RELOAD_HEADER,
  REDIRECT_REPLACE_HEADER,
  type DataStrategy,
  type DataStrategyMatch,
  type DataStrategyResult,
} from './data-strategy.js';
import {
  createLocation,
  createPath,
  type History,
  type HistoryAction,
  type Location,
} from './history.js';

/** What a loader running in the browser receives. */
export interface LoaderFunctionArgs {
  request: Request;
  params: Params;
  /**
   * The data of the route's server loader, given by the data strategy to a
   * loader that runs in the browser (RFC-0020, ticket 03): a client loader
   * calls it when it wants the server data.
   */
  serverLoader?: () => Promise<unknown>;
}

/**
 * The loader of a route, in the browser: a `Page.loader`, or a loader marked
 * with `markServerLoader()`, whose data the data strategy asks the server for.
 */
export interface ClientLoaderFunction {
  (args: LoaderFunctionArgs): unknown;
  /** Run on hydration even when the server gave data for the route. */
  hydrate?: boolean;
}

/** What `shouldRevalidate` receives. */
export interface ShouldRevalidateFunctionArgs {
  currentUrl: URL;
  currentParams: Params;
  nextUrl: URL;
  nextParams: Params;
  /** What the engine would decide without `shouldRevalidate`. */
  defaultShouldRevalidate: boolean;
}

/** Whether the loader of a reused route runs again. */
export type ShouldRevalidateFunction = (
  args: ShouldRevalidateFunctionArgs
) => boolean;

/** A route of the browser engine: a node of the route tree, with what loads it. */
export interface ClientRoute extends RouteTreeNode {
  children?: ClientRoute[];
  loader?: ClientLoaderFunction;
  shouldRevalidate?: ShouldRevalidateFunction;
  /** The route renders the errors of its loader and of the routes below it. */
  hasErrorBoundary?: boolean;
  /**
   * Loads the rest of the route (its module) when it is first matched. The
   * properties it gives are set on the route, except its place in the tree.
   */
  lazy?: () => Promise<Record<string, unknown>>;
}

/** The navigation in progress, or `idle`. */
export type Navigation<Route extends RouteTreeNode = ClientRoute> =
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

/** A blocker: whether the last navigation was held, and how to go on. */
export type Blocker =
  | {
      state: 'unblocked';
      location: undefined;
      proceed: undefined;
      reset: undefined;
    }
  | {
      state: 'blocked';
      /** Where the held navigation goes. */
      location: Location;
      /** Runs the held navigation. */
      proceed(): void;
      /** Drops the held navigation. */
      reset(): void;
    }
  | {
      state: 'proceeding';
      location: Location;
      proceed: undefined;
      reset: undefined;
    };

/** Decides whether a navigation is held. */
export type BlockerFunction = (args: {
  currentLocation: Location;
  nextLocation: Location;
  historyAction: HistoryAction;
}) => boolean;

/** The state of a blocker that holds nothing. */
export const IDLE_BLOCKER: Blocker = Object.freeze({
  state: 'unblocked',
  location: undefined,
  proceed: undefined,
  reset: undefined,
});

/** The state of the engine, as the React bindings render it. */
export interface RouterState<Route extends RouteTreeNode = ClientRoute> {
  /** How the current location was reached. */
  historyAction: HistoryAction;
  /** The location the page shows. */
  location: Location;
  /** The matched branch, from the root to the leaf. */
  matches: RouteMatch<Route>[];
  /**
   * Whether the data of the first page is there. While it is not, the routes
   * without data show their `Pending` component.
   */
  initialized: boolean;
  /** The data of each route whose loader ran without throwing, by route identifier. */
  loaderData: Record<string, unknown>;
  /** The error each error boundary renders, by route identifier; `null` when nothing failed. */
  errors: Record<string, unknown> | null;
  /** The navigation in progress. */
  navigation: Navigation<Route>;
  /** A revalidation of the current page in progress (`revalidate()`). */
  revalidation: 'idle' | 'loading';
  /**
   * Where to scroll after the last navigation: a saved position, `false` to
   * leave the scroll as it is (the server rendered the page, or a
   * revalidation), `null` when nothing is saved for this location.
   */
  restoreScrollPosition: number | false | null;
  /** The last navigation asked to keep the scroll position (`preventScrollReset`). */
  preventScrollReset: boolean;
  /** The blockers, by key. */
  blockers: Map<string, Blocker>;
}

/** How a navigation started. */
export type NavigationTrigger = 'link' | 'history' | 'revalidate';

/**
 * A navigation or a revalidation that ended (RFC-0019, section 4). Not the
 * first load of the page, which the server rendered.
 */
export interface RouterNavigationEvent {
  readonly type: 'navigation';
  /** When it started, in milliseconds since 1970. */
  readonly time: number;
  /** In milliseconds. */
  readonly duration: number;
  /** The path it left, with its search and hash. */
  readonly from: string;
  /** The path it went to, with its search and hash. */
  readonly to: string;
  /**
   * `link`: `navigate()`, a link or a form; `history`: back or forward;
   * `revalidate`: `revalidate()`. A redirect keeps the trigger of the
   * navigation that asked for it.
   */
  readonly trigger: NavigationTrigger;
  /**
   * `interrupted`: another navigation started before it ended; `redirected`:
   * a loader answered a redirect, and the navigation that follows it has its
   * own event.
   */
  readonly outcome: 'committed' | 'interrupted' | 'redirected';
  /**
   * The lazy module of each route it loaded, in the order they ended, with
   * when, in milliseconds from its start (RFC-0019, ticket 13). Absent when it
   * loaded none: already loaded, by an earlier navigation or a prefetch.
   */
  readonly modules?: readonly RouterModuleSpan[];
}

/** The lazy module of a route, loaded by a navigation. */
export interface RouterModuleSpan {
  readonly routeId: string;
  /** In milliseconds from the start of the navigation. */
  readonly start: number;
  readonly duration: number;
}

/**
 * What the loader of one route did in a navigation. Sent before the event of
 * the navigation, when it commits or redirects; an interrupted navigation
 * sends none.
 */
export interface RouterLoaderEvent {
  readonly type: 'loader';
  /** When it started, in milliseconds since 1970: the navigation's, for a loader of the server. */
  readonly time: number;
  readonly routeId: string;
  readonly runsOn: 'server' | 'browser';
  /**
   * In milliseconds, for a loader that ran in the browser. The time on the
   * server is in the `Server-Timing` header of the data response.
   */
  readonly duration?: number;
  /** `kept`: the loader did not run, its data comes from the previous page. */
  readonly outcome: 'data' | 'error' | 'redirect' | 'kept';
}

/**
 * `router.prefetch()` found data to ask for: the URL of the data request the
 * navigation would send (RFC-0019, ticket 13). The modules are loaded, the
 * data request is the business of whoever renders the prefetch.
 */
export interface RouterPrefetchEvent {
  readonly type: 'prefetch';
  readonly time: number;
  /** The path it prefetches, with its search and hash. */
  readonly to: string;
  /** The data request, `<path>.data?_routes=...`. */
  readonly url: string;
}

/**
 * The data request of a navigation, answered and decoded (RFC-0019, ticket
 * 13): what the data strategy read, so that nobody asks the server twice.
 * Sent before the events of the loaders of its navigation.
 */
export interface RouterDataRequestEvent {
  readonly type: 'data-request';
  /** When it was sent, in milliseconds since 1970. */
  readonly time: number;
  /** In milliseconds, until its first line was decoded. */
  readonly duration: number;
  readonly url: string;
  readonly status: number;
  readonly statusText: string;
  readonly headers: readonly (readonly [string, string])[];
  /**
   * `data`: the routes and their data or error; `redirect`: the redirect the
   * server answered; `error`: not an answer of the router (a proxy, a
   * fallback page), whose text is the value.
   */
  readonly outcome: 'data' | 'redirect' | 'error';
  /** The decoded answer. Promises it holds settle later, as they stream. */
  readonly value: unknown;
}

/**
 * The page of a navigation rendered (RFC-0019, ticket 13): from the new state
 * of the engine to the commit of React. Sent by `<RouterProvider>`.
 */
export interface RouterRenderEvent {
  readonly type: 'render';
  /** When the engine gave the new state, in milliseconds since 1970. */
  readonly time: number;
  /** In milliseconds. */
  readonly duration: number;
  /** The path rendered, with its search and hash. */
  readonly location: string;
}

/**
 * The `Pending` of a route showed, its navigation still running (RFC-0019,
 * ticket 13). Sent by `<RouterProvider>`.
 */
export interface RouterPendingEvent {
  readonly type: 'pending';
  readonly time: number;
  readonly routeId: string;
  /** The delay it waited, in milliseconds. */
  readonly delay: number;
  /** The path the navigation goes to. */
  readonly location: string;
}

export type RouterEvent =
  | RouterNavigationEvent
  | RouterLoaderEvent
  | RouterPrefetchEvent
  | RouterDataRequestEvent
  | RouterRenderEvent
  | RouterPendingEvent;

/** Follows what the engine does. What it throws never reaches the engine. */
/** The lazy module of a route, from `performance.now()`. */
interface ModuleSpan {
  routeId: string;
  start: number;
  end: number;
}

export type RouterObserver = (event: RouterEvent) => void;

export interface RouterInit<Route extends ClientRoute = ClientRoute> {
  /** The route tree. The engine works on a copy: the routes given are not changed. */
  routes: Route[];
  history: History;
  /** The base path of the application, `/` by default. */
  basename?: string;
  /** The outcome of the loaders of the first page, written by the server. */
  hydrationData?: HydrationData | null;
  /**
   * Loads the routes of a navigation: `createDataStrategy()` sends one data
   * request for the server loaders. Without it, each loader is called.
   */
  dataStrategy?: DataStrategy;
  /**
   * The window, for redirects that load a new document: the global one by
   * default, none outside a browser.
   */
  window?: Window;
  /**
   * The properties the engine needs, read from what a route gives: the React
   * bindings set `hasErrorBoundary` from `ErrorBoundary`. Applied to each
   * route, and again once the lazy parts of a route are loaded.
   */
  mapRouteProperties?: (route: Route) => Partial<Route>;
  /**
   * Called for each navigation and each loader (Decision 0033): for tools
   * such as the devtools. Without it, nothing is measured.
   */
  observe?: RouterObserver;
}

/** What `router.prefetch()` takes. */
export interface PrefetchOptions {
  /** How a relative destination resolves, as in `navigate()`. */
  relative?: 'route' | 'path';
  /** The route a relative destination resolves from: the leaf by default. */
  fromRouteId?: string;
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

export interface RevalidateOptions {
  /** The routes to reload: every route of the current branch by default. */
  routes?: string[];
}

export type RouterSubscriber<Route extends RouteTreeNode = ClientRoute> = (
  state: RouterState<Route>
) => void;

/** The key a scroll position is saved under: the location's key by default. */
export type GetScrollRestorationKeyFunction = (
  location: Location,
  matches: RouteMatch[]
) => string | null;

/** The browser engine. */
export interface Router<Route extends ClientRoute = ClientRoute> {
  readonly state: RouterState<Route>;
  readonly basename: string;
  /** The engine's copy of the route tree, with the lazy parts loaded so far. */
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
  /**
   * Reloads the data of the current page: the given routes, or every route
   * whose `shouldRevalidate` accepts. Resolves once a navigation lands.
   */
  revalidate(options?: RevalidateOptions): Promise<void>;
  /**
   * Saves a scroll position in `positions` before each navigation, by key, so
   * that `state.restoreScrollPosition` gives it back on a back or forward
   * navigation. Returns the function that stops it.
   */
  enableScrollRestoration(
    positions: Record<string, number>,
    getPosition: () => number,
    getKey?: GetScrollRestorationKeyFunction
  ): () => void;
  /** Whether scroll positions are saved: something restores the scroll. */
  readonly restoresScroll: boolean;
  /**
   * Registers a blocker under `key`, and returns its state. One blocker at a
   * time holds navigations: the last registered.
   */
  getBlocker(key: string, blocker: BlockerFunction): Blocker;
  deleteBlocker(key: string): void;
  /** The `href` of a destination, base path included. */
  createHref(to: To): string;
  /**
   * Prepares a navigation to `to`: loads the lazy parts of the routes it
   * matches, and gives the URL of the data request the navigation would send
   * for the server loaders of the routes it would load, or `null` when it
   * would send none. A destination on another site, or one that matches
   * nothing, prepares nothing.
   */
  prefetch(to: To, options?: PrefetchOptions): Promise<string | null>;
  /** Stops listening to the history, aborts the navigation in progress and drops the subscribers. */
  dispose(): void;
}

/** The route given the not-found error when the tree has no root route to give it. */
const SHIM_ERROR_ROUTE_ID = '__shim-error-route__';

// The properties a lazy route cannot change: its place in the tree
const TREE_PROPERTIES = new Set([
  'id',
  'path',
  'index',
  'caseSensitive',
  'children',
  'lazy',
]);

const ABSOLUTE_URL_REGEX = /^(?:[a-z][a-z0-9+.-]*:|[\\/]{2})/i;

// The loader data of a route whose loader threw: dropped at commit, not kept
const RESET_LOADER_DATA = Symbol('reset loader data');

/** Where a redirect goes: a path of the application, or a document to load. */
type RedirectTarget = { path: string } | { document: string };

/** A redirect found in the results of a navigation. */
interface PendingRedirect {
  /** The location as the loader or the server wrote it. */
  location: string;
  replace: boolean;
  reload: boolean;
  /** The route whose loader redirected. */
  routeId: string;
}

function createDeferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

function cloneRoutes<Route extends ClientRoute>(
  routes: Route[],
  mapRouteProperties: ((route: Route) => Partial<Route>) | undefined,
  seen = new Set<string>()
): Route[] {
  return routes.map((route) => {
    invariant(
      !seen.has(route.id),
      `Found a route id collision on id "${route.id}". Route ids must be unique.`
    );
    seen.add(route.id);
    return {
      ...route,
      ...mapRouteProperties?.(route),
      children: route.children
        ? cloneRoutes(route.children as Route[], mapRouteProperties, seen)
        : undefined,
    };
  });
}

/**
 * Creates the browser engine and starts it: it listens to the history, and
 * starts from the history's location with the hydration data of the server.
 * The routes whose data is missing load at once.
 */
export function createRouter<Route extends ClientRoute>(
  init: RouterInit<Route>
): Router<Route> {
  invariant(
    init.routes.length > 0,
    'You must provide a non-empty routes array to createRouter'
  );

  const { history, dataStrategy } = init;
  const { mapRouteProperties } = init;
  const routes = cloneRoutes(init.routes, mapRouteProperties);
  const matcher = createMatcher(routes);
  const routerWindow =
    init.window ?? (typeof window !== 'undefined' ? window : undefined);

  let basename = init.basename || '/';
  if (!basename.startsWith('/')) basename = `/${basename}`;

  const subscribers = new Set<RouterSubscriber<Route>>();
  const lazyLoads = new Map<string, Promise<void>>();

  const { observe } = init;
  /** Gives an event to the observer; what it throws stays there. */
  function report(event: RouterEvent) {
    if (!observe) return;
    try {
      observe(event);
    } catch (error) {
      console.error('[rasengan] The observer of the router threw:', error);
    }
  }

  /**
   * The events of the loaders of a navigation that ended: each route with a
   * loader, whether it ran or kept its data.
   */
  function reportLoaders(
    dsMatches: EngineMatch<Route>[],
    results: Record<string, DataStrategyResult>,
    timings: LoaderTimings | null,
    time: number,
    /** The first load: a loader that did not run was run by the server. */
    initial: boolean
  ) {
    if (!observe) return;
    for (const m of dsMatches) {
      const loader = m.route.loader;
      if (!loader) continue;
      const id = m.route.id;
      if (initial && !(id in results)) continue;
      const timing = timings?.get(id);
      // Called here: it ran in the browser, marked or not
      const runsOn = timing || !isServerLoader(loader) ? 'browser' : 'server';
      const result = results[id];
      report({
        type: 'loader',
        time: timing?.time ?? time,
        routeId: id,
        runsOn,
        duration: runsOn === 'browser' ? timing?.duration : undefined,
        // A redirect a loader throws comes as an error
        outcome: !result
          ? 'kept'
          : isRedirectResponse(result.result)
            ? 'redirect'
            : result.type === 'error'
              ? 'error'
              : 'data',
      });
    }
  }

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

  // Loads the lazy parts of a route once; the matches keep the same object
  function loadLazy(route: Route): Promise<void> {
    if (!route.lazy) return Promise.resolve();
    let loading = lazyLoads.get(route.id);
    if (!loading) {
      const lazy = route.lazy;
      loading = lazy().then((parts) => {
        for (const [key, value] of Object.entries(parts ?? {})) {
          if (TREE_PROPERTIES.has(key)) {
            warning(
              false,
              `Route "${route.id}" has a lazy "${key}": it is ignored, a ` +
                `lazy route cannot change its place in the tree.`
            );
            continue;
          }
          (route as Record<string, unknown>)[key] = value;
        }
        delete route.lazy;
        if (mapRouteProperties) {
          const { children, ...mapped } = mapRouteProperties(route);
          void children;
          Object.assign(route, mapped);
        }
        // A navigation waits for this route: its `Pending` is known only now
        if (
          state.navigation.state === 'loading' &&
          state.navigation.matches.some((m) => m.route === route)
        ) {
          updateState({});
        }
      });
      // A module that failed to load may load on the next navigation
      loading.catch(() => lazyLoads.delete(route.id));
      lazyLoads.set(route.id, loading);
    }
    return loading;
  }

  const initialLocation = history.location;
  let initialMatches = match(initialLocation);
  let initialErrors: Record<string, unknown> | null = null;
  let initialized: boolean;

  if (initialMatches == null) {
    const result = notFound(initialLocation.pathname);
    initialMatches = result.matches;
    initialErrors = result.errors;
    initialized = true;
  } else if (initialMatches.some((m) => m.route.lazy)) {
    // Whether these routes have a loader is known once they are loaded
    initialized = false;
  } else {
    initialized = !getHydrationLoads(
      initialMatches,
      init.hydrationData?.loaderData,
      init.hydrationData?.errors
    ).some(Boolean);
  }

  let state: RouterState<Route> = {
    historyAction: history.action,
    location: initialLocation,
    matches: initialMatches,
    initialized,
    loaderData: init.hydrationData?.loaderData ?? {},
    errors: init.hydrationData?.errors ?? initialErrors,
    navigation: IDLE_NAVIGATION,
    revalidation: 'idle',
    // A page the server rendered is already at the right scroll position
    restoreScrollPosition: init.hydrationData != null ? false : null,
    preventScrollReset: false,
    blockers: new Map(),
  };

  // The navigation in progress, committed by completeNavigation()
  let pendingAction: HistoryAction = 'POP';
  let pendingPreventScrollReset = false;
  // How the navigation in progress started, kept when a revalidation restarts it
  let pendingTrigger: NavigationTrigger = 'link';
  // Aborts the navigation in progress: the last navigation wins
  let pendingNavigationController: AbortController | null = null;
  // Settles the promise of a back or forward navigation
  let pendingPopstateNavigation: ReturnType<typeof createDeferred> | null =
    null;
  // Settles the promise of revalidate() at the next commit
  let pendingRevalidation: ReturnType<typeof createDeferred> | null = null;
  // A revalidation of the current location, which leaves the history alone
  let isUninterruptedRevalidation = false;
  // revalidate() was called: every route reloads, or only these
  let revalidationRequired: false | true | Set<string> = false;

  // Scroll restoration
  let savedScrollPositions: Record<string, number> | null = null;
  let getScrollPosition: (() => number) | null = null;
  let getScrollRestorationKey: GetScrollRestorationKeyFunction | null = null;

  // Blockers
  const blockerFunctions = new Map<string, BlockerFunction>();

  function updateState(newState: Partial<RouterState<Route>>) {
    state = { ...state, ...newState };
    // A copy: a subscriber may unsubscribe or subscribe while being called
    [...subscribers].forEach((subscriber) => subscriber(state));
  }

  function getScrollKey(location: Location, matches: RouteMatch<Route>[]) {
    return (getScrollRestorationKey?.(location, matches) || location.key)!;
  }

  function saveScrollPosition(
    location: Location,
    matches: RouteMatch<Route>[]
  ) {
    if (savedScrollPositions && getScrollPosition) {
      savedScrollPositions[getScrollKey(location, matches)] =
        getScrollPosition();
    }
  }

  function getSavedScrollPosition(
    location: Location,
    matches: RouteMatch<Route>[]
  ): number | null {
    if (!savedScrollPositions) return null;
    const y = savedScrollPositions[getScrollKey(location, matches)];
    return typeof y === 'number' ? y : null;
  }

  // Commits a navigation: writes the history (except on POP, where the
  // browser already moved, and on a revalidation), then the state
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

    // A successful navigation got through the blockers
    let blockers = state.blockers;
    if (blockers.size > 0 && !isUninterruptedRevalidation) {
      blockers = new Map(blockers);
      blockers.forEach((_, key) => blockers.set(key, IDLE_BLOCKER));
    }

    const restoreScrollPosition = isUninterruptedRevalidation
      ? false
      : getSavedScrollPosition(location, newState.matches || state.matches);

    if (!isUninterruptedRevalidation) {
      if (pendingAction === 'PUSH') {
        history.push(location, location.state);
      } else if (pendingAction === 'REPLACE') {
        history.replace(location, location.state);
      }
    }

    updateState({
      ...newState,
      loaderData,
      historyAction: isUninterruptedRevalidation
        ? state.historyAction
        : pendingAction,
      location,
      initialized: true,
      navigation: IDLE_NAVIGATION,
      revalidation: 'idle',
      restoreScrollPosition,
      preventScrollReset: pendingPreventScrollReset,
      blockers,
    });

    pendingAction = 'POP';
    pendingPreventScrollReset = false;
    isUninterruptedRevalidation = false;
    revalidationRequired = false;
    pendingPopstateNavigation?.resolve();
    pendingPopstateNavigation = null;
    pendingRevalidation?.resolve();
    pendingRevalidation = null;
  }

  interface StartOptions {
    preventScrollReset?: boolean;
    replace?: boolean;
    initialHydration?: boolean;
    uninterruptedRevalidation?: boolean;
    /** For the observer. By default, `history` for `POP`, `link` otherwise. */
    trigger?: NavigationTrigger;
  }

  async function startNavigation(
    historyAction: HistoryAction,
    location: Location,
    options: StartOptions = {}
  ): Promise<void> {
    // The last navigation wins: the one in progress is aborted, and its data,
    // if it still arrives, is ignored
    pendingNavigationController?.abort();
    pendingNavigationController = null;
    pendingAction = historyAction;
    isUninterruptedRevalidation = options.uninterruptedRevalidation === true;

    saveScrollPosition(state.location, state.matches);
    pendingPreventScrollReset = options.preventScrollReset === true;

    // For the observer. The first load is not a navigation: only the loaders
    // it runs are reported, those the server ran being in the page
    const trigger: NavigationTrigger =
      options.trigger ?? (historyAction === 'POP' ? 'history' : 'link');
    pendingTrigger = trigger;
    const observed = observe !== undefined;
    const initial = options.initialHydration === true;
    const time = Date.now();
    const start = observed ? performance.now() : 0;
    const from = observed ? createPath(state.location) : '';
    // When the lazy modules of the navigation load, measured by its matches
    const modules: ModuleSpan[] | null = observed ? [] : null;
    const ended = (outcome: RouterNavigationEvent['outcome']) => {
      if (!observed || initial) return;
      report({
        type: 'navigation',
        time,
        duration: performance.now() - start,
        from,
        to: createPath(location),
        trigger,
        outcome,
        ...(modules && modules.length > 0
          ? {
              modules: modules.map((span) => ({
                routeId: span.routeId,
                start: span.start - start,
                duration: span.end - span.start,
              })),
            }
          : {}),
      });
    };

    const matches =
      options.initialHydration && state.matches.length > 0
        ? state.matches
        : match(location);

    // Only the hash changed: nothing to load
    if (
      matches &&
      state.initialized &&
      !revalidationRequired &&
      isHashChangeOnly(state.location, location)
    ) {
      completeNavigation(location, { matches });
      ended('committed');
      return;
    }

    if (!matches) {
      const result = notFound(location.pathname);
      completeNavigation(location, {
        matches: result.matches,
        loaderData: {},
        errors: result.errors,
      });
      ended('committed');
      return;
    }

    const controller = new AbortController();
    pendingNavigationController = controller;
    const request = new Request(history.createURL(location), {
      signal: controller.signal,
    });

    // On hydration, the lazy routes load first: whether they have a loader,
    // and so whether their data is missing, is known only then
    if (options.initialHydration && matches.some((m) => m.route.lazy)) {
      const loaded = await raceAbort(
        Promise.all(matches.map((m) => loadLazy(m.route))).then(() => true),
        controller.signal
      );
      if (!loaded) {
        ended('interrupted');
        return;
      }
    }

    const timings: LoaderTimings | null = observed ? new Map() : null;
    const dsMatches = getMatchesToLoad(
      request,
      location,
      matches,
      options.initialHydration === true,
      timings,
      modules
    );

    if (!dsMatches.some((m) => m.shouldLoad)) {
      pendingNavigationController = null;
      completeNavigation(location, { matches, loaderData: {}, errors: null });
      if (observed) reportLoaders(dsMatches, {}, timings, time, initial);
      ended('committed');
      return;
    }

    // A revalidation stays `idle`; the first load is not a navigation
    if (!isUninterruptedRevalidation && !options.initialHydration) {
      updateState({
        navigation: { state: 'loading', location, matches, historyAction },
      });
    }

    const results = await raceAbort(
      callDataStrategy(request, dsMatches),
      controller.signal
    );
    if (controller.signal.aborted || !results) {
      ended('interrupted');
      return;
    }

    const redirect = findRedirect(results, matches);
    if (redirect) {
      let target: RedirectTarget | undefined;
      try {
        target = resolveRedirect(redirect, matches, new URL(request.url));
      } catch (error) {
        // A refused redirect is the error of the route that asked for it
        results[redirect.routeId] = { type: 'error', result: error };
      }
      if (target) {
        if (observed) reportLoaders(dsMatches, results, timings, time, initial);
        ended('redirected');
        await startRedirectNavigation(target, redirect, {
          ...options,
          trigger,
        });
        return;
      }
    }

    const processed = processLoaderData(matches, results);
    let errors = processed.errors;
    // The errors the server rendered stay on hydration
    if (options.initialHydration && state.errors) {
      errors = { ...state.errors, ...errors };
    }

    pendingNavigationController = null;
    completeNavigation(location, {
      matches,
      loaderData: processed.loaderData,
      errors,
    });
    if (observed) reportLoaders(dsMatches, results, timings, time, initial);
    ended('committed');
  }

  // The routes of a navigation, each told whether its loader runs
  function getMatchesToLoad(
    request: Request,
    location: Location,
    matches: RouteMatch<Route>[],
    initialHydration: boolean,
    timings: LoaderTimings | null = null,
    modules: ModuleSpan[] | null = null
  ): EngineMatch<Route>[] {
    const currentUrl = history.createURL(state.location);
    const nextUrl = history.createURL(location);
    const hydrationLoads = initialHydration
      ? getHydrationLoads(matches, state.loaderData, state.errors)
      : null;

    const baseArgs = {
      currentUrl,
      currentParams: state.matches[0]?.params || {},
      nextUrl,
      nextParams: matches[0]!.params,
    };

    return matches.map((routeMatch, index) => {
      const { route } = routeMatch;

      // The cases where shouldRevalidate has no say
      let forced: boolean | null = null;
      if (hydrationLoads) {
        forced = hydrationLoads[index]!;
      } else if (route.lazy) {
        // Whether it has a loader is known once it is loaded
        forced = true;
      } else if (!route.loader) {
        forced = false;
      } else if (
        isNewLoader(state.loaderData, state.matches[index], routeMatch)
      ) {
        forced = true;
      }

      if (forced !== null) {
        // On hydration, a route the server gave data for keeps it at hand: a
        // client loader that runs then (`hydrate`) reads it through
        // `serverLoader()`, without a request (RFC-0020, ticket 04)
        const hydrated =
          hydrationLoads && Object.hasOwn(state.loaderData, route.id)
            ? { data: state.loaderData[route.id] }
            : null;
        return createEngineMatch(
          request,
          routeMatch,
          forced,
          null,
          timings,
          modules,
          hydrated
        );
      }

      let defaultShouldRevalidate = false;
      if (revalidationRequired instanceof Set) {
        defaultShouldRevalidate = revalidationRequired.has(route.id);
      } else if (revalidationRequired) {
        defaultShouldRevalidate = true;
      } else if (
        currentUrl.pathname + currentUrl.search ===
        nextUrl.pathname + nextUrl.search
      ) {
        // The same URL again: as a reload of the page
        defaultShouldRevalidate = true;
      } else if (currentUrl.search !== nextUrl.search) {
        // The search may change what every loader answers
        defaultShouldRevalidate = true;
      } else if (isNewRouteInstance(state.matches[index]!, routeMatch)) {
        defaultShouldRevalidate = true;
      }

      const args = { ...baseArgs, defaultShouldRevalidate };
      return createEngineMatch(
        request,
        routeMatch,
        shouldRevalidateLoader(routeMatch, args),
        args,
        timings,
        modules
      );
    });
  }

  function createEngineMatch(
    request: Request,
    routeMatch: RouteMatch<Route>,
    shouldLoad: boolean,
    shouldRevalidateArgs: ShouldRevalidateFunctionArgs | null,
    timings: LoaderTimings | null = null,
    modules: ModuleSpan[] | null = null,
    /** The data the server gave the route, on hydration. */
    hydrated: { data: unknown } | null = null
  ): EngineMatch<Route> {
    return {
      ...routeMatch,
      shouldLoad,
      shouldCallHandler(defaultShouldRevalidate?: boolean) {
        if (!shouldRevalidateArgs) return shouldLoad;
        if (typeof defaultShouldRevalidate === 'boolean') {
          return shouldRevalidateLoader(routeMatch, {
            ...shouldRevalidateArgs,
            defaultShouldRevalidate,
          });
        }
        return shouldLoad;
      },
      async resolve(handlerOverride) {
        // Loaders run synchronously when nothing is lazy, as React Router's
        if (routeMatch.route.lazy) {
          try {
            const loadStart = modules ? performance.now() : 0;
            await loadLazy(routeMatch.route);
            modules?.push({
              routeId: routeMatch.route.id,
              start: loadStart,
              end: performance.now(),
            });
          } catch (error) {
            return { type: 'error', result: error };
          }
        }
        const loader = routeMatch.route.loader;
        // A route without a loader has no data
        if (!loader) return { type: 'data', result: undefined };

        // Measured for the observer from the call of the loader: a loader the
        // data strategy asks the server for is never called here
        let time = 0;
        let begin: number | undefined;
        // The data strategy may give the loader more arguments: the
        // `serverLoader()` of a client loader (RFC-0020, ticket 03)
        const handler = (extra?: unknown) => {
          if (timings) {
            time = Date.now();
            begin = performance.now();
          }
          return loader({
            ...(extra as Partial<LoaderFunctionArgs> | undefined),
            // The hydration data wins over a request of the data strategy
            ...(hydrated && {
              serverLoader: () => Promise.resolve(hydrated.data),
            }),
            request,
            params: routeMatch.params,
          });
        };
        const measured = () => {
          if (timings && begin !== undefined) {
            timings.set(routeMatch.route.id, {
              time,
              duration: performance.now() - begin,
            });
          }
        };
        try {
          const result = await (handlerOverride
            ? handlerOverride(handler)
            : handler());
          measured();
          return { type: 'data', result };
        } catch (error) {
          measured();
          return { type: 'error', result: error };
        }
      },
    };
  }

  async function callDataStrategy(
    request: Request,
    matches: EngineMatch<Route>[]
  ): Promise<Record<string, DataStrategyResult>> {
    if (dataStrategy) {
      return dataStrategy({ request, matches });
    }
    const results: Record<string, DataStrategyResult> = {};
    await Promise.all(
      matches
        .filter((m) => m.shouldLoad)
        .map(async (m) => {
          results[m.route.id] = await m.resolve();
        })
    );
    return results;
  }

  // The data and the errors of a navigation, each error on the nearest error
  // boundary at or above the route that threw
  function processLoaderData(
    matches: RouteMatch<Route>[],
    results: Record<string, DataStrategyResult>
  ) {
    const loaderData: Record<string, unknown> = {};
    let errors: Record<string, unknown> | null = null;

    for (const routeMatch of matches) {
      const id = routeMatch.route.id;
      if (!(id in results)) continue;
      const result = results[id]!;

      if (result.type === 'error') {
        errors ??= {};
        const boundary = findNearestBoundary(matches, id);
        // The highest error wins when several reach the same boundary
        if (errors[boundary.route.id] == null) {
          errors[boundary.route.id] = toRouteError(result.result);
        }
        loaderData[id] = RESET_LOADER_DATA;
      } else if (routeMatch.route.loader) {
        loaderData[id] = result.result;
      }
    }

    return { loaderData, errors };
  }

  // Follows a redirect: a new navigation, or a new document when the target is
  // outside the application
  async function startRedirectNavigation(
    target: RedirectTarget,
    redirect: PendingRedirect,
    options: StartOptions
  ): Promise<void> {
    pendingNavigationController = null;
    const replace = redirect.replace || options.replace === true;

    if ('document' in target) {
      if (!routerWindow) {
        warning(false, `Cannot load "${target.document}" without a window.`);
        return;
      }
      if (replace) routerWindow.location.replace(target.document);
      else routerWindow.location.assign(target.document);
      return;
    }

    await startNavigation(
      replace ? 'REPLACE' : 'PUSH',
      createLocation(state.location, target.path),
      {
        // Kept across redirects
        preventScrollReset:
          options.preventScrollReset || pendingPreventScrollReset,
        replace: options.replace,
        trigger: options.trigger,
      }
    );
  }

  // Where a redirect goes: a path of the application, or a document to load.
  // As the server reads a redirect (`resolveRedirectLocation()` in
  // `pages()`): a path starting with "/" is taken as it is, a relative path
  // resolves against the route that redirected, an external location must
  // carry its scheme, http or https.
  function resolveRedirect(
    redirect: PendingRedirect,
    matches: RouteMatch<Route>[],
    currentUrl: URL
  ): RedirectTarget {
    const location = redirect.location.trim();

    if (/^[/\\]{2}/.test(location)) {
      throw new Error(
        `Refused redirect to "${redirect.location}": write the scheme of an external location`
      );
    }

    if (ABSOLUTE_URL_REGEX.test(location)) {
      const url = new URL(location);
      if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        throw new Error(
          `Refused redirect to "${redirect.location}": the scheme ${url.protocol} is not allowed`
        );
      }
      validateNavigationTarget(
        location,
        location,
        currentUrl,
        'allow-explicit'
      );
      const sameApplication =
        url.origin === currentUrl.origin &&
        stripBasename(url.pathname, basename) != null;
      if (redirect.reload || !sameApplication) return { document: url.href };
      return { path: url.pathname + url.search + url.hash };
    }

    let path: string;
    if (location.startsWith('/')) {
      path = location;
    } else {
      const index = matches.findIndex((m) => m.route.id === redirect.routeId);
      path = normalizeTo(
        currentUrl,
        matches.slice(0, index + 1),
        basename,
        location
      );
    }

    if (
      redirect.reload ||
      stripBasename(parsePathname(path), basename) == null
    ) {
      return { document: history.createURL(path).href };
    }
    return { path };
  }

  // Back and forward navigations: the browser has already moved
  const unlistenHistory = history.listen(({ location }) => {
    void startNavigation('POP', location);
  });

  function shouldBlockNavigation(
    currentLocation: Location,
    nextLocation: Location,
    historyAction: HistoryAction
  ): string | undefined {
    if (blockerFunctions.size === 0) return undefined;
    warning(
      blockerFunctions.size === 1,
      'A router only supports one blocker at a time'
    );

    const entries = [...blockerFunctions.entries()];
    const [key, blockerFunction] = entries[entries.length - 1]!;
    // A navigation the user let through is not checked again
    if (state.blockers.get(key)?.state === 'proceeding') return undefined;
    if (blockerFunction({ currentLocation, nextLocation, historyAction })) {
      return key;
    }
    return undefined;
  }

  function updateBlocker(key: string, newBlocker: Blocker) {
    const blocker = state.blockers.get(key) || IDLE_BLOCKER;
    invariant(
      (blocker.state === 'unblocked' && newBlocker.state === 'blocked') ||
        (blocker.state === 'blocked' && newBlocker.state === 'blocked') ||
        (blocker.state === 'blocked' && newBlocker.state === 'proceeding') ||
        (blocker.state === 'blocked' && newBlocker.state === 'unblocked') ||
        (blocker.state === 'proceeding' && newBlocker.state === 'unblocked'),
      `Invalid blocker state transition: ${blocker.state} -> ${newBlocker.state}`
    );
    const blockers = new Map(state.blockers);
    blockers.set(key, newBlocker);
    updateState({ blockers });
  }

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

    const historyAction: HistoryAction = options.replace ? 'REPLACE' : 'PUSH';

    const blockerKey = shouldBlockNavigation(
      state.location,
      nextLocation,
      historyAction
    );
    if (blockerKey) {
      updateBlocker(blockerKey, {
        state: 'blocked',
        location: nextLocation,
        proceed() {
          updateBlocker(blockerKey, {
            state: 'proceeding',
            proceed: undefined,
            reset: undefined,
            location: nextLocation,
          });
          // The same navigation, let through
          void navigate(to, options);
        },
        reset() {
          const blockers = new Map(state.blockers);
          blockers.set(blockerKey, IDLE_BLOCKER);
          updateState({ blockers });
        },
      });
      return Promise.resolve();
    }

    return startNavigation(historyAction, nextLocation, {
      preventScrollReset: options.preventScrollReset,
      replace: options.replace,
    });
  }

  function revalidate(options: RevalidateOptions = {}): Promise<void> {
    // Settled at the next commit, wherever the router lands: a revalidation
    // does not depend on a location
    pendingRevalidation ??= createDeferred();
    const promise = pendingRevalidation.promise;

    // Every route already asked for stays asked for
    if (options.routes && revalidationRequired !== true) {
      const routesToReload = new Set(revalidationRequired || []);
      options.routes.forEach((id) => routesToReload.add(id));
      revalidationRequired = routesToReload;
    } else if (!options.routes) {
      revalidationRequired = true;
    }

    updateState({ revalidation: 'loading' });

    if (state.navigation.state === 'idle') {
      // Reload the current location without touching the history
      void startNavigation(state.historyAction, state.location, {
        uninterruptedRevalidation: true,
        trigger: 'revalidate',
      });
    } else {
      // Restart the navigation in progress, which reloads on its way
      void startNavigation(pendingAction, state.navigation.location, {
        preventScrollReset: pendingPreventScrollReset,
        // The navigation goes on: it keeps how it started
        trigger: pendingTrigger,
      });
    }
    return promise;
  }

  async function prefetch(
    to: To,
    options: PrefetchOptions = {}
  ): Promise<string | null> {
    let location: Location;
    try {
      const path = normalizeTo(
        state.location,
        state.matches,
        basename,
        to,
        options.fromRouteId,
        options.relative
      );
      location = createLocation(state.location, path);
      validateNavigationTarget(
        typeof to === 'string' ? to : createPath(to),
        history.createHref(location),
        history.createURL('/')
      );
    } catch {
      return null;
    }

    const matches = match(location);
    if (!matches) return null;

    try {
      await Promise.all(matches.map((m) => loadLazy(m.route)));
    } catch {
      // The navigation will try again, and show the error
      return null;
    }

    // The routes the navigation would load, as the engine stands now
    const request = new Request(history.createURL(location));
    const serverRoutes = getMatchesToLoad(request, location, matches, false)
      .filter((m) => m.shouldLoad && isServerLoader(m.route.loader))
      .map((m) => m.route.id);
    if (serverRoutes.length === 0) return null;

    // As the data strategy asks: no `_routes` when every route loads from the server
    const everyRoute = serverRoutes.length === matches.length;
    const url = dataRequestUrl(
      history.createURL(location),
      everyRoute ? null : serverRoutes
    ).toString();
    report({
      type: 'prefetch',
      time: Date.now(),
      to: createPath(location),
      url,
    });
    return url;
  }

  function dispose() {
    unlistenHistory();
    subscribers.clear();
    pendingNavigationController?.abort();
    pendingNavigationController = null;
    blockerFunctions.clear();
  }

  // The first load, for the routes whose data the server did not give
  if (!state.initialized) {
    void startNavigation('POP', state.location, { initialHydration: true });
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
    revalidate,
    enableScrollRestoration(positions, getPosition, getKey) {
      savedScrollPositions = positions;
      getScrollPosition = getPosition;
      getScrollRestorationKey = getKey || null;
      return () => {
        savedScrollPositions = null;
        getScrollPosition = null;
        getScrollRestorationKey = null;
      };
    },
    get restoresScroll() {
      return savedScrollPositions !== null;
    },
    getBlocker(key, blocker) {
      if (blockerFunctions.get(key) !== blocker) {
        blockerFunctions.set(key, blocker);
      }
      return state.blockers.get(key) || IDLE_BLOCKER;
    },
    deleteBlocker(key) {
      blockerFunctions.delete(key);
      if (state.blockers.has(key)) {
        const blockers = new Map(state.blockers);
        blockers.delete(key);
        updateState({ blockers });
      }
    },
    createHref(to) {
      return history.createHref(to);
    },
    prefetch,
    dispose,
  };
}

/** When each loader the browser called started, and how long it ran. */
type LoaderTimings = Map<string, { time: number; duration: number }>;

/** A matched route as the data strategy receives it. */
interface EngineMatch<Route extends ClientRoute>
  extends RouteMatch<Route>, DataStrategyMatch {
  route: Route;
  /** Whether the loader runs in this navigation. */
  shouldLoad: boolean;
}

function parsePathname(path: string): string {
  return path.replace(/[?#].*$/, '') || '/';
}

/**
 * For each route of a branch being hydrated, whether its loader must run: it
 * has one, the server gave neither its data nor its error, or it asks to run
 * on hydration (`loader.hydrate`). Routes below an error boundary that the
 * server filled do not load.
 */
function getHydrationLoads(
  matches: RouteMatch<ClientRoute>[],
  loaderData: Record<string, unknown> | null | undefined,
  errors: Record<string, unknown> | null | undefined
): boolean[] {
  let boundaryIndex = matches.length - 1;
  if (errors) {
    const index = matches.findIndex((m) => errors[m.route.id] !== undefined);
    if (index >= 0) boundaryIndex = index;
  }

  return matches.map(({ route }, index) => {
    if (index > boundaryIndex || !route.loader) return false;
    const hasData = loaderData != null && route.id in loaderData;
    const hasError = errors != null && errors[route.id] !== undefined;
    if (!hasData && hasError) return false;
    if (route.loader.hydrate === true) return true;
    return !hasData && !hasError;
  });
}

// A route seen for the first time in this place, or without data yet
function isNewLoader(
  loaderData: Record<string, unknown>,
  currentMatch: RouteMatch | undefined,
  routeMatch: RouteMatch
): boolean {
  return (
    !currentMatch ||
    routeMatch.route.id !== currentMatch.route.id ||
    !Object.hasOwn(loaderData, routeMatch.route.id)
  );
}

// The same route, with other params or another catch-all value
function isNewRouteInstance(
  currentMatch: RouteMatch,
  routeMatch: RouteMatch
): boolean {
  const currentPath = currentMatch.route.path;
  return (
    currentMatch.pathname !== routeMatch.pathname ||
    (currentPath != null &&
      currentPath.endsWith('*') &&
      currentMatch.params['*'] !== routeMatch.params['*'])
  );
}

function shouldRevalidateLoader(
  routeMatch: RouteMatch<ClientRoute>,
  args: ShouldRevalidateFunctionArgs
): boolean {
  if (routeMatch.route.shouldRevalidate) {
    const choice = routeMatch.route.shouldRevalidate(args);
    if (typeof choice === 'boolean') return choice;
  }
  return args.defaultShouldRevalidate;
}

/**
 * The nearest route with an error boundary at or above `routeId` (the leaf by
 * default), or the root when none has one.
 */
export function findNearestBoundary<Route extends ClientRoute>(
  matches: RouteMatch<Route>[],
  routeId?: string
): RouteMatch<Route> {
  const eligible = routeId
    ? matches.slice(0, matches.findIndex((m) => m.route.id === routeId) + 1)
    : [...matches];
  return (
    eligible.reverse().find((m) => m.route.hasErrorBoundary) || matches[0]!
  );
}

// The deepest redirect of the results, thrown or returned
function findRedirect(
  results: Record<string, DataStrategyResult>,
  matches: RouteMatch[]
): PendingRedirect | undefined {
  for (let i = matches.length - 1; i >= 0; i--) {
    const id = matches[i]!.route.id;
    const value = results[id]?.result;
    if (isRedirectResponse(value)) {
      return {
        location: value.headers.get('Location')!,
        replace: value.headers.has(REDIRECT_REPLACE_HEADER),
        reload: value.headers.has(REDIRECT_RELOAD_HEADER),
        routeId: id,
      };
    }
  }
  return undefined;
}

// A `Response` thrown by a loader becomes a route error response
function toRouteError(error: unknown): unknown {
  if (error instanceof Response) {
    return new RouteErrorResponse(error.status, error.statusText);
  }
  return error;
}

/** Resolves with the value, or with `undefined` as soon as the signal aborts. */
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
 * routes that did not load again and still have a loader, down to the route
 * that failed. The data of a route whose loader threw is dropped.
 */
function mergeLoaderData(
  loaderData: Record<string, unknown>,
  newLoaderData: Record<string, unknown>,
  matches: RouteMatch<ClientRoute>[],
  errors: Record<string, unknown> | null | undefined
): Record<string, unknown> {
  const merged: Record<string, unknown> = {};
  for (const [id, value] of Object.entries(newLoaderData)) {
    if (value !== RESET_LOADER_DATA) merged[id] = value;
  }

  let preserved = 0;
  for (const routeMatch of matches) {
    const id = routeMatch.route.id;
    if (
      !Object.hasOwn(newLoaderData, id) &&
      Object.hasOwn(loaderData, id) &&
      (routeMatch.route.loader || routeMatch.route.lazy)
    ) {
      merged[id] = loaderData[id];
      preserved++;
    }
    // The routes below a failed route do not render
    if (errors && Object.hasOwn(errors, id)) break;
  }

  // Nothing loaded and nothing dropped: keep the same object, so that what
  // depends on it does not render again
  return Object.keys(newLoaderData).length === 0 &&
    preserved === Object.keys(loaderData).length
    ? loaderData
    : merged;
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
