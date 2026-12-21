import { describe, expect, it } from 'vitest';
import { RouterComponent } from '../../model/router-component.js';
import { DefaultLayout } from '../../model/default-layout.js';
import type { LayoutComponent, PageComponent } from '../../model/types.js';
import type { RouteNode } from '../../building/flat-routes.js';
import { flatRoutes } from '../../building/flat-routes.js';
import {
  compileRouter,
  type CompiledRoute,
} from '../../building/compile-router.js';
import { listPaths } from '../../building/list-paths.js';
import { preloadMatches } from '../../building/preload-matches.js';
import { createMatcher } from '../../matcher/matcher.js';

// RFC-0018, ticket 04: compileRouter() gives the route tree that rasengan
// gave React Router (generateRoutes()), with stable identifiers.

function layout(path: string, extra: Partial<LayoutComponent> = {}) {
  const Layout: LayoutComponent = () => null;
  Layout.path = path;
  return Object.assign(Layout, extra);
}

function page(path: string, extra: Partial<PageComponent> = {}) {
  const Page: PageComponent = () => null;
  Page.path = path;
  return Object.assign(Page, extra);
}

function makeRouter(
  Layout: LayoutComponent | RouteNode,
  pages: Array<PageComponent | RouteNode>,
  options: { routers?: RouterComponent[]; useParentLayout?: boolean } = {}
) {
  const router = new RouterComponent();
  router.layout = Layout;
  router.pages = pages;
  router.routers = options.routers ?? [];
  router.useParentLayout = options.useParentLayout ?? true;
  return router;
}

/** The tree without components and modules, to compare its shape. */
function shapeOf(routes: CompiledRoute[]): unknown[] {
  return routes.map((route) => ({
    id: route.id,
    type: route.type,
    path: route.path,
    ...(route.index ? { index: true } : {}),
    fullPath: route.fullPath,
    ...(route.children ? { children: shapeOf(route.children) } : {}),
  }));
}

describe('compileRouter: configuration-based routing', () => {
  it('compiles the layout, the not-found route first, then the pages', () => {
    const tree = compileRouter(
      makeRouter(layout('/'), [page('/'), page('/about'), page('/users/:id')])
    );

    expect(shapeOf(tree)).toEqual([
      {
        id: 'layout',
        type: 'layout',
        path: '/',
        fullPath: '/',
        children: [
          { id: '*', type: 'not-found', path: '*', fullPath: '/*' },
          {
            id: '/',
            type: 'page',
            path: undefined,
            index: true,
            fullPath: '/',
          },
          { id: '/about', type: 'page', path: '/about', fullPath: '/about' },
          {
            id: '/users/:id',
            type: 'page',
            path: '/users/:id',
            fullPath: '/users/:id',
          },
        ],
      },
    ]);
  });

  it('makes page paths relative under a layout with a path of its own', () => {
    const tree = compileRouter(
      makeRouter(layout('/admin'), [page('/'), page('/users')])
    );

    expect(shapeOf(tree)[0]).toMatchObject({
      id: 'admin/layout',
      fullPath: '/admin',
      children: [
        { id: 'admin/*', fullPath: '/admin/*' },
        { id: '/admin', index: true, fullPath: '/admin' },
        { id: '/admin/users', path: 'users', fullPath: '/admin/users' },
      ],
    });
  });

  it("uses the page's id when it sets one", () => {
    const tree = compileRouter(
      makeRouter(layout('/'), [page('/about', { id: 'about-page' })])
    );

    expect(tree[0]!.children![1]!.id).toBe('about-page');
  });

  it('gives each identifier once, numbering the repeats', () => {
    const tree = compileRouter(
      makeRouter(layout('/'), [page('/a'), page('/a'), page('/a')])
    );

    expect(tree[0]!.children!.map((route) => route.id)).toEqual([
      '*',
      '/a',
      '/a#2',
      '/a#3',
    ]);
  });

  it('keeps the component, its metadata and its loader', () => {
    const loader = async () => ({ props: {} });
    const Layout = layout('/', { metadata: { metaTags: [] } });
    const Home = page('/', { metadata: { title: 'Home' }, loader });
    const [root] = compileRouter(makeRouter(Layout, [Home]));

    expect(root!.component).toBe(Layout);
    expect(root!.metadata).toEqual({ metaTags: [] });
    expect(root!.routerRoot).toBe(true);

    const home = root!.children![1]!;
    expect(home.component).toBe(Home);
    expect(home.metadata).toEqual({ title: 'Home' });
    expect(home.loader).toBe(loader);
  });

  it('gives every page a module that resolves to the page', async () => {
    const Home = page('/');
    const [root] = compileRouter(makeRouter(layout('/'), [Home]));

    expect((await root!.children![1]!.module!()).default).toBe(Home);
    expect(root!.module).toBeUndefined();
  });

  it('marks the default layout as a layout without a component of its own', () => {
    const [root] = compileRouter(makeRouter(DefaultLayout, [page('/')]));

    expect(root!.id).toBe('layout');
    expect(root!.component).toBe(DefaultLayout);
  });
});

describe("compileRouter: the router's loaderComponent", () => {
  it('is the default Pending of the layouts and pages of its router', () => {
    const Loader = () => null;
    const Imported = () => null;
    const imported = makeRouter(layout('/docs'), [page('/intro')]);
    imported.loaderComponent = Imported;
    const router = makeRouter(layout('/'), [page('/')], {
      routers: [imported],
    });
    router.loaderComponent = Loader;

    const [root] = compileRouter(router);
    const [notFound, home, docs] = root!.children!;
    expect(root!.pending).toBe(Loader);
    expect(home!.pending).toBe(Loader);
    expect(notFound!.pending).toBeUndefined();
    expect(docs!.pending).toBe(Imported);
    expect(docs!.children!.at(-1)!.pending).toBe(Imported);
  });
});

describe('compileRouter: the not-found route', () => {
  it("keeps the router's notFoundComponent", () => {
    const NotFound = () => null;
    const router = makeRouter(layout('/'), [page('/')]);
    router.notFoundComponent = NotFound;

    const notFound = compileRouter(router)[0]!.children![0]!;

    expect(notFound.type).toBe('not-found');
    expect((notFound.notFoundElement as any)?.type).toBe(NotFound);
  });

  it('adds one to an imported router only when it sets a notFoundComponent', () => {
    const withNotFound = makeRouter(layout('/'), [page('/')]);
    withNotFound.notFoundComponent = () => null;
    const without = makeRouter(layout('/'), [page('/')]);

    const imported = { imported: { parentLayoutPath: '' } };
    const typesOf = (router: RouterComponent) =>
      compileRouter(router, imported)[0]!.children!.map((route) => route.type);

    expect(typesOf(withNotFound)).toEqual(['not-found', 'page']);
    expect(typesOf(without)).toEqual(['page']);
  });
});

describe('compileRouter: imported routers', () => {
  it("nests a router that uses its parent's layout under the parent's layout", () => {
    const child = makeRouter(layout('/admin'), [page('/users')]);
    const tree = compileRouter(
      makeRouter(layout('/'), [], { routers: [child] })
    );

    expect(tree).toHaveLength(1);
    expect(shapeOf(tree[0]!.children!)[1]).toEqual({
      id: 'admin/layout',
      type: 'layout',
      path: '/admin',
      fullPath: '/admin',
      children: [
        {
          id: '/admin/users',
          type: 'page',
          path: 'users',
          fullPath: '/admin/users',
        },
      ],
    });
    expect(tree[0]!.children![1]!.routerRoot).toBe(false);
  });

  it('makes the layout path relative to the parent layout path', () => {
    const child = makeRouter(layout('/admin/settings'), [page('/')]);
    const tree = compileRouter(
      makeRouter(layout('/admin'), [], { routers: [child] })
    );

    expect(tree[0]!.children![1]).toMatchObject({
      id: 'admin/settings/layout',
      path: 'settings',
      fullPath: '/admin/settings',
    });
  });

  it('puts a router with its own layout at the top of the tree', () => {
    const child = makeRouter(layout('/admin'), [page('/users')], {
      useParentLayout: false,
    });
    const tree = compileRouter(
      makeRouter(layout('/'), [page('/')], { routers: [child] })
    );

    expect(tree.map((route) => route.id)).toEqual(['layout', 'admin/layout']);
    expect(tree[1]!.routerRoot).toBe(true);
  });

  it('brings the routers with their own layout up from any depth', () => {
    const grandChild = makeRouter(layout('/deep'), [page('/')], {
      useParentLayout: false,
    });
    const child = makeRouter(layout('/admin'), [page('/')], {
      routers: [grandChild],
    });
    const tree = compileRouter(
      makeRouter(layout('/'), [], { routers: [child] })
    );

    expect(tree.map((route) => route.id)).toEqual(['layout', 'deep/layout']);
  });
});

describe('compileRouter: file-based routing', () => {
  it('takes identifiers from the files under _routes/', async () => {
    const component = async () => ({ default: () => null });
    const router = await flatRoutes(() => ({
      '/src/app/_routes/layout.tsx': component,
      '/src/app/_routes/index.page.tsx': component,
      '/src/app/_routes/about.page.tsx': component,
      '/src/app/_routes/users/layout.tsx': component,
      '/src/app/_routes/users/[id].page.tsx': component,
      '/src/app/_routes/docs/[_locale]/guide.page.mdx': component,
    }));

    const tree = compileRouter(router);
    const ids: string[] = [];
    const visit = (routes: CompiledRoute[]) =>
      routes.forEach((route) => {
        ids.push(route.id);
        visit(route.children ?? []);
      });
    visit(tree);

    expect(ids.sort()).toEqual(
      [
        'layout',
        '*',
        'index',
        'about',
        'docs/[_locale]/guide',
        'users/layout',
        'users/[id]',
      ].sort()
    );
  });

  it('keeps the module and the source of file-based routes', () => {
    const module = async () => ({ default: () => null });
    const fileLayout: RouteNode = {
      path: '/',
      segment: '_',
      fullPath: '/',
      isLayout: true,
      source: '/src/app/_routes/layout.tsx',
      module,
    };
    const filePage: RouteNode = {
      path: '/about',
      segment: 'about',
      fullPath: '/about',
      source: '/src/app/_routes/about.page.tsx',
      module,
    };

    const [root] = compileRouter(makeRouter(fileLayout, [filePage]));

    expect(root).toMatchObject({ id: 'layout', module });
    expect(root!.component).toBeUndefined();
    expect(root!.children![1]).toMatchObject({
      id: 'about',
      source: '/src/app/_routes/about.page.tsx',
      module,
    });
  });
});

describe('the compiled tree', () => {
  it('is what the matcher reads', () => {
    const child = makeRouter(layout('/admin'), [page('/'), page('/:id')]);
    const tree = compileRouter(
      makeRouter(layout('/'), [page('/'), page('/about')], {
        routers: [child],
      })
    );
    const matcher = createMatcher(tree);
    const idsOf = (pathname: string) =>
      matcher.match(pathname)?.map(({ route }) => route.id);

    expect(idsOf('/')).toEqual(['layout', '/']);
    expect(idsOf('/about')).toEqual(['layout', '/about']);
    expect(idsOf('/admin')).toEqual(['layout', 'admin/layout', '/admin']);
    expect(idsOf('/admin/42')).toEqual([
      'layout',
      'admin/layout',
      '/admin/:id',
    ]);
    expect(idsOf('/nope/nope')).toEqual(['layout', '*']);
  });

  it('lists its paths', async () => {
    const tree = compileRouter(
      makeRouter(layout('/'), [page('/'), page('/about')])
    );

    expect((await listPaths(tree)).paths).toEqual(['/', '/*', '/about']);
  });
});

describe('preloadMatches', () => {
  it('loads the lazy routes of the matched branch only', async () => {
    const loaded: string[] = [];
    const lazyRoute = (id: string, path: string) => ({
      id,
      path,
      lazy: async () => {
        loaded.push(id);
        return { loaded: true };
      },
    });
    const routes = [
      {
        ...lazyRoute('root', '/'),
        children: [lazyRoute('about', 'about'), lazyRoute('blog', 'blog')],
      },
    ];

    await preloadMatches({ pathname: '/about' }, routes);

    expect(loaded.sort()).toEqual(['about', 'root']);
    expect(routes[0]).toMatchObject({ loaded: true });
    expect(routes[0]!.lazy).toBeUndefined();
    expect(routes[0]!.children[1]!.lazy).toBeDefined();
  });

  it('does nothing when no route matches', async () => {
    await expect(
      preloadMatches('/nope', [{ id: 'a', path: '/a' }])
    ).resolves.toBeUndefined();
  });
});
