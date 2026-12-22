// The compiled route tree as routes of the React bindings (RFC-0018, tickets 15
// and 16). Moved from `rasengan` (integration/generate-routes.test.ts and
// integration/default-layout.test.tsx), with `pages()` and the static router in
// place of React Router's static handler.
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  compileRouter,
  defineRouter,
  preloadMatches,
  RouterComponent,
  type LayoutComponent,
  type PageComponent,
  type RouteNode,
} from '../../index.js';
import { createMemoryHistory, createRouter } from '../../client.js';
import { pages, type PageContext } from '../../server.js';
import {
  createReactRoutes,
  createStaticRouter,
  Outlet,
  RouterProvider,
} from '../../react.js';

afterEach(() => vi.restoreAllMocks());

/** Requests a page: its status, its HTML and the data of its leaf route. */
async function get(router: RouterComponent, path: string) {
  let context: PageContext | undefined;
  const handler = pages({
    build: { router },
    onError: () => {},
    render: async (page) => {
      context = page;
      const routes = createReactRoutes(compileRouter(page.router));
      await preloadMatches(page.url.pathname, routes);
      return new Response(
        renderToStaticMarkup(
          <RouterProvider router={createStaticRouter(routes, page)} />
        ),
        { status: page.status }
      );
    },
  });
  const response = await handler({ request: new Request(`http://x${path}`) });
  const leaf = context?.matches.at(-1)?.route.id;
  return {
    status: response.status,
    html: await response.text(),
    data: (leaf === undefined ? undefined : context!.loaderData[leaf]) as any,
  };
}

function makeRouter(
  layout: LayoutComponent | RouteNode,
  pageList: Array<PageComponent | RouteNode>
) {
  const router = new RouterComponent();
  router.layout = layout as any;
  router.pages = pageList as any;
  router.routers = [];
  router.useParentLayout = true;
  return router;
}

function node(path: string, component: unknown, isLayout = false): RouteNode {
  return {
    path,
    segment: path,
    fullPath: path,
    isLayout,
    source: `/src/app/_routes${path === '/' ? '/index' : path}${isLayout ? '/layout.tsx' : '.page.tsx'}`,
    module: async () => (component ? { default: component } : {}),
  } as unknown as RouteNode;
}

const Layout: LayoutComponent = () => (
  <main>
    <Outlet />
  </main>
);
Layout.path = '/';

describe('createReactRoutes(): components in the configuration', () => {
  it('gives each route the identifier of its compiled route', () => {
    const Home: PageComponent = () => null;
    Home.path = '/';
    const Admin: LayoutComponent = () => null;
    Admin.path = '/admin';
    const router = makeRouter(Layout, [Home]);
    router.routers = [makeRouter(Admin, [Home])];

    const idsOf = (routes: Array<{ id?: string; children?: any[] }>): any[] =>
      routes.map((route) => [route.id, idsOf(route.children ?? [])]);
    const tree = compileRouter(router);
    expect(idsOf(createReactRoutes(tree))).toEqual(idsOf(tree));
  });

  it('gives a page the parameters of its path, in its loader and its props', async () => {
    const Profile: PageComponent = ({ name, params }: any) => (
      <p>{`${name} ${params.id}`}</p>
    );
    Profile.path = '/profile/:id';
    Profile.loader = async ({ params }) => ({
      props: { name: `user${params.id}` },
    });
    const { status, html } = await get(
      makeRouter(Layout, [Profile]),
      '/profile/42'
    );
    expect(status).toBe(200);
    expect(html).toBe('<main><p>user42 42</p></main>');
  });

  it('renders the child route of a router without a layout of its own', async () => {
    const Home: PageComponent = () => <p>home page</p>;
    Home.path = '/';
    const router = await defineRouter({ pages: [Home] })(RouterComponent);
    expect(await get(router, '/')).toMatchObject({
      status: 200,
      html: '<p>home page</p>',
    });
  });
});

describe('createReactRoutes(): file-based routing', () => {
  const Home = Object.assign(() => <p>home</p>, {
    metadata: { title: 'Home' },
  });

  it('renders a page with its metadata', async () => {
    const router = makeRouter(node('/', Layout, true), [node('/', Home)]);
    const { status, html, data } = await get(router, '/');
    expect(status).toBe(200);
    expect(html).toBe('<main><p>home</p></main>');
    expect(data.meta.title).toBe('Home');
  });

  it('warns and renders the child route when a layout has no default export', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const router = makeRouter(node('/', undefined, true), [node('/', Home)]);
    expect((await get(router, '/')).html).toBe('<p>home</p>');
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('Layout component is not exported by default')
    );
  });

  it('warns and renders nothing when a page has no default export', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const router = makeRouter(node('/', Layout, true), [
      node('/broken', undefined),
    ]);
    expect(await get(router, '/broken')).toMatchObject({
      status: 200,
      html: '<main></main>',
    });
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('Page component is not exported by default')
    );
  });

  it('converts an MDX page', async () => {
    const guide = {
      type: 'MDXPageComponent',
      Renderer: () => <p>guide</p>,
      config: {},
      toc: [],
      raw: '',
      Content: '',
      metadata: { path: '/guide', metadata: { title: 'MDX Guide' } },
    };
    const router = makeRouter(node('/', Layout, true), [node('/guide', guide)]);
    const { status, html, data } = await get(router, '/guide');
    expect(status).toBe(200);
    expect(html).toContain('<p>guide</p>');
    expect(data.meta.title).toBe('MDX Guide');
  });
});

describe('createReactRoutes(): when the loader of a page runs again', () => {
  async function start() {
    const loader = vi.fn(async () => ({ props: {} }));
    const Page: PageComponent = Object.assign(() => null, {
      path: '/items/:id',
      loader,
    });
    const router = createRouter({
      routes: createReactRoutes(compileRouter(makeRouter(Layout, [Page]))),
      history: createMemoryHistory({ initialEntries: ['/items/1?tab=a'] }),
    });
    await vi.waitFor(() => expect(router.state.initialized).toBe(true));
    loader.mockClear();
    return { router, loader };
  }

  it.each([
    ['another path', '/items/2', 1],
    ['the same URL again', '/items/1?tab=a', 1],
    ['another search', '/items/1?tab=b', 0],
    ['another hash', '/items/1?tab=a#end', 0],
  ])('on a navigation to %s', async (_name, to, runs) => {
    const { router, loader } = await start();
    await router.navigate(to);
    expect(loader).toHaveBeenCalledTimes(runs);
  });

  it('on revalidate(), and revalidate({ routes }) when it is given', async () => {
    const { router, loader } = await start();
    await router.revalidate();
    expect(loader).toHaveBeenCalledTimes(1);
    await router.revalidate({ routes: ['/items/:id'] });
    expect(loader).toHaveBeenCalledTimes(2);
    await router.revalidate({ routes: ['another'] });
    expect(loader).toHaveBeenCalledTimes(2);
  });
});
