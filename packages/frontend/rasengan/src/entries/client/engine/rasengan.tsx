// The router of `@rasenganjs/router` in the browser, with `sageMode.router:
// 'rasengan'` (RFC-0018, ticket 15). Read by the build in place of
// `./react-router.tsx`.
import { hydrate } from '@rasenganjs/router/client';
import {
  RouterProvider,
  toError,
  type RouterErrorHandler,
} from '@rasenganjs/router/react';
import { errorStore } from '../../../routing/error-overlay/index.js';
import type { CreateClientRouter } from './types.js';

const showInOverlay: RouterErrorHandler = (error) => {
  errorStore.addError(toError(error), 'route');
};

export const createClientRouter: CreateClientRouter = async (
  appRouter,
  { isSpaMode, preload, devMode }
) => {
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
};
