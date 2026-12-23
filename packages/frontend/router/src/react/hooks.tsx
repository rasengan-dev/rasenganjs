/*
 * Adapted from React Router 8.5.5 (packages/react-router/lib/hooks.tsx;
 * packages/react-router/lib/dom/lib.tsx, useSearchParams and useBeforeUnload;
 * packages/react-router/lib/dom/dom.ts, createSearchParams),
 * https://github.com/remix-run/react-router
 *
 * Copyright (c) React Training LLC 2015-2019
 * Copyright (c) Remix Software Inc. 2020-2021
 * Copyright (c) Shopify Inc. 2022-2023
 *
 * Published under the MIT license. The full notice is in THIRD_PARTY_NOTICES.md,
 * at the root of this package.
 *
 * Rasengan: no fetchers, actions or submissions ([Decision 0028]), so no
 * `submitting` navigation state; `useBlocker()` holds push and replace
 * navigations only.
 */
import {
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { RouteMatch } from '../matcher/matcher.js';
import { getResolveToMatches } from '../matcher/matcher.js';
import {
  decodePath,
  matchPath,
  resolveTo,
  stripBasename,
  type Params,
  type Path,
  type PathMatch,
  type PathPattern,
  type To,
} from '../matcher/paths.js';
import type { Location, HistoryAction } from '../client/history.js';
import {
  IDLE_BLOCKER,
  normalizeTo,
  type Blocker,
  type BlockerFunction,
  type Navigation,
  type NavigateOptions as EngineNavigateOptions,
  type RevalidateOptions,
} from '../client/router.js';
import {
  AwaitContext,
  OutletContext,
  RouteContext,
  RouteErrorContext,
  useCurrentRouteId,
  useLocationContext,
  useRouterContext,
  useRouterStateContext,
} from './context.js';
import type { ReactRoute } from './route.js';
import type {
  LoaderData,
  NavigateTo,
  PageParams,
  PagePattern,
  RouteId,
  RouteLoaderData,
} from '../types/register.js';

/** How a relative destination resolves: from the route tree (`route`, the default) or the URL (`path`). */
export type RelativeRoutingType = 'route' | 'path';

export interface NavigateOptions {
  /** Replace the current entry of the history instead of adding one. */
  replace?: boolean;
  /** The state to keep with the new entry of the history. */
  state?: unknown;
  /** Keep the scroll position after the navigation. */
  preventScrollReset?: boolean;
  relative?: RelativeRoutingType;
}

export interface NavigateFunction {
  (to: NavigateTo, options?: NavigateOptions): Promise<void>;
  (delta: number): Promise<void>;
}

/** The location the page shows, without the base path. */
export function useLocation(): Location {
  return useLocationContext('useLocation()').location;
}

/** How the current location was reached: `POP`, `PUSH` or `REPLACE`. */
export function useNavigationType(): HistoryAction {
  return useLocationContext('useNavigationType()').navigationType;
}

/**
 * The navigation function. A relative destination resolves from the route
 * that calls the hook. The promise settles when the navigation is committed,
 * or interrupted by another one.
 */
export function useNavigate(): NavigateFunction {
  const { router } = useRouterContext('useNavigate()');
  const { matches } = useContext(RouteContext);
  const routeId = matches[matches.length - 1]?.route.id;

  return useCallback(
    ((to: To | number, options: NavigateOptions = {}) => {
      if (typeof to === 'number') return router.navigate(to);
      const engineOptions: EngineNavigateOptions = {
        ...options,
        fromRouteId: routeId,
      };
      return router.navigate(to, engineOptions);
    }) as NavigateFunction,
    [router, routeId]
  );
}

/**
 * A destination resolved from the route that calls the hook, without the base
 * path, as `<Link to>` resolves it.
 */
export function useResolvedPath(
  to: To,
  { relative }: { relative?: RelativeRoutingType } = {}
): Path {
  const { basename } = useRouterContext('useResolvedPath()');
  const state = useRouterStateContext('useResolvedPath()');
  const { matches } = useContext(RouteContext);
  const locationPathname =
    stripBasename(state.location.pathname, basename) || state.location.pathname;
  const routePathnames = JSON.stringify(getResolveToMatches(matches));

  return useMemo(
    () =>
      resolveTo(
        to,
        JSON.parse(routePathnames) as string[],
        locationPathname,
        relative === 'path'
      ),
    [to, routePathnames, locationPathname, relative]
  );
}

/** The `href` of a destination, base path included. */
export function useHref(
  to: To,
  { relative }: { relative?: RelativeRoutingType } = {}
): string {
  const { router } = useRouterContext('useHref()');
  const state = useRouterStateContext('useHref()');
  const { matches } = useContext(RouteContext);
  return router.createHref(
    normalizeTo(
      state.location,
      matches,
      router.basename,
      to,
      undefined,
      relative
    )
  );
}

/**
 * The parameters of the route that calls the hook, its parents' included.
 * Typed when given the pattern of the page: `useParams<'/users/:id'>()`.
 */
export function useParams<
  T extends Record<string, string | undefined> = Params,
>(): Readonly<Partial<T>>;
export function useParams<Pattern extends PagePattern>(): Readonly<
  PageParams<Pattern>
>;
export function useParams(): Params {
  const { matches } = useContext(RouteContext);
  return matches[matches.length - 1]?.params ?? {};
}

/** Matches a pattern against the current location, without the base path. */
export function useMatch(pattern: PathPattern | string): PathMatch | null {
  const { pathname } = useLocation();
  return useMemo(
    () => matchPath(pattern, decodePath(pathname)),
    // A pattern object is compared by its fields
    [typeof pattern === 'string' ? pattern : JSON.stringify(pattern), pathname]
  );
}

/** A matched route, as `useMatches()` gives it. */
export interface UIMatch<Data = unknown, Handle = unknown> {
  id: string;
  pathname: string;
  params: Params;
  loaderData: Data | undefined;
  handle: Handle;
}

function toUIMatch(
  match: RouteMatch<ReactRoute>,
  loaderData: Record<string, unknown>
): UIMatch {
  return {
    id: match.route.id,
    pathname: match.pathname,
    params: match.params,
    loaderData: loaderData[match.route.id],
    handle: match.route.handle,
  };
}

/** The matched branch, from the root to the leaf, with the data of each route. */
export function useMatches(): UIMatch[] {
  const { matches, loaderData } = useRouterStateContext('useMatches()');
  return useMemo(
    () => matches.map((match) => toUIMatch(match, loaderData)),
    [matches, loaderData]
  );
}

/** What the outlet of the route was given: `<Outlet context>`. */
export function useOutletContext<Context = unknown>(): Context {
  return useContext(OutletContext) as Context;
}

/** The element of the child route, or `null`. */
export function useOutlet(context?: unknown): React.ReactElement | null {
  const outlet = useContext(RouteContext).outlet;
  if (outlet && context !== undefined) {
    return createElement(OutletContext.Provider, { value: context }, outlet);
  }
  return outlet;
}

/** The navigation in progress: `idle` or `loading`, there is no `submitting` state. */
export function useNavigation(): Navigation<ReactRoute> {
  return useRouterStateContext('useNavigation()').navigation;
}

/**
 * The data of the route that calls the hook: what its loader returned.
 * `useLoaderData<typeof loader>()` gives it as it arrives in the browser.
 */
export function useLoaderData<T = unknown>(): LoaderData<T> {
  const state = useRouterStateContext('useLoaderData()');
  const routeId = useCurrentRouteId('useLoaderData()');
  return state.loaderData[routeId] as LoaderData<T>;
}

/**
 * The data of a route of the current branch, by its identifier: typed from
 * the registered modules, or from `useRouteLoaderData<typeof loader>(id)`.
 */
export function useRouteLoaderData<Id extends RouteId>(
  routeId: Id
): RouteLoaderData<Id> | undefined;
export function useRouteLoaderData<T>(
  routeId: RouteId
): LoaderData<T> | undefined;
export function useRouteLoaderData(routeId: string): unknown {
  const state = useRouterStateContext('useRouteLoaderData()');
  return state.loaderData[routeId];
}

/** The error the closest error boundary renders. */
export function useRouteError(): unknown {
  const error = useContext(RouteErrorContext);
  const state = useRouterStateContext('useRouteError()');
  const { matches } = useContext(RouteContext);
  const routeId = matches[matches.length - 1]?.route.id;
  if (error !== undefined) return error;
  return routeId ? state.errors?.[routeId] : undefined;
}

/** Reloads the data of the current page. */
export function useRevalidator(): {
  /** Every route whose `shouldRevalidate` accepts, or the routes given. */
  revalidate(options?: RevalidateOptions): Promise<void>;
  state: 'idle' | 'loading';
} {
  const { router } = useRouterContext('useRevalidator()');
  const state = useRouterStateContext('useRevalidator()');
  const revalidate = useCallback(
    (options?: RevalidateOptions) => router.revalidate(options),
    [router]
  );
  return useMemo(
    () => ({ revalidate, state: state.revalidation }),
    [revalidate, state.revalidation]
  );
}

let blockerId = 0;

/**
 * Holds the push and replace navigations of the application while
 * `shouldBlock` says so, for example while a form is being filled. Back and
 * forward navigations are not held ([Decision 0028]): use `useBeforeUnload()`
 * for leaving the page.
 */
export function useBlocker(shouldBlock: boolean | BlockerFunction): Blocker {
  const { router, basename } = useRouterContext('useBlocker()');
  const state = useRouterStateContext('useBlocker()');
  const [blockerKey, setBlockerKey] = useState('');

  const blockerFunction = useCallback<BlockerFunction>(
    (args) => {
      if (typeof shouldBlock !== 'function') return Boolean(shouldBlock);
      // The locations as the application sees them, without the base path
      const strip = (location: Location): Location => ({
        ...location,
        pathname:
          stripBasename(location.pathname, basename) || location.pathname,
      });
      return shouldBlock({
        currentLocation: strip(args.currentLocation),
        nextLocation: strip(args.nextLocation),
        historyAction: args.historyAction,
      });
    },
    [basename, shouldBlock]
  );

  useEffect(() => {
    const key = String(++blockerId);
    setBlockerKey(key);
    return () => router.deleteBlocker(key);
  }, [router]);

  useEffect(() => {
    if (blockerKey !== '') router.getBlocker(blockerKey, blockerFunction);
  }, [router, blockerKey, blockerFunction]);

  return (blockerKey && state.blockers.get(blockerKey)) || IDLE_BLOCKER;
}

/** Calls `callback` when the page is about to be left: reload, close, another site. */
export function useBeforeUnload(
  callback: (event: BeforeUnloadEvent) => unknown,
  options?: { capture?: boolean }
): void {
  const capture = options?.capture;
  useEffect(() => {
    const opts = capture != null ? { capture } : undefined;
    window.addEventListener('beforeunload', callback, opts);
    return () => window.removeEventListener('beforeunload', callback, opts);
  }, [callback, capture]);
}

/** What `useSearchParams()` and `createSearchParams()` take. */
export type URLSearchParamsInit =
  | string
  | [string, string][]
  | Record<string, string | string[]>
  | URLSearchParams;

/**
 * `new URLSearchParams(init)`, which also takes an array of values for a key
 * in the object form.
 */
export function createSearchParams(
  init: URLSearchParamsInit = ''
): URLSearchParams {
  return new URLSearchParams(
    typeof init === 'string' ||
      Array.isArray(init) ||
      init instanceof URLSearchParams
      ? init
      : Object.keys(init).reduce<[string, string][]>((pairs, key) => {
          const value = init[key]!;
          return pairs.concat(
            Array.isArray(value)
              ? value.map((v): [string, string] => [key, v])
              : [[key, value]]
          );
        }, [])
  );
}

export type SetURLSearchParams = (
  next:
    URLSearchParamsInit | ((previous: URLSearchParams) => URLSearchParamsInit),
  options?: NavigateOptions
) => Promise<void>;

/**
 * The search parameters of the current location, and the function that
 * navigates to new ones. `defaultInit` fills the keys the URL does not have,
 * until the parameters are set once.
 */
export function useSearchParams(
  defaultInit?: URLSearchParamsInit
): [URLSearchParams, SetURLSearchParams] {
  const defaultSearchParams = useRef(createSearchParams(defaultInit));
  const hasSetSearchParams = useRef(false);
  const location = useLocation();

  const searchParams = useMemo(() => {
    const params = createSearchParams(location.search);
    if (!hasSetSearchParams.current) {
      defaultSearchParams.current.forEach((_, key) => {
        if (!params.has(key)) {
          defaultSearchParams.current
            .getAll(key)
            .forEach((value) => params.append(key, value));
        }
      });
    }
    return params;
  }, [location.search]);

  const navigate = useNavigate();
  const setSearchParams = useCallback<SetURLSearchParams>(
    (next, options) => {
      const params = createSearchParams(
        typeof next === 'function'
          ? next(new URLSearchParams(searchParams))
          : next
      );
      hasSetSearchParams.current = true;
      return navigate(`?${params}`, options);
    },
    [navigate, searchParams]
  );

  return [searchParams, setSearchParams];
}

/** The value the closest `<Await>` resolved to. */
export function useAsyncValue(): unknown {
  const settled = useContext(AwaitContext);
  return settled?.status === 'fulfilled' ? settled.value : undefined;
}

/** The reason the promise of the closest `<Await>` was rejected. */
export function useAsyncError(): unknown {
  const settled = useContext(AwaitContext);
  return settled?.status === 'rejected' ? settled.reason : undefined;
}
