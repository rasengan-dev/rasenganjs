// The router of the application in the browser (RFC-0018): `hydrate()` starts
// it from the page the server wrote.
import type { FunctionComponent } from 'react';
import type { RouterComponent } from '@rasenganjs/router';
import { hydrate, type Router } from '@rasenganjs/router/client';
import {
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

// Every error of the router is a loader error until RFC-0019, ticket 04 tells
// them apart
const showInDevtools: RouterErrorHandler = (error, { routeId, errorInfo }) => {
  withBridge((bridge) =>
    bridge.report(toError(error), 'loader', {
      routeId,
      componentStack: errorInfo?.componentStack ?? undefined,
    })
  );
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
  });

  const Component = () => (
    <RouterProvider
      router={router}
      onError={devMode ? showInDevtools : undefined}
    />
  );
  return { router, Component };
}
