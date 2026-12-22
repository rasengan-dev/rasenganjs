import { describe, expect, it, vi } from 'vitest';
import { pages, parseDataRequest } from '../../server.js';
import { decode } from '../../turbo-stream.js';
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

function serve(
  router: RouterComponent,
  options: Partial<Parameters<typeof pages>[0]> = {}
) {
  const render = vi.fn(async () => new Response('rendered'));
  const handler = pages({
    build: { router },
    render,
    onError: () => {},
    ...options,
  });
  return {
    render,
    get: (path: string, init?: RequestInit) =>
      handler({ request: new Request(`http://x${path}`, init) }),
  };
}

async function body<T = Record<string, any>>(response: Response): Promise<T> {
  const { value, done } = await decode<T>(response.body!);
  await done;
  return value;
}

describe('parseDataRequest()', () => {
  it.each([
    ['/about.data', '/about'],
    ['/a/b.data', '/a/b'],
    ['/a/_.data', '/a/'],
    ['/_.data', '/'],
  ])('reads %s as the page %s', (path, pathname) => {
    expect(parseDataRequest(new URL(`http://x${path}`))!.url.pathname).toBe(
      pathname
    );
  });

  it('is null for any other path', () => {
    expect(parseDataRequest(new URL('http://x/about'))).toBeNull();
  });

  it('reads _routes and removes it from the URL', () => {
    const request = parseDataRequest(
      new URL('http://x/a.data?q=1&_routes=layout,/a')
    )!;
    expect(request.routes).toEqual(new Set(['layout', '/a']));
    expect(request.url.search).toBe('?q=1');
  });

  it('runs every route without _routes', () => {
    expect(parseDataRequest(new URL('http://x/a.data'))!.routes).toBeNull();
  });
});

describe('pages(): data requests', () => {
  it('answers the data of each route in turbo-stream, without rendering', async () => {
    const Layout = layout();
    Layout.loader = async () => ({ props: { from: 'layout' } });
    const { get, render } = serve(
      makeRouter(
        [page('/about', { loader: async () => ({ props: { n: 1 } }) })],
        Layout
      )
    );

    const response = await get('/about.data');

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('text/x-script');
    expect(response.headers.get('X-Rasengan-Data')).toBe('yes');
    expect(render).not.toHaveBeenCalled();
    const value = await body(response);
    expect(value.layout.data).toMatchObject({ props: { from: 'layout' } });
    expect(value['/about'].data).toMatchObject({ props: { n: 1 } });
  });

  it('runs only the loaders named by _routes', async () => {
    const Layout = layout();
    Layout.loader = vi.fn(async () => ({ props: {} }));
    const loader = vi.fn(async () => ({ props: {} }));
    const { get } = serve(makeRouter([page('/about', { loader })], Layout));

    const value = await body(await get('/about.data?_routes=/about'));

    expect(Layout.loader).not.toHaveBeenCalled();
    expect(loader).toHaveBeenCalledOnce();
    expect(Object.keys(value)).toEqual(['/about']);
  });

  it('gives loaders the URL of the page, without .data and _routes', async () => {
    const loader = vi.fn(async () => ({ props: {} }));
    const { get } = serve(makeRouter([page('/about', { loader })]));

    await get('/about.data?q=1&_routes=/about');

    const [{ request }] = loader.mock.calls[0] as unknown as [
      { request: Request },
    ];
    expect(request.url).toBe('http://x/about?q=1');
  });

  it('keeps a Date and streams a promise', async () => {
    const date = new Date('2026-12-21T00:00:00Z');
    const { get } = serve(
      makeRouter([
        page('/about', {
          loader: async () => ({
            props: { date, later: Promise.resolve('done') },
          }),
        }),
      ])
    );

    const value = await body(await get('/about.data?_routes=/about'));

    const props = value['/about'].data.props;
    expect(props.date).toBeInstanceOf(Date);
    expect(props.date.getTime()).toBe(date.getTime());
    await expect(props.later).resolves.toBe('done');
  });

  it('answers a redirect with 202 and the target in the body, without Location', async () => {
    const { get } = serve(
      makeRouter([
        page('/old', {
          loader: async () => {
            throw redirect('/new', 301);
          },
        }),
      ])
    );

    const response = await get('/old.data');

    expect(response.status).toBe(202);
    expect(response.headers.has('Location')).toBe(false);
    expect(response.headers.get('X-Rasengan-Data')).toBe('yes');
    expect(await body(response)).toEqual({
      redirect: '/new',
      status: 301,
      replace: false,
      reload: false,
    });
  });

  it('asks for a full reload on a redirect to another origin', async () => {
    const { get } = serve(
      makeRouter([
        page('/out', {
          loader: async () => {
            throw redirect('https://example.com/');
          },
        }),
      ])
    );

    expect(await body(await get('/out.data'))).toMatchObject({
      redirect: 'https://example.com/',
      reload: true,
    });
  });

  it('gives the error of the route that threw, with its status', async () => {
    const { get } = serve(
      makeRouter([
        page('/post', {
          loader: async () => {
            throw notFound({ slug: 'x' });
          },
        }),
      ])
    );

    const response = await get('/post.data');

    expect(response.status).toBe(404);
    const { error } = (await body(response))['/post'];
    expect(error).toBeInstanceOf(RouteErrorResponse);
    expect(error.status).toBe(404);
    expect(error.data).toEqual({ slug: 'x' });
  });

  it('sanitizes errors in production, including errors of later promises', async () => {
    const { get } = serve(
      makeRouter([
        page('/a', {
          loader: async () => ({
            props: { later: Promise.reject(new Error('secret later')) },
          }),
        }),
        page('/b', {
          loader: async () => {
            throw new Error('secret');
          },
        }),
      ])
    );

    const b = await get('/b.data');
    expect(b.status).toBe(500);
    const { error } = (await body(b))['/b'];
    expect(error.message).toBe('Unexpected Server Error');
    expect(error.stack).toBeUndefined();

    const a = await body(await get('/a.data?_routes=/a'));
    await expect(a['/a'].data.props.later).rejects.toThrow(
      'Unexpected Server Error'
    );
  });

  it('keeps errors as they are when sanitizing is off', async () => {
    const { get } = serve(
      makeRouter([
        page('/b', {
          loader: async () => {
            throw new Error('secret');
          },
        }),
      ]),
      { sanitizeErrors: false }
    );

    const { error } = (await body(await get('/b.data')))['/b'];
    expect(error.message).toBe('secret');
  });

  it('answers the not-found route with 404', async () => {
    const { get } = serve(makeRouter([page('/')]));

    const response = await get('/missing.data');

    expect(response.status).toBe(404);
    expect(response.headers.get('X-Rasengan-Data')).toBe('yes');
    expect((await body(response))['*'].data).toMatchObject({
      meta: { title: 'Not Found' },
    });
  });

  it('answers 404 with an empty map when no route matches', async () => {
    const { get } = serve(makeRouter([page('/about')], layout('/app')));

    const response = await get('/elsewhere.data');

    expect(response.status).toBe(404);
    expect(await body(response)).toEqual({});
  });

  it('merges the headers of the routes that ran', async () => {
    const { get } = serve(
      makeRouter([
        page('/about', {
          loader: async () => ({ props: {} }),
          headers: () => ({ 'Cache-Control': 'max-age=60' }),
        }),
      ])
    );

    const response = await get('/about.data');

    expect(response.headers.get('Cache-Control')).toBe('max-age=60');
    expect(response.headers.get('Content-Type')).toBe('text/x-script');
  });

  it('answers a HEAD request without a body', async () => {
    const { get } = serve(makeRouter([page('/about')]));

    const response = await get('/about.data', { method: 'HEAD' });

    expect(response.status).toBe(200);
    expect(response.body).toBeNull();
    expect(response.headers.get('X-Rasengan-Data')).toBe('yes');
  });
});

describe('pages(): the data of a prefetch', () => {
  const prefetch = { headers: { 'Sec-Purpose': 'prefetch' } };

  it('is kept by the browser for the navigation that follows', async () => {
    const { get } = serve(makeRouter([page('/about')]));
    expect(
      (await get('/about.data', prefetch)).headers.get('Cache-Control')
    ).toBe('private, max-age=5');
    expect((await get('/about.data')).headers.has('Cache-Control')).toBe(false);
    expect((await get('/about', prefetch)).headers.has('Cache-Control')).toBe(
      false
    );
  });

  it('follows the headers of the route, and an error is not kept', async () => {
    const { get } = serve(
      makeRouter([
        page('/live', { headers: () => ({ 'Cache-Control': 'no-store' }) }),
        page('/bad', {
          loader: async () => {
            throw notFound();
          },
        }),
      ])
    );
    expect(
      (await get('/live.data', prefetch)).headers.get('Cache-Control')
    ).toBe('no-store');
    expect(
      (await get('/bad.data', prefetch)).headers.has('Cache-Control')
    ).toBe(false);
  });
});

describe('pages(): the marker header', () => {
  it('is on documents, redirects and plain 404s', async () => {
    const { get } = serve(
      makeRouter(
        [
          page('/'),
          page('/old', {
            loader: async () => {
              throw redirect('/');
            },
          }),
        ],
        layout('/app')
      )
    );

    for (const path of ['/app', '/app/old', '/elsewhere']) {
      expect((await get(path)).headers.get('X-Rasengan-Data')).toBe('yes');
    }
  });
});
