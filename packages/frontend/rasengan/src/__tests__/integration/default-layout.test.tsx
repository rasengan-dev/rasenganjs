import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import {
  createStaticHandler,
  createStaticRouter,
  StaticRouterProvider,
  type StaticHandlerContext,
} from 'react-router';
import {
  defineRouter,
  RouterComponent,
  type PageComponent,
} from '@rasenganjs/router';
import { generateRoutes } from '../../routing/utils/generate-routes.js';

// The router's DefaultLayout is only a marker (RFC-0018, ticket 02):
// generateRoutes() must render the child route in its place.
describe('a router without a layout of its own', () => {
  it('renders its page through the default layout', async () => {
    const Home: PageComponent = () => <p>home page</p>;
    Home.path = '/';
    Home.metadata = { title: 'Home' };

    const router = await defineRouter({ pages: [Home] })(RouterComponent);
    const handler = createStaticHandler(generateRoutes(router));
    const context = (await handler.query(
      new Request('http://x/')
    )) as StaticHandlerContext;
    const staticRouter = createStaticRouter(handler.dataRoutes, context);

    const html = renderToString(
      <StaticRouterProvider router={staticRouter} context={context} />
    );

    expect(context.statusCode).toBe(200);
    expect(html).toContain('<p>home page</p>');
  });
});
