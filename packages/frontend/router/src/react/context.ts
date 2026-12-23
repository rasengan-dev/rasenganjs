/*
 * Adapted from React Router 8.5.5 (packages/react-router/lib/context.ts),
 * https://github.com/remix-run/react-router
 *
 * Copyright (c) React Training LLC 2015-2019
 * Copyright (c) Remix Software Inc. 2020-2021
 * Copyright (c) Shopify Inc. 2022-2023
 *
 * Published under the MIT license. The full notice is in THIRD_PARTY_NOTICES.md,
 * at the root of this package.
 *
 * Rasengan: one router context and one state context, no fetchers, no view
 * transitions, no routes rendered outside a data router.
 */
import { createContext, useContext, type Context, type ErrorInfo } from 'react';
import type { RouteMatch } from '../matcher/matcher.js';
import type { HistoryAction, Location } from '../client/history.js';
import type { Router, RouterState } from '../client/router.js';
import type { ReactRoute } from './route.js';

// The contexts, shared by every copy of the router: an application bundle holds
// its own copy next to the one `rasengan` renders with on the server, and an
// `<Outlet />` of one must read what the provider of the other gives. Without
// this, it silently renders nothing.
const CONTEXTS = Symbol.for('rasengan.router.contexts');

function sharedContext<T>(name: string, defaultValue: T): Context<T> {
  const holder = globalThis as unknown as Record<
    symbol,
    Record<string, Context<unknown>> | undefined
  >;
  const contexts = (holder[CONTEXTS] ??= {});
  if (!contexts[name]) {
    contexts[name] = createContext<unknown>(defaultValue);
    contexts[name].displayName = name;
  }
  return contexts[name] as Context<T>;
}

/** What `onError` receives with an error. */
export interface RouterErrorInfo {
  /** The location the page showed when the error happened. */
  location: Location;
  /** The route whose loader or component failed, when it is known. */
  routeId?: string;
  /** Given for an error thrown while rendering. */
  errorInfo?: ErrorInfo;
}

/** Called with each error of a loader, and each error thrown while rendering a route. */
export type RouterErrorHandler = (
  error: unknown,
  info: RouterErrorInfo
) => void;

export interface RouterContextObject {
  router: Router<ReactRoute>;
  /** The base path, `/` when there is none. */
  basename: string;
  onError?: RouterErrorHandler;
}

export const RouterContext = sharedContext<RouterContextObject | null>(
  'Router',
  null
);

export const RouterStateContext = sharedContext<RouterState<ReactRoute> | null>(
  'RouterState',
  null
);

export interface LocationContextObject {
  /** The location, without the base path. */
  location: Location;
  navigationType: HistoryAction;
}

export const LocationContext = sharedContext<LocationContextObject | null>(
  'Location',
  null
);

export interface RouteContextObject {
  /** What `<Outlet />` renders: the child route, or `null`. */
  outlet: React.ReactElement | null;
  /** The matches from the root down to this route. */
  matches: RouteMatch<ReactRoute>[];
}

export const RouteContext = sharedContext<RouteContextObject>('Route', {
  outlet: null,
  matches: [],
});

/** The error an error boundary renders. */
export const RouteErrorContext = sharedContext<unknown>(
  'RouteError',
  undefined
);

export const OutletContext = sharedContext<unknown>('Outlet', null);

/** The settled value or error of the closest `<Await>`. */
export type AwaitContextObject =
  | { status: 'fulfilled'; value: unknown }
  | { status: 'rejected'; reason: unknown };

export const AwaitContext = sharedContext<AwaitContextObject | null>(
  'Await',
  null
);

export function useRouterContext(hookName: string): RouterContextObject {
  const context = useContext(RouterContext);
  if (!context) {
    throw new Error(`${hookName} must be used within a <RouterProvider>.`);
  }
  return context;
}

export function useRouterStateContext(
  hookName: string
): RouterState<ReactRoute> {
  const state = useContext(RouterStateContext);
  if (!state) {
    throw new Error(`${hookName} must be used within a <RouterProvider>.`);
  }
  return state;
}

export function useLocationContext(hookName: string): LocationContextObject {
  const context = useContext(LocationContext);
  if (!context) {
    throw new Error(`${hookName} must be used within a <RouterProvider>.`);
  }
  return context;
}

/** The identifier of the route that renders the caller. */
export function useCurrentRouteId(hookName: string): string {
  const { matches } = useContext(RouteContext);
  const id = matches[matches.length - 1]?.route.id;
  if (!id) {
    throw new Error(`${hookName} must be used within a route.`);
  }
  return id;
}
