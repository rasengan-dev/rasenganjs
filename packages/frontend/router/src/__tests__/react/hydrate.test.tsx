// @vitest-environment jsdom
// The whole path of a page (RFC-0018, ticket 15): `pages()` loads it, the
// static router renders it, `hydrate()` starts from what the server wrote, and
// a navigation asks the server for its data.
import { act } from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { compileRouter, flatRoutes, notFound } from '../../index.js';
import { hydrate, type HydrateOptions } from '../../client.js';
import { pages } from '../../server.js';
import {
  createReactRoutes,
  createStaticRouter,
  Link,
  Outlet,
  RouterProvider,
  useRouteError,
} from '../../react.js';
import { preloadMatches } from '../../building/preload-matches.js';
import type { RouterComponent } from '../../model/router-component.js';
import { flush } from './render.js';

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

/** The modules of an application, as the server or the browser sees them. */
function modules(browser: boolean): Record<string, () => Promise<any>> {
  const Layout = ({ site }: any) => (
    <main>
      <h1>{site}</h1>
      <Link to="/users/2">Two</Link>
      <Link to="/broken">Broken</Link>
      <Outlet />
    </main>
  );
  const Home = ({ at }: any) => <p>Home {at.getUTCFullYear()}</p>;
  Home.metadata = { title: 'Home', description: 'd' };
  const User = ({ name, params }: any) => (
    <p>
      {name} is {params.id}
    </p>
  );
  // The client build removes `loader` and leaves its mark
  const withLoader = (loader: (args: any) => unknown) =>
    browser ? { __rasenganServerLoader: true } : { loader };

  const routes = '/src/app/_routes';
  return {
    [`${routes}/layout.tsx`]: async () => ({
      default: Layout,
      ...withLoader(() => ({ props: { site: 'Site' } })),
    }),
    [`${routes}/index.page.tsx`]: async () => ({
      default: Home,
      ...withLoader(() => ({ props: { at: new Date('2026-06-01') } })),
    }),
    [`${routes}/users/[id].page.tsx`]: async () => ({
      default: User,
      Pending: () => <p>Loading the user</p>,
      pendingDelay: 0,
      ...withLoader(({ params }) => ({ props: { name: `User${params.id}` } })),
    }),
    [`${routes}/broken.page.tsx`]: async () => ({
      default: () => <p>never</p>,
      ErrorBoundary: () => (
        <p>Own boundary {(useRouteError() as any).status}</p>
      ),
      ...withLoader(() => {
        throw notFound();
      }),
    }),
  };
}

const appRouter = (browser: boolean) =>
  flatRoutes(
    () => modules(browser) as any
  ) as unknown as Promise<RouterComponent>;

let requests: string[] = [];
let root: Root | undefined;

async function visit(path: string, options?: HydrateOptions) {
  const server = await appRouter(false);
  const handler = pages({
    build: { router: server },
    onError: () => {},
    render: async (page) => {
      const routes = createReactRoutes(compileRouter(page.router));
      await preloadMatches(page.url.pathname, routes);
      const router = createStaticRouter(routes, page);
      const html = renderToString(<RouterProvider router={router} />);
      const scripts = await new Response(
        await (
          await import('react-dom/server.edge')
        ).renderToReadableStream(<page.HydrationScripts />)
      ).text();
      return new Response(html + '<!--split-->' + scripts, {
        status: page.status,
      });
    },
  });

  vi.stubGlobal('fetch', async (input: any, init: any) => {
    const url = new URL(String(input), 'http://localhost');
    requests.push(url.pathname + decodeURIComponent(url.search));
    return handler({ request: new Request(url, { signal: init?.signal }) });
  });

  const response = await handler({
    request: new Request(`http://localhost${path}`),
  });
  const [html, scripts] = (await response.text()).split('<!--split-->');
  for (const [, code] of scripts!.matchAll(
    /<script[^>]*>([\s\S]*?)<\/script>/g
  )) {
    new Function(code!)();
  }

  window.history.replaceState(null, '', path);
  const container = document.createElement('div');
  container.innerHTML = html!;
  document.body.replaceChildren(container);

  const recovered: unknown[] = [];
  const router = await hydrate(await appRouter(true), options);
  await act(async () => {
    root = hydrateRoot(container, <RouterProvider router={router} />, {
      onRecoverableError: (error) => recovered.push(error),
    });
  });
  return { response, html: html!, container, recovered, router };
}

beforeEach(() => {
  requests = [];
});
afterEach(async () => {
  await act(async () => root?.unmount());
  delete (window as any).__rasenganHydration;
  vi.unstubAllGlobals();
});

describe('hydrate()', () => {
  it('starts from the page of the server, without a request nor a mismatch', async () => {
    const { html, container, recovered, router } = await visit('/');

    expect(html).toContain('Home');
    expect(container.innerHTML).toBe(html);
    expect(container.textContent).toContain('Home 2026');
    expect(recovered).toEqual([]);
    expect(router.state.initialized).toBe(true);
    expect(requests).toEqual([]);
  });

  it('asks the server for the data of the next page, and shows the Pending of its module', async () => {
    const { container, router } = await visit('/');
    const answer = globalThis.fetch;
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    vi.stubGlobal('fetch', async (...args: Parameters<typeof fetch>) => {
      await held;
      return answer(...args);
    });

    await act(async () => container.querySelector('a')!.click());
    // The module was not loaded when the navigation started
    await vi.waitFor(async () => {
      await flush();
      expect(container.textContent).toContain('Loading the user');
    });
    expect(container.textContent).toContain('Site');

    release();
    await flush();
    await vi.waitFor(async () => {
      await flush();
      expect(container.textContent).toContain('User2 is 2');
    });
    expect(router.state.location.pathname).toBe('/users/2');
    expect(requests).toEqual(['/users/2.data?_routes=users/[id]']);
  });

  it('renders the ErrorBoundary of the module, on the server and in the browser', async () => {
    const { response, html, container, recovered } = await visit('/broken');
    expect(response.status).toBe(404);
    expect(html).toContain('Own boundary');
    expect(container.textContent).toContain('Own boundary 404');
    expect(container.textContent).toContain('Site');
    expect(recovered).toEqual([]);
  });

  it('renders the not-found route', async () => {
    const { response, container, recovered } = await visit('/nowhere');
    expect(response.status).toBe(404);
    expect(container.textContent).toContain('Page not found');
    expect(recovered).toEqual([]);
  });
});

describe('createStaticRouter()', () => {
  it('refuses to navigate while rendering on the server', async () => {
    const routes = createReactRoutes(compileRouter(await appRouter(false)));
    const router = createStaticRouter(routes, {
      url: new URL('http://localhost/?a=1'),
      matches: [],
      loaderData: {},
      errors: null,
    });
    expect(() => router.navigate('/users/2')).toThrow('on the server');
    expect(router.createHref('/users/2?a=1#b')).toBe('/users/2?a=1#b');
    expect(router.state.location.search).toBe('?a=1');
  });

  it('names a route the tree does not hold', () => {
    expect(() =>
      createStaticRouter([], {
        url: new URL('http://localhost/'),
        matches: [
          { route: { id: 'x' }, params: {}, pathname: '/', pathnameBase: '/' },
        ],
        loaderData: {},
        errors: null,
      })
    ).toThrow('No route "x"');
  });
});

describe('two copies of the router', () => {
  it('share their contexts: an Outlet of one renders the route of the other', async () => {
    vi.resetModules();
    const copy = await import('../../react.js');
    expect(copy.Outlet).not.toBe(Outlet);

    const router = createStaticRouter(
      [
        {
          id: 'layout',
          path: '/',
          Component: () => <copy.Outlet />,
          children: [
            { id: 'page', index: true, Component: () => <p>the page</p> },
          ],
        },
      ],
      {
        url: new URL('http://localhost/'),
        matches: ['layout', 'page'].map((id) => ({
          route: { id },
          params: {},
          pathname: '/',
          pathnameBase: '/',
        })),
        loaderData: {},
        errors: null,
      }
    );
    expect(renderToString(<RouterProvider router={router} />)).toBe(
      '<p>the page</p>'
    );
  });
});
