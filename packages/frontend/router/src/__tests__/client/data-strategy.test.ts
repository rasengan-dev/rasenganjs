import { describe, expect, it, vi } from 'vitest';
import {
  createDataStrategy,
  dataRequestUrl,
  isServerLoader,
  markServerLoader,
  type DataStrategyMatch,
  type DataStrategyResult,
} from '../../client.js';
import { DATA_MARKER_HEADER, pages } from '../../server.js';
import { encode } from '../../turbo-stream.js';
import {
  redirect,
  RouteErrorResponse,
  RouterComponent,
  type LayoutComponent,
  type PageComponent,
} from '../../index.js';

interface FakeRoute {
  id: string;
  /** Whether the loader runs on the server. */
  server?: boolean;
  /** Whether the engine asks this route to load. */
  load?: boolean;
  /** What the browser loader gives, from what the data strategy passes it. */
  browser?: (args: { serverLoader?: () => Promise<unknown> }) => unknown;
  /** Lazy parts that take this long to load, in milliseconds. */
  lazy?: number;
  /** Lazy parts that fail to load. */
  lazyFails?: boolean;
}

/** Matches that behave like React Router's: lazy parts, then the handler. */
function fakeMatches(routes: FakeRoute[]): DataStrategyMatch[] {
  return routes.map((fake) => {
    const route: { id: string; loader?: unknown } = { id: fake.id };
    const browserLoader = vi.fn(fake.browser ?? (() => ({ from: 'browser' })));
    const install = () => {
      route.loader = fake.server
        ? markServerLoader(() => {
            throw new Error('a server loader never runs in the browser');
          })
        : browserLoader;
    };
    if (!fake.lazy && !fake.lazyFails) install();

    return {
      route,
      shouldCallHandler: () => fake.load !== false,
      async resolve(override): Promise<DataStrategyResult> {
        // React Router answers an error without calling the handler
        if (fake.lazyFails) {
          return { type: 'error', result: new Error('lazy failed') };
        }
        if (fake.lazy) {
          await new Promise((r) => setTimeout(r, fake.lazy));
          install();
        }
        // What the data strategy passes reaches the loader, as in the engine
        const handler = (extra?: unknown) =>
          (route.loader as (args: unknown) => unknown)(extra ?? {});
        try {
          return {
            type: 'data',
            result: await (override ? override(handler) : handler()),
          };
        } catch (error) {
          return { type: 'error', result: error };
        }
      },
    };
  });
}

function dataResponse(value: unknown, status = 200): Response {
  return new Response(encode(value), {
    status,
    headers: {
      [DATA_MARKER_HEADER]: 'yes',
      'Content-Type': 'text/x-script',
    },
  });
}

function request(path: string): Request {
  return new Request(`https://app.test${path}`);
}

describe('dataRequestUrl()', () => {
  it('adds .data, or _.data to a path that ends in /', () => {
    expect(dataRequestUrl('https://app.test/users/1').pathname).toBe(
      '/users/1.data'
    );
    expect(dataRequestUrl('https://app.test/').pathname).toBe('/_.data');
    expect(dataRequestUrl('https://app.test/blog/').pathname).toBe(
      '/blog/_.data'
    );
  });

  it('keeps the search, drops the hash, sets _routes', () => {
    const url = dataRequestUrl('https://app.test/a?q=1#top', ['root', 'a']);
    expect(url.search).toBe('?q=1&_routes=root%2Ca');
    expect(url.hash).toBe('');
  });
});

describe('markServerLoader()', () => {
  it('marks a loader', () => {
    const loader = markServerLoader(() => null);
    expect(isServerLoader(loader)).toBe(true);
    expect(isServerLoader(() => null)).toBe(false);
    expect(isServerLoader(undefined)).toBe(false);
  });
});

describe('createDataStrategy()', () => {
  it('sends one data request for the server routes, after their lazy parts load', async () => {
    const fetch = vi.fn(async () =>
      dataResponse({ root: { data: 'root data' }, page: { data: 'page data' } })
    );
    const strategy = createDataStrategy({ fetch });

    const results = await strategy({
      request: request('/users/1?tab=a'),
      matches: fakeMatches([
        { id: 'root', server: true, lazy: 5 },
        { id: 'page', server: true, lazy: 1 },
      ]),
    });

    expect(fetch).toHaveBeenCalledTimes(1);
    // Every route of the branch loads from the server: no _routes
    expect(String((fetch.mock.calls[0] as unknown[])[0])).toBe(
      'https://app.test/users/1.data?tab=a'
    );
    expect(results).toEqual({
      root: { type: 'data', result: 'root data' },
      page: { type: 'data', result: 'page data' },
    });
  });

  it('names the routes to load with _routes, and runs the others in the browser', async () => {
    const fetch = vi.fn(async () => dataResponse({ page: { data: 'p' } }));
    const strategy = createDataStrategy({ fetch });

    const results = await strategy({
      request: request('/a'),
      matches: fakeMatches([
        { id: 'root', server: true, load: false },
        { id: 'legacy', browser: () => 'isomorphic' },
        { id: 'page', server: true },
      ]),
    });

    expect(String((fetch.mock.calls[0] as unknown[])[0])).toBe(
      'https://app.test/a.data?_routes=page'
    );
    expect(results).toEqual({
      legacy: { type: 'data', result: 'isomorphic' },
      page: { type: 'data', result: 'p' },
    });
  });

  it('sends nothing when no route loads from the server', async () => {
    const fetch = vi.fn();
    const strategy = createDataStrategy({ fetch });

    const results = await strategy({
      request: request('/a'),
      matches: fakeMatches([{ id: 'page', browser: () => 1 }]),
    });

    expect(fetch).not.toHaveBeenCalled();
    expect(results).toEqual({ page: { type: 'data', result: 1 } });
  });

  it('gives each route its error, through toError', async () => {
    const fetch = vi.fn(async () =>
      dataResponse(
        {
          root: { data: 'root' },
          page: { error: new RouteErrorResponse(404, 'Not Found', 'gone') },
        },
        404
      )
    );
    const toError = vi.fn((error: unknown) => ({ converted: error }));
    const strategy = createDataStrategy({ fetch, toError });

    const results = await strategy({
      request: request('/a'),
      matches: fakeMatches([
        { id: 'root', server: true },
        { id: 'page', server: true },
      ]),
    });

    expect(results.root).toEqual({ type: 'data', result: 'root' });
    expect(results.page.type).toBe('error');
    const converted = (results.page.result as { converted: unknown })
      .converted as RouteErrorResponse;
    expect(converted).toBeInstanceOf(RouteErrorResponse);
    expect(converted.status).toBe(404);
    expect(converted.data).toBe('gone');
  });

  it('turns a 202 into a redirect, through toRedirect', async () => {
    const body = {
      redirect: '/login',
      status: 302,
      replace: false,
      reload: false,
    };
    const fetch = vi.fn(async () => dataResponse(body, 202));
    const strategy = createDataStrategy({ fetch });

    const results = await strategy({
      request: request('/account'),
      matches: fakeMatches([{ id: 'page', server: true }]),
    });

    const response = results.page.result as Response;
    expect(results.page.type).toBe('data');
    expect(response.status).toBe(302);
    expect(response.headers.get('Location')).toBe('/login');

    const toRedirect = vi.fn(() => 'followed');
    const custom = await createDataStrategy({ fetch, toRedirect })({
      request: request('/account'),
      matches: fakeMatches([{ id: 'page', server: true }]),
    });
    expect(toRedirect).toHaveBeenCalledWith(body);
    expect(custom.page.result).toBe('followed');
  });

  it('turns a response without X-Rasengan-Data into a route error response', async () => {
    const fetch = vi.fn(
      async () =>
        new Response('Bad Gateway', { status: 502, statusText: 'Bad Gateway' })
    );
    const strategy = createDataStrategy({ fetch });

    const results = await strategy({
      request: request('/a'),
      matches: fakeMatches([{ id: 'page', server: true }]),
    });

    const error = results.page.result as RouteErrorResponse;
    expect(results.page.type).toBe('error');
    expect(error).toBeInstanceOf(RouteErrorResponse);
    expect(error.status).toBe(502);
    expect(error.data).toBe('Bad Gateway');
  });

  it('does not wait forever for a route whose lazy parts fail', async () => {
    const fetch = vi.fn(async () => dataResponse({ page: { data: 'p' } }));
    const strategy = createDataStrategy({ fetch });

    const results = await strategy({
      request: request('/a'),
      matches: fakeMatches([
        { id: 'root', lazyFails: true },
        { id: 'page', server: true },
      ]),
    });

    expect(results.root.type).toBe('error');
    expect(results.page).toEqual({ type: 'data', result: 'p' });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('keeps the types turbo-stream carries', async () => {
    const date = new Date('2026-12-21T00:00:00Z');
    const fetch = vi.fn(async () =>
      dataResponse({ page: { data: { props: { date } } } })
    );
    const results = await createDataStrategy({ fetch })({
      request: request('/a'),
      matches: fakeMatches([{ id: 'page', server: true }]),
    });

    const data = results.page.result as { props: { date: Date } };
    expect(data.props.date).toBeInstanceOf(Date);
    expect(data.props.date.getTime()).toBe(date.getTime());
  });
});

describe('createDataStrategy() observed (RFC-0019, ticket 13)', () => {
  it('reports the data request it read, once, decoded', async () => {
    const fetch = vi.fn(async () =>
      dataResponse({ page: { data: { title: 'Kaede' } } })
    );
    const observe = vi.fn();
    const strategy = createDataStrategy({ fetch, observe });
    await strategy({
      request: request('/squad/Kaede'),
      matches: fakeMatches([
        { id: 'root', load: false },
        { id: 'page', server: true },
      ]),
    });

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(observe).toHaveBeenCalledTimes(1);
    const event = observe.mock.calls[0]![0];
    expect(event).toMatchObject({
      type: 'data-request',
      url: 'https://app.test/squad/Kaede.data?_routes=page',
      status: 200,
      outcome: 'data',
      value: { page: { data: { title: 'Kaede' } } },
    });
    expect(event.headers).toContainEqual([
      DATA_MARKER_HEADER.toLowerCase(),
      'yes',
    ]);
    expect(event.time).toBeTypeOf('number');
    expect(event.duration).toBeGreaterThanOrEqual(0);
  });

  it('reports a redirect, and an answer that is not from the router', async () => {
    const observe = vi.fn();
    await createDataStrategy({
      fetch: async () => dataResponse({ redirect: '/gate', status: 302 }, 202),
      observe,
    })({
      request: request('/vault'),
      matches: fakeMatches([{ id: 'page', server: true }]),
    });
    await createDataStrategy({
      fetch: async () => new Response('<html>', { status: 502 }),
      observe,
    })({
      request: request('/vault'),
      matches: fakeMatches([{ id: 'page', server: true }]),
    });

    expect(
      observe.mock.calls.map(([event]) => [event.outcome, event.status])
    ).toEqual([
      ['redirect', 202],
      ['error', 502],
    ]);
    expect(observe.mock.calls[0]![0].value).toMatchObject({
      redirect: '/gate',
    });
    expect(observe.mock.calls[1]![0].value).toBe('<html>');
  });

  it('keeps an observer that throws away from the navigation', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const results = await createDataStrategy({
      fetch: async () => dataResponse({ page: { data: 1 } }),
      observe: () => {
        throw new Error('broken observer');
      },
    })({
      request: request('/x'),
      matches: fakeMatches([{ id: 'page', server: true }]),
    });
    expect(results.page).toEqual({ type: 'data', result: 1 });
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });
});

describe('createDataStrategy() against pages()', () => {
  function makeRouter(Page: PageComponent): RouterComponent {
    const Layout: LayoutComponent = () => null;
    Layout.path = '/';
    const router = new RouterComponent();
    router.layout = Layout;
    router.pages = [Page];
    router.routers = [];
    router.useParentLayout = true;
    return router;
  }

  function serverFetch(router: RouterComponent): typeof fetch {
    const handler = pages({
      build: { router },
      render: async () => new Response('document'),
      onError: () => {},
    });
    return (async (input: RequestInfo | URL) =>
      handler({ request: new Request(String(input)) })) as typeof fetch;
  }

  it('loads the data of the page from the server', async () => {
    const loader = vi.fn(async () => ({ props: { name: 'Ada' } }));
    const Page: PageComponent = () => null;
    Page.path = '/users/:id';
    Page.loader = loader;
    const router = makeRouter(Page);
    const { compileRouter } = await import('../../index.js');
    const [layoutRoute] = compileRouter(router);
    const pageRoute = layoutRoute.children!.find((r) => r.type === 'page')!;

    const results = await createDataStrategy({ fetch: serverFetch(router) })({
      request: request('/users/1'),
      matches: fakeMatches([
        { id: layoutRoute.id, server: true, load: false },
        { id: pageRoute.id, server: true },
      ]),
    });

    expect(loader).toHaveBeenCalledTimes(1);
    expect(results[pageRoute.id].type).toBe('data');
    expect(
      (results[pageRoute.id].result as { props: { name: string } }).props.name
    ).toBe('Ada');
  });

  it('follows a redirect of the loader', async () => {
    const Page: PageComponent = () => null;
    Page.path = '/account';
    Page.loader = async () => {
      throw redirect('/login');
    };
    const router = makeRouter(Page);
    const { compileRouter } = await import('../../index.js');
    const pageRoute = compileRouter(router)[0].children!.find(
      (r) => r.type === 'page'
    )!;

    const results = await createDataStrategy({ fetch: serverFetch(router) })({
      request: request('/account'),
      matches: fakeMatches([{ id: pageRoute.id, server: true }]),
    });

    const response = results[pageRoute.id].result as Response;
    expect(response.status).toBe(302);
    expect(response.headers.get('Location')).toBe('/login');
  });
});

describe('createDataStrategy() on a static site', () => {
  /** A `.data` file as a static file server answers it: no router header. */
  function staticFile(value: unknown): Response {
    return new Response(encode(value), {
      headers: { 'Content-Type': 'application/octet-stream' },
    });
  }

  it('asks for the whole file, without _routes, and reads it without the router header', async () => {
    const fetch = vi.fn(async () =>
      staticFile({ root: { data: 'r' }, page: { data: 'p' } })
    );
    const strategy = createDataStrategy({ fetch, static: true });

    const results = await strategy({
      request: request('/a'),
      matches: fakeMatches([
        { id: 'root', server: true, load: false },
        { id: 'page', server: true },
      ]),
    });

    expect(String((fetch.mock.calls[0] as unknown[])[0])).toBe(
      'https://app.test/a.data'
    );
    expect(results).toEqual({ page: { type: 'data', result: 'p' } });
  });

  it('follows the redirect a static file holds', async () => {
    const fetch = vi.fn(async () =>
      staticFile({ redirect: '/b', status: 302, replace: false, reload: false })
    );
    const results = await createDataStrategy({ fetch, static: true })({
      request: request('/a'),
      matches: fakeMatches([{ id: 'page', server: true }]),
    });

    const response = results.page.result as Response;
    expect(response.status).toBe(302);
    expect(response.headers.get('Location')).toBe('/b');
  });

  it('turns a missing file, or the HTML of a fallback page, into a route error response', async () => {
    const missing = await createDataStrategy({
      fetch: vi.fn(async () => new Response('Not Found', { status: 404 })),
      static: true,
    })({
      request: request('/a'),
      matches: fakeMatches([{ id: 'page', server: true }]),
    });
    expect((missing.page.result as RouteErrorResponse).status).toBe(404);

    const fallback = await createDataStrategy({
      fetch: vi.fn(
        async () =>
          new Response('<!DOCTYPE html>', {
            headers: { 'Content-Type': 'text/html' },
          })
      ),
      static: true,
    })({
      request: request('/a'),
      matches: fakeMatches([{ id: 'page', server: true }]),
    });
    expect(fallback.page.type).toBe('error');
    expect(fallback.page.result).toBeInstanceOf(RouteErrorResponse);
  });

  it('still refuses a response without the router header when the site is not static', async () => {
    const results = await createDataStrategy({
      fetch: vi.fn(async () => staticFile({ page: { data: 'p' } })),
    })({
      request: request('/a'),
      matches: fakeMatches([{ id: 'page', server: true }]),
    });
    expect(results.page.type).toBe('error');
  });
});

// RFC-0020, ticket 03 (Decision 0035): a loader that runs in the browser gets
// the data of its route's server loader through serverLoader()
describe('createDataStrategy(), serverLoader()', () => {
  it('sends a request of its own, next to the shared one', async () => {
    const fetch = vi.fn(async (input: unknown) =>
      String(input).includes('_routes=root')
        ? dataResponse({ root: { data: 'root' } })
        : dataResponse({ page: { data: { props: { name: 'server' } } } })
    );
    const strategy = createDataStrategy({ fetch });

    const results = await strategy({
      request: request('/a'),
      matches: fakeMatches([
        { id: 'root', server: true },
        {
          id: 'page',
          browser: async ({ serverLoader }) => ({
            client: await serverLoader!(),
          }),
        },
      ]),
    });

    expect(fetch.mock.calls.map((call) => String(call[0])).sort()).toEqual([
      'https://app.test/a.data?_routes=page',
      'https://app.test/a.data?_routes=root',
    ]);
    expect(results).toEqual({
      root: { type: 'data', result: 'root' },
      page: {
        type: 'data',
        result: { client: { props: { name: 'server' } } },
      },
    });
  });

  it('sends nothing until it is called', async () => {
    const fetch = vi.fn();
    const strategy = createDataStrategy({ fetch });

    const results = await strategy({
      request: request('/a'),
      matches: fakeMatches([{ id: 'page', browser: () => 'cached' }]),
    });

    expect(fetch).not.toHaveBeenCalled();
    expect(results.page).toEqual({ type: 'data', result: 'cached' });
  });

  it('reads the static file once for the navigation', async () => {
    const fetch = vi.fn(
      async () =>
        new Response(encode({ root: { data: 'r' }, page: { data: 'p' } }))
    );
    const strategy = createDataStrategy({ fetch, static: true });
    const fromServer = async ({ serverLoader }: any) => serverLoader();

    const results = await strategy({
      request: request('/a'),
      matches: fakeMatches([
        { id: 'root', browser: fromServer },
        { id: 'page', browser: fromServer },
      ]),
    });

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(String((fetch.mock.calls[0] as unknown[])[0])).toBe(
      'https://app.test/a.data'
    );
    expect(results).toEqual({
      root: { type: 'data', result: 'r' },
      page: { type: 'data', result: 'p' },
    });
  });

  it('throws the redirect and the error the server answers', async () => {
    const strategy = (answer: Response) =>
      createDataStrategy({ fetch: async () => answer })({
        request: request('/a'),
        matches: fakeMatches([
          { id: 'page', browser: async ({ serverLoader }) => serverLoader!() },
        ]),
      });

    const redirected = await strategy(
      dataResponse({ redirect: '/login', status: 302 }, 202)
    );
    expect(redirected.page.type).toBe('error');
    const response = redirected.page.result as Response;
    expect(response.status).toBe(302);
    expect(response.headers.get('Location')).toBe('/login');

    const failed = await strategy(
      dataResponse(
        { page: { error: new RouteErrorResponse(403, 'Forbidden') } },
        403
      )
    );
    expect(failed.page.type).toBe('error');
    expect((failed.page.result as RouteErrorResponse).status).toBe(403);
  });
});
