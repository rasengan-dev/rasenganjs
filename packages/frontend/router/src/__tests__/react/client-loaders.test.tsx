// @vitest-environment jsdom
// The gaps of RFC-0020 (ticket 01), on the whole path of a page: `pages()`
// renders it, `hydrate()` starts from what the server wrote, and a navigation
// loads the next page. Each `it.fails` names the ticket that makes it pass.
import { act } from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  compileRouter,
  defineRouter,
  flatRoutes,
  RouterComponent,
  type LayoutComponent,
  type PageComponent,
} from '../../index.js';
import {
  hydrate,
  markServerLoader,
  type HydrateOptions,
  type RouterEvent,
} from '../../client.js';
import { pages } from '../../server.js';
import {
  createReactRoutes,
  createStaticRouter,
  Link,
  Outlet,
  RouterProvider,
} from '../../react.js';
import { preloadMatches } from '../../building/preload-matches.js';
import { flush } from './render.js';

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let requests: string[] = [];
let root: Root | undefined;

/**
 * Loads `path` from the server, then hydrates it in the browser. `app(true)`
 * gives the router as the client build sees it, `app(false)` as the server
 * sees it.
 */
async function visit(
  path: string,
  app: (browser: boolean) => Promise<RouterComponent>,
  options?: HydrateOptions
) {
  const handler = pages({
    build: { router: await app(false) },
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
  const router = await hydrate(await app(true), options);
  await act(async () => {
    root = hydrateRoot(container, <RouterProvider router={router} />, {
      onRecoverableError: (error) => recovered.push(error),
    });
  });
  return { container, router, html: html!, recovered };
}

/** Follows the link to `/users/2`, and waits until `text` shows. */
async function navigate(container: HTMLElement, text: string) {
  await act(async () =>
    container.querySelector<HTMLAnchorElement>('a[href="/users/2"]')!.click()
  );
  await vi.waitFor(async () => {
    await flush();
    expect(container.textContent).toContain(text);
  });
}

const Layout = () => (
  <main>
    <Link to="/users/2">Two</Link>
    <Outlet />
  </main>
);
const Home = () => <p>Home</p>;
const User = ({ name }: { name?: string }) => <p>Name: {name}</p>;

/**
 * A file-based application whose `users/[id]` page has the given module: the
 * server sees `server`, the browser sees `browser` (the client build removed
 * `loader` and left its mark).
 */
function fileApp(userModule: {
  server: Record<string, unknown>;
  browser: Record<string, unknown>;
}) {
  return (browser: boolean) => {
    const routes = '/src/app/_routes';
    const modules = {
      [`${routes}/layout.tsx`]: async () => ({ default: Layout }),
      [`${routes}/index.page.tsx`]: async () => ({ default: Home }),
      [`${routes}/users/[id].page.tsx`]: async () => ({
        default: User,
        ...(browser ? userModule.browser : userModule.server),
      }),
    };
    return flatRoutes(
      () => modules as any
    ) as unknown as Promise<RouterComponent>;
  };
}

const serverLoader = ({ params }: any) => ({
  props: { name: `User${params.id}` },
});
const SERVER_MARK = { __rasenganServerLoader: true };

beforeEach(() => {
  requests = [];
});
afterEach(async () => {
  await act(async () => root?.unmount());
  root = undefined;
  delete (window as any).__rasenganHydration;
  vi.unstubAllGlobals();
});

describe('clientLoader on a client navigation', () => {
  it('runs in the browser, and sends no data request for its route', async () => {
    const clientLoader = vi.fn(({ params }: any) => ({
      props: { name: `Client${params.id}` },
    }));
    const app = fileApp({
      server: { clientLoader },
      browser: { clientLoader },
    });

    const { container } = await visit('/', app);
    await navigate(container, 'Name: Client2');

    expect(clientLoader).toHaveBeenCalledTimes(1);
    expect(requests).toEqual([]);
  });

  it('gets the data of the route loader through serverLoader()', async () => {
    const clientLoader = async ({ serverLoader }: any) => {
      const { props } = await serverLoader();
      return { props: { name: `${props.name} (cached)` } };
    };
    const app = fileApp({
      server: { loader: serverLoader, clientLoader },
      browser: { ...SERVER_MARK, clientLoader },
    });

    const { container } = await visit('/', app);
    await navigate(container, 'Name: User2 (cached)');

    expect(requests).toEqual(['/users/2.data?_routes=users/[id]']);
  });
});

describe('clientLoader on a client navigation, its other results', () => {
  it('gives the route the meta it returns', async () => {
    const clientLoader = () => ({
      props: { name: 'Client' },
      meta: { title: 'Client title', description: 'd' },
    });
    const app = fileApp({
      server: { loader: serverLoader, clientLoader },
      browser: { ...SERVER_MARK, clientLoader },
    });

    const { container } = await visit('/', app);
    await navigate(container, 'Name: Client');

    await vi.waitFor(() => expect(document.title).toBe('Client title'));
  });

  it('throws a message naming the file when serverLoader() has no server loader', async () => {
    const clientLoader = async ({ serverLoader }: any) => serverLoader();
    const app = fileApp({
      server: { clientLoader },
      browser: { clientLoader },
    });
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});

    const { router, container } = await visit('/', app);
    await act(async () =>
      container.querySelector<HTMLAnchorElement>('a[href="/users/2"]')!.click()
    );
    await vi.waitFor(() => {
      const error = Object.values(router.state.errors ?? {})[0] as Error;
      expect(error?.message).toContain('users/[id].page.tsx');
      expect(error?.message).toContain('has no server loader');
    });
    errors.mockRestore();
  });

  it('reports the client loader in the browser, and the data request of serverLoader()', async () => {
    const events: RouterEvent[] = [];
    const clientLoader = async ({ serverLoader }: any) => serverLoader();
    const app = fileApp({
      server: { loader: serverLoader, clientLoader },
      browser: { ...SERVER_MARK, clientLoader },
    });

    const { container } = await visit('/', app, {
      observe: (event) => events.push(event),
    });
    await navigate(container, 'Name: User2');

    await vi.waitFor(() =>
      expect(
        events.find((e) => e.type === 'loader' && e.routeId === 'users/[id]')
      ).toMatchObject({ runsOn: 'browser', outcome: 'data' })
    );
    expect(events.find((e) => e.type === 'data-request')).toMatchObject({
      url: expect.stringContaining('_routes=users'),
    });
  });
});

describe('clientLoader on the first load', () => {
  it('does not run when the server gave data, without hydrate', async () => {
    const clientLoader = vi.fn(() => ({ props: { name: 'Client' } }));
    const app = fileApp({
      server: { loader: serverLoader, clientLoader },
      browser: { ...SERVER_MARK, clientLoader },
    });

    const { container } = await visit('/users/1', app);
    await flush();

    expect(container.textContent).toContain('Name: User1');
    expect(clientLoader).not.toHaveBeenCalled();
    expect(requests).toEqual([]);
  });

  it('runs once after hydration with hydrate, and reads the hydration data', async () => {
    const clientLoader = Object.assign(
      vi.fn(async ({ serverLoader }: any) => {
        const { props } = await serverLoader();
        return { props: { name: `${props.name} (client)` } };
      }),
      { hydrate: true }
    );
    const app = fileApp({
      server: { loader: serverLoader, clientLoader },
      browser: { ...SERVER_MARK, clientLoader },
    });

    const { container } = await visit('/users/1', app);
    await vi.waitFor(async () => {
      await flush();
      expect(container.textContent).toContain('Name: User1 (client)');
    });

    expect(clientLoader).toHaveBeenCalledTimes(1);
    expect(requests).toEqual([]);
  });
});

describe('a route with a clientLoader and no loader, on the first load', () => {
  it('renders its Pending on the server, then the data of its client loader, without a mismatch', async () => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    const clientLoader = vi.fn(async ({ params }: any) => {
      await held;
      return { props: { name: `Client${params.id}` } };
    });
    const module = {
      clientLoader,
      Pending: () => <p>Loading the user</p>,
    };
    const app = fileApp({ server: module, browser: module });

    const { html, container, recovered } = await visit('/users/1', app);

    expect(html).toContain('Loading the user');
    expect(html).not.toContain('Name:');
    expect(container.textContent).toContain('Loading the user');

    release();
    await vi.waitFor(async () => {
      await flush();
      expect(container.textContent).toContain('Name: Client1');
    });
    expect(clientLoader).toHaveBeenCalledTimes(1);
    expect(recovered).toEqual([]);
    expect(requests).toEqual([]);
  });

  it('is left out of the hydration data and of a data request', async () => {
    const clientLoader = () => ({ props: { name: 'Client' } });
    const app = fileApp({
      server: { clientLoader },
      browser: { clientLoader },
    });
    await visit('/users/1', app);

    const response = await globalThis.fetch('/users/1.data');
    const { decode } = await import('../../turbo-stream.js');
    const { value } = await decode(response.body!);
    expect(Object.keys(value as object)).not.toContain('users/[id]');
  });
});

describe('configuration-based routing', () => {
  /** The router of the application, as the server or the browser sees it. */
  const configApp = (browser: boolean) => {
    const ConfigLayout: LayoutComponent = Layout;
    ConfigLayout.path = '/';
    const ConfigHome: PageComponent = Home;
    ConfigHome.path = '/';
    const ConfigUser: PageComponent = (props: any) => <User {...props} />;
    ConfigUser.path = '/users/:id';
    // In the browser, the stub of a server module (ticket 07) gives a marked
    // function that throws if called
    ConfigUser.loader = browser
      ? markServerLoader(() => {
          throw new Error('runs on the server only');
        })
      : async (args) => serverLoader(args);

    return defineRouter({
      layout: ConfigLayout,
      pages: [ConfigHome, ConfigUser],
    })(RouterComponent) as Promise<RouterComponent>;
  };

  // Ticket 08
  it.fails(
    'fetches a Page.loader from a server module through the data request',
    async () => {
      const { container } = await visit('/', configApp);
      await navigate(container, 'Name: User2');

      expect(requests).toHaveLength(1);
      expect(requests[0]).toMatch(/^\/users\/2\.data/);
    }
  );
});
