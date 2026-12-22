// The router of the application in the browser (RFC-0018): `hydrate()` starts
// it from the page the server wrote.
import type { FunctionComponent } from 'react';
import type { RouterComponent } from '@rasenganjs/router';
import {
  hydrate,
  type Router,
  type RouterObserver,
} from '@rasenganjs/router/client';
import {
  isRouteErrorResponse,
  RouterProvider,
  toError,
  type ReactRoute,
  type RouterErrorHandler,
} from '@rasenganjs/router/react';
import { withBridge } from '../../devtools/bridge.js';

export interface ClientRouterOptions {
  /** A single-page application: no server answers data requests. */
  isSpaMode: boolean;
  /** Load the modules of the current page before the first render. */
  preload: boolean;
  /** Development: errors go to the devtools. */
  devMode: boolean;
}

/**
 * Gives the errors of the router to the devtools (RFC-0019, section 7).
 * `notFound()` is not an error: an event. React gives `errorInfo` only for an
 * error thrown while rendering, so any other error comes from a loader, a
 * thrown `Response` included.
 */
export const showInDevtools: RouterErrorHandler = (
  error,
  { location, routeId, errorInfo }
) => {
  withBridge((bridge) => {
    // Before `toError()`, which would make it a plain error
    if (isRouteErrorResponse(error) && error.status === 404) {
      bridge.record({
        type: 'not-found',
        time: Date.now(),
        path: location.pathname + location.search + location.hash,
        routeId,
      });
      return;
    }
    bridge.report(toError(error), errorInfo ? 'render' : 'loader', {
      routeId,
      componentStack: errorInfo?.componentStack ?? undefined,
    });
  });
};

/**
 * Each navigation and each loader goes to the event log of the devtools
 * (RFC-0019, section 4). The events of the router have the shape of the
 * bridge's.
 */
const recordInDevtools: RouterObserver = (event) => {
  withBridge((bridge) => bridge.record(event));
};

/** A fixed render error leaves the devtools (RFC-0019, section 8). */
const renderedInDevtools = (routeId: string) => {
  withBridge((bridge) => bridge.routeRendered(routeId));
};

/** Starts the router in the browser, and gives the component that renders it. */
export async function createClientRouter(
  appRouter: RouterComponent,
  { isSpaMode, preload, devMode }: ClientRouterOptions
): Promise<{ router: Router<ReactRoute>; Component: FunctionComponent }> {
  const router = await hydrate(appRouter, {
    // Otherwise the page says whether it was generated at build time
    static: isSpaMode || undefined,
    preload,
    observe: devMode ? recordInDevtools : undefined,
  });

  const Component = () => (
    <RouterProvider
      router={router}
      onError={devMode ? showInDevtools : undefined}
      onRouteRendered={devMode ? renderedInDevtools : undefined}
      // When `Pending` shows and how long the page takes to render (RFC-0019, ticket 13)
      observe={devMode ? recordInDevtools : undefined}
    />
  );
  return { router, Component };
}
