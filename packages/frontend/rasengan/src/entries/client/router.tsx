// The router of the application in the browser (RFC-0018): `hydrate()` starts
// it from the page the server wrote.
import type { FunctionComponent } from 'react';
import type { RouterComponent } from '@rasenganjs/router';
import { hydrate } from '@rasenganjs/router/client';
import {
  RouterProvider,
  toError,
  type RouterErrorHandler,
} from '@rasenganjs/router/react';
import { errorStore } from '../../error-overlay/index.js';

export interface ClientRouterOptions {
  /** A single-page application: no server answers data requests. */
  isSpaMode: boolean;
  /** Load the modules of the current page before the first render. */
  preload: boolean;
  /** Development: errors go to the error overlay. */
  devMode: boolean;
}

const showInOverlay: RouterErrorHandler = (error) => {
  errorStore.addError(toError(error), 'route');
};

/** Starts the router in the browser, and gives the component that renders it. */
export async function createClientRouter(
  appRouter: RouterComponent,
  { isSpaMode, preload, devMode }: ClientRouterOptions
): Promise<FunctionComponent> {
  const router = await hydrate(appRouter, {
    // Otherwise the page says whether it was generated at build time
    static: isSpaMode || undefined,
    preload,
  });

  return () => (
    <RouterProvider
      router={router}
      onError={devMode ? showInOverlay : undefined}
    />
  );
}
