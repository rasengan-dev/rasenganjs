import { describe, it, expect } from 'vitest';
import { createStaticHandler, type StaticHandlerContext } from 'react-router';
import {
  compileRouter,
  RouterComponent,
  type CompiledRoute,
  type RouteNode,
} from '@rasenganjs/router';
import { generateRoutes } from '../../routing/utils/generate-routes.js';
import type {
  LayoutComponent,
  PageComponent,
  RouteObject,
} from '../../routing/types.js';

// The React Router adapter of the compiled route tree (RFC-0018, ticket 04).
// The shape of the tree is tested in the router (compile-router.test.ts); here,
// what React Router does with the routes generateRoutes() builds from it.

// query()/queryRoute() never render components — they only run loaders —
// so these fixtures don't need to produce meaningful JSX, just the static
// properties (.path, .metadata, .loader) generateRoutes() reads.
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
  Home.metadata = { title: 'Home' };
  return Home;
}

// Both the layout and the page have their own loader/loaderData entry —
// the last match is always the leaf (the actual page), same technique
// extractMetaFromRRContext() itself uses to pick the right one.
function leafLoaderData(context: StaticHandlerContext): any {
  const leaf = context.matches[context.matches.length - 1];
  return context.loaderData[leaf.route.id];
}

describe('generateRoutes: React Router routes from the compiled tree', () => {
  it('a matched page resolves with statusCode 200 and its loader data', async () => {
    const router = makeRouter([homePage()]);
    const routes = generateRoutes(router);
    const handler = createStaticHandler(routes);

    const context = (await handler.query(
      new Request('http://x/')
    )) as StaticHandlerContext;

    expect(context.statusCode).toBe(200);
    expect(leafLoaderData(context).meta.title).toBe('Home');
  });

  it('a genuinely unmatched path resolves with statusCode 404 via the catch-all (regression: the catch-all used to always report 200)', async () => {
    const router = makeRouter([homePage()]);
    const routes = generateRoutes(router);
    const handler = createStaticHandler(routes);

    const context = (await handler.query(
      new Request('http://x/does-not-exist')
    )) as StaticHandlerContext;

    expect(context.statusCode).toBe(404);
  });

  it('a dynamic-segment page exposes matched params to its loader', async () => {
    const Profile: PageComponent = () => null;
    Profile.path = '/profile/:id';
    Profile.loader = async ({ params }) => ({ props: { id: params.id } });

    const router = makeRouter([homePage(), Profile]);
    const routes = generateRoutes(router);
    const handler = createStaticHandler(routes);

    const context = (await handler.query(
      new Request('http://x/profile/42')
    )) as StaticHandlerContext;

    expect(context.statusCode).toBe(200);
    expect(leafLoaderData(context).props.id).toBe('42');
  });

  it("a loader's redirect becomes a 302 Response with a Location header", async () => {
    const Old: PageComponent = () => null;
    Old.path = '/old';
    Old.loader = async () => ({ redirect: '/new' });

    const router = makeRouter([homePage(), Old]);
    const routes = generateRoutes(router);
    const handler = createStaticHandler(routes);

    const result = await handler.query(new Request('http://x/old'));

    expect(result).toBeInstanceOf(Response);
    const response = result as Response;
    expect(response.status).toBe(302);
    expect(response.headers.get('Location')).toBe('/new');
  });

  it('a page loader error is caught and surfaced as loaderData with an empty props/default meta, not a thrown exception', async () => {
    const Bad: PageComponent = () => null;
    Bad.path = '/bad';
    Bad.loader = async () => {
      throw new Error('loader exploded');
    };

    const router = makeRouter([homePage(), Bad]);
    const routes = generateRoutes(router);
    const handler = createStaticHandler(routes);

    const context = (await handler.query(
      new Request('http://x/bad')
    )) as StaticHandlerContext;

    // createLoaderFunction() swallows the throw and returns a fallback
    // payload (see generate-routes.tsx) rather than letting it bubble
    // into an error boundary.
    expect(context.statusCode).toBe(200);
    expect(leafLoaderData(context).props).toEqual({});
  });

  it('gives each React Router route the identifier of its compiled route', () => {
    const Child: LayoutComponent = () => null;
    Child.path = '/admin';
    const child = new RouterComponent();
    child.layout = Child;
    child.pages = [homePage()];
    child.routers = [];
    child.useParentLayout = true;

    const router = makeRouter([homePage()]);
    router.routers = [child];

    const idsOf = (routes: Array<RouteObject | CompiledRoute>): unknown[] =>
      routes.map((route) => [route.id, idsOf(route.children ?? [])]);

    expect(idsOf(generateRoutes(router))).toEqual(idsOf(compileRouter(router)));
  });

  it('uses the default meta ("Not Found") for the catch-all', async () => {
    const routes = generateRoutes(makeRouter([homePage()]));
    const handler = createStaticHandler(routes);

    const context = (await handler.query(
      new Request('http://x/nope')
    )) as StaticHandlerContext;

    expect(context.statusCode).toBe(404);
    expect(leafLoaderData(context).meta.title).toBe('Not Found');
  });
});

describe('generateRoutes: file-based routing (RouteNode layout/pages)', () => {
  function fileLayout(overrides: Partial<RouteNode> = {}): RouteNode {
    const Layout: LayoutComponent = () => null;
    return {
      path: '/',
      segment: '',
      fullPath: '/',
      isLayout: true,
      source: '/src/app/_routes/layout.tsx',
      module: () => Promise.resolve({ default: Layout }),
      ...overrides,
    } as RouteNode;
  }

  function filePage(path: string, metadata = {}): RouteNode {
    const Page: PageComponent = () => null;
    Page.metadata = metadata;
    return {
      path,
      segment: path,
      fullPath: path,
      isLayout: false,
      source: `/src/app/_routes${path}/page.tsx`,
      module: () => Promise.resolve({ default: Page }),
    } as RouteNode;
  }

  function makeRouter(pages: RouteNode[], layout = fileLayout()) {
    const router = new RouterComponent();
    router.layout = layout as any;
    router.pages = pages as any;
    router.routers = [];
    router.useParentLayout = true;
    return router;
  }

  it('resolves a matched file-based page with statusCode 200 and its metadata', async () => {
    const router = makeRouter([filePage('/', { title: 'Home' })]);
    const routes = generateRoutes(router);
    const handler = createStaticHandler(routes);

    const context = (await handler.query(
      new Request('http://x/')
    )) as StaticHandlerContext;

    expect(context.statusCode).toBe(200);
    expect(leafLoaderData(context).meta.title).toBe('Home');
  });

  it('warns and falls back to <Outlet/> when a file-based layout has no default export', async () => {
    const router = makeRouter(
      [filePage('/')],
      fileLayout({ module: () => Promise.resolve({} as any) })
    );
    const routes = generateRoutes(router);
    const handler = createStaticHandler(routes);

    await expect(handler.query(new Request('http://x/'))).resolves.toBeTruthy();
  });

  it('warns and renders nothing when a file-based page has no default export', async () => {
    const NoDefaultPage: RouteNode = {
      path: '/broken',
      segment: '/broken',
      fullPath: '/broken',
      isLayout: false,
      source: '/src/app/_routes/broken/page.tsx',
      module: () => Promise.resolve({} as any),
    } as RouteNode;

    const router = makeRouter([NoDefaultPage]);
    const routes = generateRoutes(router);
    const handler = createStaticHandler(routes);

    const context = (await handler.query(
      new Request('http://x/broken')
    )) as StaticHandlerContext;

    expect(context.statusCode).toBe(200);
  });

  it('detects and converts an MDX file-based page', async () => {
    const MdxPage = {
      type: 'MDXPageComponent',
      Renderer: () => null,
      config: {},
      toc: [],
      raw: '',
      Content: '',
      metadata: { path: '/guide', metadata: { title: 'MDX Guide' } },
    };

    const MdxNode: RouteNode = {
      path: '/guide',
      segment: '/guide',
      fullPath: '/guide',
      isLayout: false,
      source: '/src/app/_routes/guide/page.mdx',
      module: () => Promise.resolve({ default: MdxPage as any }),
    } as RouteNode;

    const router = makeRouter([MdxNode]);
    const routes = generateRoutes(router);
    const handler = createStaticHandler(routes);

    const context = (await handler.query(
      new Request('http://x/guide')
    )) as StaticHandlerContext;

    expect(context.statusCode).toBe(200);
    expect(leafLoaderData(context).meta.title).toBe('MDX Guide');
  });
});
