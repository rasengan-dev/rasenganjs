import { describe, it, expect } from 'vitest';
import { createStaticHandler } from 'react-router';
import {
  handleDataRequest,
  handleRouterDataRequest,
  handleSpaModeRequest,
} from '../../server/dev/handlers.js';
import { RouterComponent } from '@rasenganjs/router';
import type { LayoutComponent, PageComponent } from '../../routing/types.js';
import { generateRoutes } from '../../routing/utils/generate-routes.js';

function makeRouter(pages: PageComponent[]) {
  const Layout: LayoutComponent = () => null;
  Layout.path = '/';
  const router = new RouterComponent();
  router.layout = Layout;
  router.pages = pages;
  router.routers = [];
  router.useParentLayout = true;
  return router;
}

function homePage(): PageComponent {
  const Home: PageComponent = () => null;
  Home.path = '/';
  Home.loader = async () => ({ props: { greeting: 'hi' } });
  return Home;
}

describe('handleDataRequest', () => {
  it('returns the loader data as JSON for a GET data request', async () => {
    const router = makeRouter([homePage()]);
    const handler = createStaticHandler(generateRoutes(router));

    // The root page here is an index route ("/") — react-router's own
    // convention only targets an index route's own data (rather than its
    // parent layout's) when the request carries a naked `?index` query
    // param; without it, queryRoute() resolves to the last
    // *path-contributing* match, i.e. the layout. See getTargetMatch() in
    // react-router's router.js.
    const response = await handleDataRequest(
      new Request('http://x/.data?index'),
      handler
    );

    expect(response.headers.get('Content-Type')).toBe('application/json');
    const body = await response.json();
    expect(body.props.greeting).toBe('hi');
  });

  it('strips the ".data" suffix before matching the route', async () => {
    const Profile: PageComponent = () => null;
    Profile.path = '/profile';
    Profile.loader = async () => ({ props: { ok: true } });

    const router = makeRouter([homePage(), Profile]);
    const handler = createStaticHandler(generateRoutes(router));

    const response = await handleDataRequest(
      new Request('http://x/profile.data'),
      handler
    );

    const body = await response.json();
    expect(body.props.ok).toBe(true);
  });

  it('returns the thrown Response as-is for a genuinely unmatched route (catch-all 404)', async () => {
    const router = makeRouter([homePage()]);
    const handler = createStaticHandler(generateRoutes(router));

    const response = await handleDataRequest(
      new Request('http://x/does-not-exist.data'),
      handler
    );

    expect(response.status).toBe(404);
  });
});

describe('handleSpaModeRequest', () => {
  it('renders the template via the module runner and returns a 200 HTML Response', async () => {
    const Template = ({ Head, Body }: any) => (
      <html>
        <Head />
        <Body />
      </html>
    );

    const fakeRunner = {
      import: async (_path: string) => ({ default: Template }),
    } as any;

    const response = await handleSpaModeRequest(fakeRunner, {
      rootPath: '/app',
      __dirname: '/pkg',
      config: {} as any,
    });

    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('<html>');
  });
});

describe('handleRouterDataRequest', () => {
  it('answers 404 for a path that matches no page, without running a loader', async () => {
    let ran = false;
    const Layout: LayoutComponent = () => null;
    Layout.path = '/app';
    const Page: PageComponent = () => null;
    Page.path = '/about';
    Page.loader = async () => {
      ran = true;
      return { props: {} };
    };
    const router = new RouterComponent();
    router.layout = Layout;
    router.pages = [Page];
    router.routers = [];
    router.useParentLayout = true;

    const response = await handleRouterDataRequest(
      new Request('http://x/elsewhere.data'),
      router
    );

    expect(response.status).toBe(404);
    expect(ran).toBe(false);
  });

  it('answers with the loader data of a matched page', async () => {
    const Profile: PageComponent = () => null;
    Profile.path = '/profile';
    Profile.loader = async () => ({ props: { ok: true } });

    const response = await handleRouterDataRequest(
      new Request('http://x/profile.data'),
      makeRouter([homePage(), Profile])
    );

    expect((await response.json()).props.ok).toBe(true);
  });
});
