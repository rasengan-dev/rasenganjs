// Starting the router in the browser (RFC-0018, ticket 15): from the
// application's router and the data the server wrote in the page, to an engine
// ready for its first render.
import { compileRouter } from '../building/compile-router.js';
import { preloadMatches } from '../building/preload-matches.js';
import type { RouterComponent } from '../model/router-component.js';
import { createBrowserRouter, type ReactRoute } from '../react/route.js';
import { createReactRoutes } from '../react/rasengan/routes.js';
import { createDataStrategy } from './data-strategy.js';
import { isStaticBuild, readHydrationData } from './hydration.js';
import type { Router, RouterObserver } from './router.js';

export interface HydrateOptions {
  /**
   * No server answers data requests: the data of a page comes from the `.data`
   * file written next to it. Read from the page by default; set it for a
   * single-page application.
   */
  static?: boolean;
  /**
   * Loads the modules of the current page first, on by default: rendering
   * then matches what the server rendered.
   */
  preload?: boolean;
  /**
   * Follows each navigation and each loader: `rasengan` gives the bridge of
   * its devtools in development (RFC-0019, section 4).
   */
  observe?: RouterObserver;
}

/**
 * Prepares the application's router in the browser: compiles its routes, loads
 * the modules of the current page, reads the hydration data, and creates the
 * engine. Give the result to `<RouterProvider>`, then hydrate the document.
 */
export async function hydrate(
  router: RouterComponent,
  options: HydrateOptions = {}
): Promise<Router<ReactRoute>> {
  const routes = createReactRoutes(compileRouter(router));
  const [hydrationData] = await Promise.all([
    readHydrationData(window),
    options.preload === false
      ? undefined
      : preloadMatches(window.location, routes),
  ]);

  return createBrowserRouter(routes, {
    hydrationData,
    observe: options.observe,
    dataStrategy: createDataStrategy({
      static: options.static ?? isStaticBuild(window),
      observe: options.observe,
    }),
  });
}
