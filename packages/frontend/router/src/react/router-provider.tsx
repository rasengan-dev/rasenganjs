/*
 * Adapted from React Router 8.5.5 (packages/react-router/lib/components.tsx,
 * RouterProvider; packages/react-router/lib/hooks.tsx, _renderMatches,
 * RenderErrorBoundary and RenderedRoute), https://github.com/remix-run/react-router
 *
 * Copyright (c) React Training LLC 2015-2019
 * Copyright (c) Remix Software Inc. 2020-2021
 * Copyright (c) Shopify Inc. 2022-2023
 *
 * Published under the MIT license. The full notice is in THIRD_PARTY_NOTICES.md,
 * at the root of this package.
 *
 * Rasengan: `HydrateFallback` becomes `Pending`, which also shows on client
 * navigations after a delay ([Decision 0029]); no fetchers, no view
 * transitions, no descendant `<Routes>`.
 */
import {
  Component,
  startTransition,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type ErrorInfo,
  type ReactElement,
  type ReactNode,
} from 'react';
import type { RouteMatch } from '../matcher/matcher.js';
import { stripBasename } from '../matcher/paths.js';
import { createPath, type Location } from '../client/history.js';
import { applyScroll } from '../client/scroll.js';
import type {
  Router,
  RouterEvent,
  RouterObserver,
  RouterState,
} from '../client/router.js';
import {
  LocationContext,
  RouteContext,
  RouteErrorContext,
  RouterContext,
  RouterStateContext,
  type RouteContextObject,
  type RouterErrorHandler,
} from './context.js';
import type { ReactRoute } from './route.js';
import { ErrorBoundary as DefaultErrorBoundary } from './rasengan/error-boundary.js';

/**
 * Milliseconds a navigation runs before the `Pending` of the route it loads
 * shows. Fast navigations finish before, without a flash of the loading state
 * ([Decision 0029]); a route sets its own with `pendingDelay`.
 */
export const DEFAULT_PENDING_DELAY = 300;

export interface RouterProviderProps {
  router: Router<ReactRoute>;
  /**
   * Called with each new error of a loader, the errors of the server included,
   * and each error thrown while rendering a route. `rasengan` shows them in its
   * error overlay in development.
   */
  onError?: RouterErrorHandler;
  /**
   * Called each time the error boundary of a route commits without an error:
   * the routes it covers rendered without throwing. `rasengan` removes a fixed
   * render error with it in development (RFC-0019, section 8).
   */
  onRouteRendered?: (routeId: string) => void;
  /** The delay before `Pending` shows on a navigation, for routes without `pendingDelay`. */
  pendingDelay?: number;
  /**
   * Follows what the page renders: when a `Pending` shows, and how long the
   * page of a navigation takes to commit (RFC-0019, ticket 13). `rasengan`
   * gives the same observer as to `hydrate()`, in development.
   */
  observe?: RouterObserver;
}

/**
 * Renders the matched branch of the engine: each route inside its parent's
 * `<Outlet />`, each error at its boundary, and `Pending` while a route loads.
 * The state of the engine is rendered in a transition, so that a page already
 * shown stays on screen while a `<Suspense>` boundary of the next one waits.
 */
export function RouterProvider({
  router,
  onError,
  onRouteRendered,
  pendingDelay = DEFAULT_PENDING_DELAY,
  observe,
}: RouterProviderProps): ReactElement {
  const [state, setState] = useState(router.state);
  const lastErrors = useRef(router.state.errors);
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  const observeRef = useRef(observe);
  observeRef.current = observe;
  // The state of a navigation that ended, waiting for React to commit it
  const rendering = useRef<{
    state: RouterState<ReactRoute>;
    time: number;
    start: number;
  } | null>(null);

  useLayoutEffect(() => {
    const report = (next: RouterState<ReactRoute>) => {
      const previous = lastErrors.current;
      lastErrors.current = next.errors;
      if (!next.errors || next.errors === previous) return;
      for (const [routeId, error] of Object.entries(next.errors)) {
        if (previous?.[routeId] === error) continue;
        onErrorRef.current?.(error, { location: next.location, routeId });
      }
    };

    // The state may have changed between the first render and now
    if (router.state !== state) {
      report(router.state);
      setState(router.state);
    }

    // The engine already holds the next state when it calls its subscribers
    let previous = router.state;
    return router.subscribe((next) => {
      report(next);
      // A new page, or new data for this one: timed until React commits it
      const changed =
        next.location !== previous.location ||
        next.loaderData !== previous.loaderData;
      previous = next;
      if (observeRef.current && next.navigation.state === 'idle' && changed) {
        rendering.current = {
          state: next,
          time: Date.now(),
          start: performance.now(),
        };
      }
      startTransition(() => setState(next));
    });
    // The router does not change during the life of the provider
  }, [router]);

  // The errors of the server, or of the first load
  useEffect(() => {
    const { errors, location } = router.state;
    if (!errors) return;
    for (const [routeId, error] of Object.entries(errors)) {
      onErrorRef.current?.(error, { location, routeId });
    }
  }, [router]);

  // A link to a section scrolls to it even when nothing restores the scroll
  // (`<ScrollRestoration>`, whose effect runs first), as a plain `<a>` does
  useLayoutEffect(() => {
    if (state.historyAction === 'POP' || !state.location.hash) return;
    if (router.restoresScroll || state.preventScrollReset) return;
    applyScroll(
      {
        location: state.location,
        restoreScrollPosition: null,
        // No such element: the scroll stays
        preventScrollReset: true,
      },
      window
    );
    // Once per committed location
  }, [state.location]);

  // The page of a navigation committed
  useLayoutEffect(() => {
    const waiting = rendering.current;
    if (!waiting || waiting.state !== state) return;
    rendering.current = null;
    sendEvent(observeRef.current, {
      type: 'render',
      time: waiting.time,
      duration: performance.now() - waiting.start,
      location: createPath(state.location),
    });
  }, [state]);

  const pendingKey = usePendingNavigation(state, pendingDelay, observeRef);

  const basename = router.basename;
  const routerContext = useMemo(
    () => ({ router, basename, onError }),
    [router, basename, onError]
  );

  const location = useMemo<Location>(() => {
    const pathname =
      stripBasename(state.location.pathname, basename) ||
      state.location.pathname;
    return pathname === state.location.pathname
      ? state.location
      : { ...state.location, pathname };
  }, [state.location, basename]);

  const locationContext = useMemo(
    () => ({ location, navigationType: state.historyAction }),
    [location, state.historyAction]
  );

  return (
    <RouterContext.Provider value={routerContext}>
      <RouterStateContext.Provider value={state}>
        <LocationContext.Provider value={locationContext}>
          {renderMatches(state, pendingKey, onError, onRouteRendered)}
        </LocationContext.Provider>
      </RouterStateContext.Provider>
    </RouterContext.Provider>
  );
}

/**
 * The key of the location of the navigation whose `Pending` shows: set once
 * the navigation has run for the delay of the route it loads.
 */
function usePendingNavigation(
  state: RouterState<ReactRoute>,
  defaultDelay: number,
  observeRef: { current: RouterObserver | undefined }
): string | null {
  const [elapsed, setElapsed] = useState<string | null>(null);
  const { navigation } = state;
  const key = navigation.state === 'loading' ? navigation.location.key : null;
  const pending = key ? findPendingRoute(state) : null;
  const delay = pending
    ? (pending.match.route.pendingDelay ?? defaultDelay)
    : null;

  const routeId = pending?.match.route.id;
  const location = state.navigation.location;
  useEffect(() => {
    if (key == null || delay == null) return;
    const timer = setTimeout(() => {
      setElapsed(key);
      if (routeId && location) {
        sendEvent(observeRef.current, {
          type: 'pending',
          time: Date.now(),
          routeId,
          delay,
          location: createPath(location),
        });
      }
    }, delay);
    return () => clearTimeout(timer);
    // The navigation is known by its key
  }, [key, delay]);

  return key != null && elapsed === key ? key : null;
}

/** Gives an event to the observer; what it throws stays there. */
function sendEvent(observe: RouterObserver | undefined, event: RouterEvent) {
  if (!observe) return;
  try {
    observe(event);
  } catch (error) {
    console.error('[rasengan] The observer of the router threw:', error);
  }
}

/**
 * The first route of the navigation that the current page does not show (a
 * new route, or the same route with other parameters): it renders its
 * `Pending` in its parent's `<Outlet />`. A navigation that changes no route
 * (only the search) keeps the page.
 */
function findPendingRoute(state: RouterState<ReactRoute>): {
  index: number;
  match: RouteMatch<ReactRoute>;
} | null {
  const next = state.navigation.matches;
  if (!next) return null;
  const current = state.matches;
  for (let index = 0; index < next.length; index++) {
    const match = next[index]!;
    const shown = current[index];
    if (
      !shown ||
      shown.route.id !== match.route.id ||
      shown.pathname !== match.pathname
    ) {
      return match.route.Pending ? { index, match } : null;
    }
  }
  return null;
}

/** Whether a route of the first page still waits for its module or its data. */
function isWaitingForData(
  match: RouteMatch<ReactRoute>,
  state: RouterState<ReactRoute>
): boolean {
  const { route } = match;
  if (route.lazy) return true;
  return (
    Boolean(route.loader) &&
    !Object.hasOwn(state.loaderData, route.id) &&
    (!state.errors || state.errors[route.id] === undefined)
  );
}

/** Renders the branch, from the leaf up, each route in its parent's outlet. */
function renderMatches(
  state: RouterState<ReactRoute>,
  pendingKey: string | null,
  onError: RouterErrorHandler | undefined,
  onRouteRendered: ((routeId: string) => void) | undefined
): ReactElement | null {
  let rendered = state.matches;
  if (rendered.length === 0) return null;

  // With errors, the branch stops at the highest route that renders one
  const { errors } = state;
  if (errors) {
    const errorIndex = rendered.findIndex(
      (m) => errors[m.route.id] !== undefined
    );
    if (errorIndex >= 0) rendered = rendered.slice(0, errorIndex + 1);
  }

  // While the first page waits for data, the branch stops at the deepest
  // `Pending` above the first route that is not ready
  let pendingIndex = -1;
  let pendingElement: ReactElement | null = null;
  if (!state.initialized) {
    let fallbackIndex = -1;
    for (let index = 0; index < rendered.length; index++) {
      const match = rendered[index]!;
      if (match.route.Pending) fallbackIndex = index;
      if (isWaitingForData(match, state)) {
        pendingIndex = Math.max(fallbackIndex, 0);
        rendered = rendered.slice(0, pendingIndex + 1);
        break;
      }
    }
  } else if (pendingKey) {
    // A navigation ran past its delay: the routes it keeps stay, and the
    // first route it changes shows its `Pending`
    const pending = findPendingRoute(state);
    if (pending) {
      const Pending = pending.match.route.Pending!;
      pendingElement = <Pending />;
      if (pending.index === 0) return pendingElement;
      rendered = rendered.slice(0, pending.index);
    }
  }

  return rendered.reduceRight<ReactElement | null>((outlet, match, index) => {
    const { route } = match;
    const error = errors?.[route.id];
    const matches = rendered.slice(0, index + 1);
    const errorElement = route.ErrorBoundary ? (
      <route.ErrorBoundary />
    ) : index === 0 ? (
      <DefaultErrorBoundary />
    ) : null;

    let children: ReactNode;
    if (error !== undefined) {
      children = errorElement;
    } else if (index === pendingIndex) {
      const Pending = route.Pending as ComponentType | null | undefined;
      children = Pending ? <Pending /> : null;
    } else if (route.Component) {
      children = <route.Component />;
    } else {
      children = outlet;
    }

    const routeContext: RouteContextObject = { outlet, matches };
    const element = (
      <RouteContext.Provider value={routeContext}>
        {children}
      </RouteContext.Provider>
    );

    // A route renders the errors thrown below it when it has an error
    // boundary; the root always does
    if (route.ErrorBoundary || index === 0) {
      return (
        <RenderErrorBoundary
          location={state.location}
          revalidation={state.revalidation}
          error={error}
          component={errorElement}
          routeContext={{ outlet: null, matches }}
          onError={onError}
          onRendered={onRouteRendered}
        >
          {element}
        </RenderErrorBoundary>
      );
    }
    return element;
  }, pendingElement);
}

interface RenderErrorBoundaryProps {
  location: Location;
  revalidation: RouterState['revalidation'];
  /** The error the engine gives the route. */
  error: unknown;
  component: ReactNode;
  routeContext: RouteContextObject;
  onError?: RouterErrorHandler;
  /** Called with the route of the boundary when it commits without an error. */
  onRendered?: (routeId: string) => void;
  children: ReactNode;
}

interface RenderErrorBoundaryState {
  location: Location;
  revalidation: RouterState['revalidation'];
  error: unknown;
}

/**
 * Renders the error boundary of a route for the error of its loader, or an
 * error thrown while rendering below it. The error is dropped when the
 * location changes, or when a revalidation ends, so that the user can leave it.
 */
class RenderErrorBoundary extends Component<
  RenderErrorBoundaryProps,
  RenderErrorBoundaryState
> {
  constructor(props: RenderErrorBoundaryProps) {
    super(props);
    this.state = {
      location: props.location,
      revalidation: props.revalidation,
      error: props.error,
    };
  }

  static getDerivedStateFromError(error: unknown) {
    return { error };
  }

  static getDerivedStateFromProps(
    props: RenderErrorBoundaryProps,
    state: RenderErrorBoundaryState
  ): RenderErrorBoundaryState {
    if (
      state.location !== props.location ||
      (state.revalidation !== 'idle' && props.revalidation === 'idle')
    ) {
      return {
        error: props.error,
        location: props.location,
        revalidation: props.revalidation,
      };
    }
    // The error of the engine may be cleared without the location changing:
    // the error caught while rendering stays
    return {
      error: props.error !== undefined ? props.error : state.error,
      location: state.location,
      revalidation: props.revalidation || state.revalidation,
    };
  }

  // Fast Refresh mounts again a boundary that had caught an error: both
  // lifecycles tell that the routes below rendered without throwing
  componentDidMount() {
    this.reportRendered();
  }

  componentDidUpdate() {
    this.reportRendered();
  }

  private reportRendered() {
    if (this.state.error !== undefined || !this.props.onRendered) return;
    const { matches } = this.props.routeContext;
    const routeId = matches[matches.length - 1]?.route.id;
    if (routeId !== undefined) this.props.onRendered(routeId);
  }

  componentDidCatch(error: unknown, errorInfo: ErrorInfo) {
    const { matches } = this.props.routeContext;
    if (this.props.onError) {
      this.props.onError(error, {
        location: this.props.location,
        routeId: matches[matches.length - 1]?.route.id,
        errorInfo,
      });
    } else {
      console.error('The router caught an error while rendering', error);
    }
  }

  render() {
    if (this.state.error === undefined) return this.props.children;
    return (
      <RouteContext.Provider value={this.props.routeContext}>
        <RouteErrorContext.Provider value={this.state.error}>
          {this.props.component}
        </RouteErrorContext.Provider>
      </RouteContext.Provider>
    );
  }
}
