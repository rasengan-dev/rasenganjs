// React Router in the browser, the default engine. With `sageMode.router:
// 'rasengan'`, the build reads `./rasengan.tsx` in place of this file. RFC-0018,
// ticket 16 removes it.
import { createBrowserRouter, RouterProvider } from 'react-router';
import {
  createDataStrategy,
  isStaticBuild,
  readHydrationData,
} from '@rasenganjs/router/client';
import {
  generateRoutes,
  preloadMatches,
} from '../../../routing/utils/generate-routes.js';
import {
  toReactRouterError,
  toReactRouterErrors,
  toReactRouterRedirect,
} from '../../../routing/utils/react-router-errors.js';
import type { CreateClientRouter } from './types.js';

export const createClientRouter: CreateClientRouter = async (
  appRouter,
  { isSpaMode, preload }
) => {
  // Generate routes for the browser routing
  const routes = generateRoutes(appRouter);

  if (preload) {
    // Preload lazy routes
    // We have to only preload the routes that are matched for the current URL
    // The remaining routing will be lazy loaded on the client after routes change
    await preloadMatches(window.location, routes);
  }

  // Hydration data: the turbo-stream the server, or the static generation,
  // wrote in the page (RFC-0018, tickets 07 and 10), decoded before the
  // router starts
  const hydration = await readHydrationData(window);
  const hydrationData = hydration
    ? {
        loaderData: hydration.loaderData,
        errors: toReactRouterErrors(hydration.errors),
      }
    : undefined;

  // Create router. Server loaders run on the server: one data request per
  // navigation loads their data (RFC-0018, ticket 09). A generated page or a
  // single-page application may have no server: the request then asks for
  // the static `.data` file of the page (ticket 10)
  const router = createBrowserRouter(routes, {
    hydrationData,
    dataStrategy: createDataStrategy({
      toError: toReactRouterError,
      toRedirect: toReactRouterRedirect,
      static: isSpaMode || isStaticBuild(window),
    }),
  });

  return () => <RouterProvider router={router} />;
};
