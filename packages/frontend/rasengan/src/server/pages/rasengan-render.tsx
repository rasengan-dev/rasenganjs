// The render function of the router's own engine (RFC-0018, ticket 15):
// `pages()` matched the path and ran the loaders; this file gives their result to
// the static router of `@rasenganjs/router`, then to the application's render entry.
import { compileRouter, preloadMatches } from '@rasenganjs/router';
import {
  createReactRoutes,
  createStaticRouter,
  RouterProvider,
} from '@rasenganjs/router/react';
import type { PageContext } from '@rasenganjs/router/server';
import type { RenderStreamFunction } from '../../entries/server/entry.server.js';
import { branchMetadata } from './branch-metadata.js';
import type { PageRenderOptions } from './react-router-render.js';

// In development, the browser gives errors to the overlay and its error
// boundary shows nothing: the server must render the same
const reportedInBrowser = () => {};

/** Renders a page that `pages()` prepared, with the routes the browser hydrates. */
export async function renderWithRasengan(
  page: PageContext,
  render: RenderStreamFunction,
  options: PageRenderOptions = {}
): Promise<Response> {
  const routes = createReactRoutes(compileRouter(page.router));
  await preloadMatches(page.url.pathname, routes);
  const router = createStaticRouter(routes, page);

  const { HydrationScripts } = page;

  return render(
    <RouterProvider router={router} onError={reportedInBrowser} />,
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
