// The render function `rasengan` gives `pages()` (RFC-0018, ticket 06), as long
// as React Router renders: `pages()` matched the path and ran the loaders; this
// file hands their result to React Router's static router, then to the
// application's render entry, with the hydration scripts of `pages()` in place
// of React Router's own (ticket 07). `rasengan-render.tsx` does the same with the
// router's own engine, and ticket 16 removes this file.
import {
  createStaticHandler,
  createStaticRouter,
  StaticRouterProvider,
  type StaticHandlerContext,
} from 'react-router';
import type { PageContext } from '@rasenganjs/router/server';
import {
  generateRoutes,
  preloadMatches,
} from '../../routing/utils/generate-routes.js';
import { toReactRouterErrors } from '../../routing/utils/react-router-errors.js';
import { branchMetadata } from './branch-metadata.js';
import type { RenderStreamFunction } from '../../entries/server/entry.server.js';

type RenderOptions = Parameters<RenderStreamFunction>[1];

/** What the render entry needs besides the page: assets, build and modules. */
export type PageRenderOptions = Omit<
  RenderOptions,
  'metadata' | 'statusCode' | 'responseHeaders' | 'hydrationScripts'
>;

type DataRoute = StaticHandlerContext['matches'][number]['route'];

function indexRoutes(
  routes: DataRoute[],
  index = new Map<string, DataRoute>()
): Map<string, DataRoute> {
  for (const route of routes) {
    index.set(route.id, route);
    if (route.children) indexRoutes(route.children as DataRoute[], index);
  }
  return index;
}

/**
 * Renders a page that `pages()` prepared with React Router's static router: the
 * same React Router routes as the browser, their lazy parts loaded, and a
 * static context built from the page's matches, data, errors and status.
 */
export async function renderWithReactRouter(
  page: PageContext,
  render: RenderStreamFunction,
  options: PageRenderOptions = {}
): Promise<Response> {
  const routes = generateRoutes(page.router);
  await preloadMatches(page.url.pathname, routes);

  const handler = createStaticHandler(routes);
  const { dataRoutes } = handler;
  const byId = indexRoutes(dataRoutes as DataRoute[]);

  const matches = page.matches.map((match) => {
    const route = byId.get(match.route.id);
    if (!route) {
      throw new Error(
        `No React Router route for the route "${match.route.id}"`
      );
    }
    return {
      params: match.params,
      pathname: match.pathname,
      pathnameBase: match.pathnameBase,
      route,
    };
  }) as StaticHandlerContext['matches'];

  const context: StaticHandlerContext = {
    basename: '/',
    location: {
      pathname: page.url.pathname,
      search: page.url.search,
      hash: '',
      state: null,
      key: 'default',
    } as StaticHandlerContext['location'],
    matches,
    loaderData: page.loaderData,
    actionData: null,
    errors: toReactRouterErrors(page.errors),
    statusCode: page.status,
    loaderHeaders: {},
    actionHeaders: {},
    // How the static router matches a location, as React Router's own
    // static handler gives it
    _match: (location) => handler.match(location),
  };

  const router = createStaticRouter(dataRoutes, context);

  const { HydrationScripts } = page;

  // React Router's hydration data is plain JSON: the router writes its own,
  // in turbo-stream
  return render(
    <StaticRouterProvider router={router} context={context} hydrate={false} />,
    {
      ...options,
      metadata: branchMetadata(
        page.matches.map((match) => match.route.id),
        page.loaderData
      ),
      statusCode: page.status,
      responseHeaders: Object.fromEntries(page.headers),
      hydrationScripts: <HydrationScripts />,
    }
  );
}
