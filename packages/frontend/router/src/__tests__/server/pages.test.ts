import { describe, expect, it, vi } from 'vitest';
import {
  pages,
  type PageContext,
  type PageRenderFunction,
} from '../../server.js';
import {
  notFound,
  redirect,
  RouteErrorResponse,
  RouterComponent,
  type LayoutComponent,
  type PageComponent,
} from '../../index.js';

function layout(path = '/'): LayoutComponent {
  const Layout: LayoutComponent = () => null;
  Layout.path = path;
  return Layout;
}

function page(path: string, extra: Partial<PageComponent> = {}): PageComponent {
  const Page: PageComponent = () => null;
  Page.path = path;
  Object.assign(Page, extra);
  return Page;
}

function makeRouter(
  pageList: PageComponent[],
  Layout: LayoutComponent = layout()
): RouterComponent {
  const router = new RouterComponent();
  router.layout = Layout;
  router.pages = pageList;
  router.routers = [];
  router.useParentLayout = true;
  return router;
}

/** A render function that records what it receives and answers its status. */
function recorder() {
  const pagesRendered: PageContext[] = [];
  const render: PageRenderFunction = async (context) => {
    pagesRendered.push(context);
    return new Response('rendered', {
      status: context.status,
      headers: context.headers,
    });
  };
  return { pagesRendered, render };
}

function serve(
  router: RouterComponent,
  options: Partial<Parameters<typeof pages>[0]> = {}
) {
  const { pagesRendered, render } = recorder();
  const handler = pages({
    build: { router },
    render,
    onError: () => {},
    ...options,
  });
  return {
    pagesRendered,
    get: (path: string, init?: RequestInit) =>
      handler({ request: new Request(`http://x${path}`, init) }),
  };
}

describe('pages(): matching', () => {
  it('answers a plain 404 for a path that matches no page, without running a loader', async () => {
    const loader = vi.fn(async () => ({ props: {} }));
    const { get, pagesRendered } = serve(
      makeRouter([page('/about', { loader })], layout('/app'))
    );

    const response = await get('/elsewhere');

    expect(response.status).toBe(404);
    expect(await response.text()).toBe('Not found');
    expect(loader).not.toHaveBeenCalled();
    expect(pagesRendered).toHaveLength(0);
  });

  it('renders the not-found route of the router with status 404', async () => {
    const { get, pagesRendered } = serve(makeRouter([page('/')]));

    const response = await get('/missing');

    expect(response.status).toBe(404);
    const [rendered] = pagesRendered;
    expect(rendered.matches.at(-1)!.route.type).toBe('not-found');
    expect(rendered.loaderData['*']).toEqual({
      props: {},
      meta: { title: 'Not Found', description: 'Page not found' },
    });
  });

  it('gives the matched branch with its params', async () => {
    const { get, pagesRendered } = serve(makeRouter([page('/users/:id')]));

    await get('/users/42');

    const leaf = pagesRendered[0].matches.at(-1)!;
    expect(leaf.route.fullPath).toBe('/users/:id');
    expect(leaf.params).toEqual({ id: '42' });
  });

  it('reads the build on each request when given a function', async () => {
    const build = vi.fn(() => ({ router: makeRouter([page('/')]) }));
    const handler = pages({ build, render: recorder().render });

    await handler({ request: new Request('http://x/') });
    await handler({ request: new Request('http://x/') });

    expect(build).toHaveBeenCalledTimes(2);
  });
});

describe('pages(): loaders', () => {
  it('runs every loader of the branch, with the params and the request', async () => {
    const Layout = layout();
    Layout.loader = vi.fn(async () => ({ props: { from: 'layout' } }));
    const pageLoader = vi.fn(async () => ({ props: { from: 'page' } }));
    const { get, pagesRendered } = serve(
      makeRouter([page('/posts/:slug', { loader: pageLoader })], Layout)
    );

    await get('/posts/hello');

    expect(Layout.loader).toHaveBeenCalledOnce();
    expect(pageLoader).toHaveBeenCalledWith(
      expect.objectContaining({ params: { slug: 'hello' } })
    );
    const { loaderData } = pagesRendered[0];
    expect(loaderData['layout']).toMatchObject({ props: { from: 'layout' } });
    expect(loaderData['/posts/:slug']).toMatchObject({
      props: { from: 'page' },
    });
  });

  it('runs the loaders in parallel', async () => {
    let running = 0;
    let most = 0;
    const slow = async () => {
      running++;
      most = Math.max(most, running);
      await new Promise((resolve) => setTimeout(resolve, 10));
      running--;
      return { props: {} };
    };
    const Layout = layout();
    Layout.loader = slow;
    const { get } = serve(makeRouter([page('/', { loader: slow })], Layout));

    await get('/');

    expect(most).toBe(2);
  });

  it('merges the metadata of the loader with the one of the page', async () => {
    const { get, pagesRendered } = serve(
      makeRouter([
        page('/', {
          metadata: { title: 'Static', description: 'Static description' },
          loader: async () => ({ props: {}, meta: { title: 'From loader' } }),
        }),
      ])
    );

    await get('/');

    const data = pagesRendered[0].loaderData['/'] as { meta: any };
    expect(data.meta.title).toBe('From loader');
    expect(data.meta.description).toBe('Static description');
  });

  it('loads the module of a file-based page', async () => {
    const Loaded: PageComponent = () => null;
    Loaded.loader = async () => ({ props: { loaded: true } });
    const router = makeRouter([]);
    router.pages = [
      {
        path: '/',
        source: '/src/app/_routes/index.page.tsx',
        module: async () => ({ default: Loaded }),
      } as any,
    ];
    const { get, pagesRendered } = serve(router);

    await get('/');

    expect(pagesRendered[0].loaderData['index']).toMatchObject({
      props: { loaded: true },
    });
  });

  it('runs the loader a file-based page exports, with the Futon context', async () => {
    const Loaded: PageComponent = () => null;
    const loader = vi.fn(async ({ context }: any) => ({
      props: { user: context.state.user },
    }));
    const router = makeRouter([]);
    router.pages = [
      {
        path: '/',
        source: '/src/app/_routes/index.page.tsx',
        module: async () => ({ default: Loaded, loader }),
      } as any,
    ];
    const { render } = recorder();
    const pagesRendered: PageContext[] = [];
    const handler = pages({
      build: { router },
      render: async (page) => {
        pagesRendered.push(page);
        return render(page);
      },
      onError: () => {},
    });
    const context = {
      request: new Request('http://x/'),
      state: { user: 'ada' },
    } as any;

    await handler(context);

    expect(loader.mock.calls[0][0].context).toBe(context);
    expect(pagesRendered[0].loaderData['index']).toMatchObject({
      props: { user: 'ada' },
    });
  });

  it('answers 500 for a file-based page that declares its loader twice', async () => {
    const Loaded: PageComponent = () => null;
    Loaded.loader = async () => ({ props: {} });
    const onError = vi.fn();
    const router = makeRouter([]);
    router.pages = [
      {
        path: '/',
        source: '/src/app/_routes/index.page.tsx',
        module: async () => ({
          default: Loaded,
          loader: async () => ({ props: {} }),
        }),
      } as any,
    ];
    const { get } = serve(router, { onError });

    const response = await get('/');

    expect(response.status).toBe(500);
    expect(String(onError.mock.calls[0][0])).toContain(
      '/src/app/_routes/index.page.tsx declares its loader twice'
    );
  });
});

describe('pages(): redirects', () => {
  it('answers the redirect key of a loader with a 302', async () => {
    const onRedirect = vi.fn();
    const { get, pagesRendered } = serve(
      makeRouter([
        page('/old', { loader: async () => ({ redirect: '/new' }) }),
      ]),
      { onRedirect }
    );

    const response = await get('/old?a=1');

    expect(response.status).toBe(302);
    expect(response.headers.get('Location')).toBe('/new');
    expect(pagesRendered).toHaveLength(0);
    expect(onRedirect).toHaveBeenCalledWith('/old?a=1', '/new', 302);
  });

  it('answers a thrown redirect() with its status', async () => {
    const { get } = serve(
      makeRouter([
        page('/old', {
          loader: async () => {
            throw redirect('/new', 308);
          },
        }),
      ])
    );

    const response = await get('/old');

    expect(response.status).toBe(308);
    expect(response.headers.get('Location')).toBe('/new');
  });

  it.each([
    // A relative path continues the path of the route
    ['intro', '/docs/old/intro'],
    // ".." goes up one route, to the layout, like React Router
    ['../intro', '/intro'],
    ['?tab=2', '/docs/old?tab=2'],
  ])(
    'resolves the relative location %s against the route that redirected',
    async (location, expected) => {
      const { get } = serve(
        makeRouter([
          page('/docs/:section', {
            loader: async () => ({ redirect: location }),
          }),
        ])
      );

      const response = await get('/docs/old');

      expect(response.headers.get('Location')).toBe(expected);
    }
  );

  it('keeps an external location written with its scheme', async () => {
    const { get } = serve(
      makeRouter([
        page('/out', {
          loader: async () => ({ redirect: 'https://rasengan.dev/docs' }),
        }),
      ])
    );

    const response = await get('/out');

    expect(response.headers.get('Location')).toBe('https://rasengan.dev/docs');
  });

  it.each([
    ['javascript:alert(1)'],
    ['data:text/html,hi'],
    ['//evil.example'],
    ['/\\evil.example'],
  ])('refuses the location %s with a 500', async (location) => {
    const { get, pagesRendered } = serve(
      makeRouter([
        page('/bad', { loader: async () => ({ redirect: location }) }),
      ])
    );

    const response = await get('/bad');

    expect(response.status).toBe(500);
    expect(response.headers.get('Location')).toBeNull();
    expect(Object.keys(pagesRendered[0].errors ?? {})).toEqual(['/bad']);
  });
});

describe('pages(): errors', () => {
  it('puts a thrown error at the route that threw, with status 500', async () => {
    const onError = vi.fn();
    const failure = new TypeError('loader exploded');
    const { get, pagesRendered } = serve(
      makeRouter([
        page('/bad', {
          loader: async () => {
            throw failure;
          },
        }),
      ]),
      { onError, sanitizeErrors: false }
    );

    const response = await get('/bad');

    expect(response.status).toBe(500);
    expect(pagesRendered[0].errors).toEqual({ '/bad': failure });
    expect(onError).toHaveBeenCalledWith(failure, expect.any(Request));
  });

  it('sanitizes errors by default', async () => {
    const { get, pagesRendered } = serve(
      makeRouter([
        page('/bad', {
          loader: async () => {
            throw new Error('database password is hunter2');
          },
        }),
      ])
    );

    await get('/bad');

    const error = pagesRendered[0].errors!['/bad'] as Error;
    expect(error.message).toBe('Unexpected Server Error');
    expect(error.stack).toBeUndefined();
  });

  it('answers a thrown notFound() with 404, at the route that threw', async () => {
    const { get, pagesRendered } = serve(
      makeRouter([
        page('/posts/:slug', {
          loader: async () => {
            throw notFound({ slug: 'missing' });
          },
        }),
      ])
    );

    const response = await get('/posts/missing');

    expect(response.status).toBe(404);
    const error = pagesRendered[0].errors!['/posts/:slug'];
    expect(error).toBeInstanceOf(RouteErrorResponse);
    expect((error as RouteErrorResponse).data).toEqual({ slug: 'missing' });
  });

  it('turns a thrown Response that is not a redirect into a route error response', async () => {
    const { get, pagesRendered } = serve(
      makeRouter([
        page('/teapot', {
          loader: async () => {
            throw new Response('short and stout', {
              status: 418,
              statusText: "I'm a teapot",
            });
          },
        }),
      ])
    );

    const response = await get('/teapot');

    expect(response.status).toBe(418);
    expect(pagesRendered[0].errors!['/teapot']).toMatchObject({
      status: 418,
      statusText: "I'm a teapot",
      data: 'short and stout',
    });
  });

  it('keeps the data of the loaders that did not throw', async () => {
    const Layout = layout();
    Layout.loader = async () => ({ props: { ok: true } });
    const { get, pagesRendered } = serve(
      makeRouter(
        [
          page('/bad', {
            loader: async () => {
              throw new Error('no');
            },
          }),
        ],
        Layout
      )
    );

    await get('/bad');

    expect(pagesRendered[0].loaderData['layout']).toMatchObject({
      props: { ok: true },
    });
    expect('/bad' in pagesRendered[0].loaderData).toBe(false);
  });
});

describe('pages(): headers', () => {
  it('merges the headers of the routes from the root to the leaf', async () => {
    const Layout = layout();
    Layout.headers = () => ({
      'Cache-Control': 'no-store',
      'X-Layout': 'yes',
    });
    const { get } = serve(
      makeRouter(
        [
          page('/', {
            loader: async () => ({ props: { age: 60 } }),
            headers: ({ loaderData }) => ({
              'Cache-Control': `max-age=${(loaderData as any).props.age}`,
            }),
          }),
        ],
        Layout
      )
    );

    const response = await get('/');

    expect(response.headers.get('Cache-Control')).toBe('max-age=60');
    expect(response.headers.get('X-Layout')).toBe('yes');
    expect(response.headers.get('Content-Type')).toBe(
      'text/html; charset=utf-8'
    );
  });
});

describe('pages(): HEAD requests', () => {
  it('keeps the status and the headers, without a body', async () => {
    const loader = vi.fn(async () => ({ props: {} }));
    const { get } = serve(makeRouter([page('/', { loader })]));

    const response = await get('/', { method: 'HEAD' });

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe(
      'text/html; charset=utf-8'
    );
    expect(response.body).toBeNull();
    expect(loader).toHaveBeenCalledWith(
      expect.objectContaining({
        request: expect.objectContaining({ method: 'GET' }),
      })
    );
  });
});

describe('pages(): rendering errors', () => {
  it('renders a second time with the error at the deepest error boundary', async () => {
    const failure = new Error('render exploded');
    const contexts: PageContext[] = [];
    const handler = pages({
      build: { router: makeRouter([page('/')]) },
      render: async (context) => {
        contexts.push(context);
        if (contexts.length === 1) throw failure;
        return new Response('error page', { status: context.status });
      },
      sanitizeErrors: false,
      onError: () => {},
    });

    const response = await handler({ request: new Request('http://x/') });

    expect(response.status).toBe(500);
    expect(await response.text()).toBe('error page');
    expect(contexts[1].errors).toEqual({ '/': failure });
  });

  it('answers a plain 500 when the second render throws too', async () => {
    const onError = vi.fn();
    const handler = pages({
      build: { router: makeRouter([page('/')]) },
      render: async () => {
        throw new Error('render exploded');
      },
      onError,
    });

    const response = await handler({ request: new Request('http://x/') });

    expect(response.status).toBe(500);
    expect(await response.text()).toBe('Unexpected Server Error');
    expect(onError).toHaveBeenCalledTimes(2);
  });

  it('answers with renderFallback when given one', async () => {
    const handler = pages({
      build: { router: makeRouter([page('/')]) },
      render: async () => {
        throw new Error('render exploded');
      },
      onError: () => {},
      renderFallback: (error) =>
        new Response(`error page: ${(error as Error).message}`, {
          status: 500,
        }),
    });

    const response = await handler({ request: new Request('http://x/') });

    expect(await response.text()).toBe('error page: render exploded');
  });
});
