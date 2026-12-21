import { describe, it, expect } from 'vitest';
import {
  fillPath,
  listPaths,
  type ListedRoute,
} from '../../building/list-paths.js';
import type { PageComponent } from '../../model/types.js';

// Routes without `type`, as rasengan's generateRoutes() builds them for React
// Router: a route with a `module` is a page. `listPaths()`, the former
// name kept by rasengan, still receives such routes.
type RouteObject = ListedRoute;

function staticRoute(path: string, children: RouteObject[] = []): RouteObject {
  return { path, children } as RouteObject;
}

function indexRoute(): RouteObject {
  return { index: true } as RouteObject;
}

function dynamicPageRoute(path: string, Page: PageComponent): RouteObject {
  return {
    path,
    module: () => Promise.resolve({ default: Page }),
  } as RouteObject;
}

function page(generatePaths?: PageComponent['generatePaths']): PageComponent {
  const P: PageComponent = () => null;
  P.generatePaths = generatePaths;
  return P;
}

describe('listPaths', () => {
  it('reads generatePaths exported by the module, before the component property', async () => {
    const route = {
      path: '/posts/:slug',
      module: () =>
        Promise.resolve({
          default: page(async () => ({ paths: [{ params: { slug: 'old' } }] })),
          generatePaths: async () => ({ paths: [{ params: { slug: 'new' } }] }),
        }),
    } as unknown as RouteObject;

    const { paths } = await listPaths([route]);

    expect(paths).toEqual(['/posts/new']);
  });

  it('collects static paths from a flat route list', async () => {
    const { paths, error } = await listPaths([
      staticRoute('/about'),
      staticRoute('/contact'),
    ]);

    expect(paths.sort()).toEqual(['/about', '/contact']);
    expect(error.size).toBe(0);
  });

  it('resolves an index route to its parent path (or "/" at the root)', async () => {
    const { paths } = await listPaths([staticRoute('/blog', [indexRoute()])]);

    expect(paths).toContain('/blog');
  });

  it('resolves a root-level index route to "/"', async () => {
    const { paths } = await listPaths([indexRoute()]);
    expect(paths).toEqual(['/']);
  });

  it('recurses into children, joining paths without double slashes', async () => {
    const { paths } = await listPaths([
      staticRoute('/blog/', [staticRoute('/posts')]),
    ]);

    expect(paths).toContain('/blog/posts');
  });

  it('deduplicates identical resolved paths', async () => {
    const { paths } = await listPaths([
      staticRoute('/dup'),
      staticRoute('/dup'),
    ]);

    expect(paths).toEqual(['/dup']);
  });

  it('resolves a dynamic-segment page via its generatePaths(), substituting the param', async () => {
    const Page = page(async () => ({ paths: [{ params: { slug: 'hello' } }] }));

    const { paths, error } = await listPaths([
      dynamicPageRoute('/blog/:slug', Page),
    ]);

    expect(paths).toEqual(['/blog/hello']);
    expect(error.size).toBe(0);
  });

  it('records an error when a dynamic page has no generatePaths()', async () => {
    const Page = page(undefined);

    const { paths, error } = await listPaths([
      dynamicPageRoute('/blog/:slug', Page),
    ]);

    expect(paths).toEqual([]);
    expect(Array.from(error)[0]).toMatch(
      /does not have a generatePaths function/
    );
  });

  it('records an error when generatePaths() returns a param not present in the path', async () => {
    const Page = page(async () => ({
      paths: [{ params: { wrongParam: 'x' } }],
    }));

    const { paths, error } = await listPaths([
      dynamicPageRoute('/blog/:slug', Page),
    ]);

    expect(paths).toEqual([]);
    expect(Array.from(error)[0]).toMatch(
      /does not have a dynamic segment 'wrongParam'/
    );
  });

  it('skips a dynamic-segment layout route that has no module (children resolve their own params)', async () => {
    const { paths, error } = await listPaths([
      staticRoute('/:locale', [staticRoute('/about')]),
    ]);

    // The dynamic layout itself contributes no path (no `module`), but its
    // static child still does, joined onto the layout's raw (unresolved)
    // dynamic segment.
    expect(paths).toEqual(['/:locale/about']);
    expect(error.size).toBe(0);
  });

  it('reads the type of compiled routes: a layout with a module is not a page', async () => {
    const Page = page(async () => ({ paths: [{ params: { id: '7' } }] }));
    const layoutModule = () => Promise.resolve({ default: page() });

    const { paths, error } = await listPaths([
      {
        type: 'layout',
        path: '/:locale',
        module: layoutModule,
        children: [
          {
            type: 'page',
            path: 'users/:id',
            module: () => Promise.resolve({ default: Page }),
          },
          { type: 'not-found', path: '*' },
        ],
      },
    ]);

    expect(paths).toEqual(['/:locale/users/7', '/:locale/*']);
    expect(error.size).toBe(0);
  });
});

describe('fillPath()', () => {
  it('fills every dynamic segment at once', () => {
    expect(
      fillPath('/:locale/blog/:slug', { locale: 'fr', slug: 'hello' })
    ).toEqual({ path: '/fr/blog/hello', errors: [] });
  });

  it('fills an optional segment, or leaves it out', () => {
    expect(fillPath('/:locale?/about', { locale: 'en' }).path).toBe(
      '/en/about'
    );
    expect(fillPath('/:locale?/about', {}).path).toBe('/about');
    expect(fillPath('/:locale?', {}).path).toBe('/');
  });

  it('keeps a required segment without a value', () => {
    expect(fillPath('/:locale/users/:id', { id: '7' }).path).toBe(
      '/:locale/users/7'
    );
  });

  it('refuses a param that names no segment', () => {
    const result = fillPath('/blog/:slug', { wrong: 'x' });
    expect(result.path).toBeNull();
    expect(result.errors[0]).toMatch(/does not have a dynamic segment 'wrong'/);
  });
});

describe('listPaths() with optional segments', () => {
  it('lists a page under an optional segment without generatePaths()', async () => {
    const { paths, error } = await listPaths([
      {
        type: 'layout',
        path: '/:locale?',
        module: () => Promise.resolve({ default: page() }),
        children: [
          {
            type: 'page',
            index: true,
            module: () => Promise.resolve({ default: page() }),
          },
        ],
      },
    ]);

    expect(paths).toEqual(['/']);
    expect(error.size).toBe(0);
  });

  it('gives one path per entry of generatePaths(), with several params', async () => {
    const Page = page(async () => ({
      paths: [
        { params: { locale: 'fr', slug: 'a' } },
        { params: { locale: 'en', slug: 'b' } },
      ],
    }));

    const { paths, error } = await listPaths([
      {
        type: 'page',
        path: '/:locale/blog/:slug',
        module: () => Promise.resolve({ default: Page }),
      },
    ]);

    expect(paths).toEqual(['/fr/blog/a', '/en/blog/b']);
    expect(error.size).toBe(0);
  });
});
