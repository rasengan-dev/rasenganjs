// @vitest-environment jsdom
/*
 * Adapted from React Router 8.5.5 (packages/react-router/__tests__/:
 * data-memory-router-test.tsx, layout-routes-test.tsx, useOutlet-test.tsx,
 * router-loader-data-test.tsx), https://github.com/remix-run/react-router
 *
 * Copyright (c) React Training LLC 2015-2019
 * Copyright (c) Remix Software Inc. 2020-2021
 * Copyright (c) Shopify Inc. 2022-2023
 *
 * Published under the MIT license. The full notice is in THIRD_PARTY_NOTICES.md,
 * at the root of this package.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_PENDING_DELAY,
  isRouteErrorResponse,
  Outlet,
  useLoaderData,
  useOutletContext,
  useRouteError,
  useRouteLoaderData,
  type ReactRoute,
} from '../../react.js';
import type { RouterEvent } from '../../client/router.js';
import { act, createDeferred, flush, renderRoutes } from './render.js';

afterEach(() => {
  document.body.innerHTML = '';
  vi.useRealTimers();
});

function Layout() {
  return (
    <div>
      Layout:{String(useLoaderData())}
      <Outlet />
    </div>
  );
}

function Data({ name }: { name: string }) {
  return (
    <p>
      {name}:{String(useLoaderData())}
    </p>
  );
}

function Boundary() {
  const error = useRouteError();
  return (
    <p>
      Boundary:
      {isRouteErrorResponse(error)
        ? `${error.status} ${error.data}`
        : (error as Error).message}
    </p>
  );
}

describe('RouterProvider', () => {
  it('renders the nested branch, each route in its parent outlet', () => {
    const t = renderRoutes(
      [
        {
          id: 'root',
          path: '/',
          Component: Layout,
          loader: () => 'L',
          children: [
            {
              id: 'users',
              path: 'users',
              Component: () => (
                <section>
                  Users
                  <Outlet />
                </section>
              ),
              children: [
                {
                  id: 'user',
                  path: ':id',
                  Component: () => <Data name="User" />,
                  loader: () => 'U',
                },
              ],
            },
          ],
        },
      ],
      {
        initialEntries: ['/users/1'],
        hydrationData: {
          loaderData: { root: 'ROOT', user: 'USER 1' },
          errors: null,
        },
      }
    );
    expect(t.text()).toBe('Layout:ROOTUsersUser:USER 1');
  });

  it('renders the child route of a route without a component', () => {
    const t = renderRoutes(
      [
        {
          id: 'root',
          path: '/',
          children: [
            { id: 'page', path: 'page', Component: () => <p>Page</p> },
          ],
        },
      ],
      { initialEntries: ['/page'] }
    );
    expect(t.text()).toBe('Page');
  });

  it('gives the outlet context to the child route', () => {
    function Child() {
      return <p>{useOutletContext<{ theme: string }>().theme}</p>;
    }
    const t = renderRoutes(
      [
        {
          id: 'root',
          path: '/',
          Component: () => <Outlet context={{ theme: 'dark' }} />,
          children: [{ id: 'child', index: true, Component: Child }],
        },
      ],
      {}
    );
    expect(t.text()).toBe('dark');
  });

  it('renders new data after a navigation', async () => {
    const t = renderRoutes(
      [
        {
          id: 'root',
          path: '/',
          Component: Layout,
          loader: () => 'L',
          children: [
            {
              id: 'a',
              path: 'a',
              Component: () => <Data name="A" />,
              loader: () => 'A DATA',
            },
            {
              id: 'b',
              path: 'b',
              Component: () => <Data name="B" />,
              loader: () => 'B DATA',
            },
          ],
        },
      ],
      {
        initialEntries: ['/a'],
        hydrationData: { loaderData: { root: 'ROOT', a: 'A' }, errors: null },
      }
    );
    expect(t.text()).toBe('Layout:ROOTA:A');
    await act(() => t.router.navigate('/b'));
    expect(t.text()).toBe('Layout:ROOTB:B DATA');
  });

  it('reads the data of another route by its identifier', () => {
    function Child() {
      return <p>{String(useRouteLoaderData('root'))}</p>;
    }
    const t = renderRoutes(
      [
        {
          id: 'root',
          path: '/',
          loader: () => 'L',
          Component: () => <Outlet />,
          children: [{ id: 'child', index: true, Component: Child }],
        },
      ],
      { hydrationData: { loaderData: { root: 'FROM ROOT' }, errors: null } }
    );
    expect(t.text()).toBe('FROM ROOT');
  });

  it('renders the revalidated data', async () => {
    let count = 0;
    const t = renderRoutes(
      [
        {
          id: 'root',
          path: '/',
          loader: () => ++count,
          Component: () => <p>{String(useLoaderData())}</p>,
        },
      ],
      { hydrationData: { loaderData: { root: 0 }, errors: null } }
    );
    expect(t.text()).toBe('0');
    await act(() => t.router.revalidate());
    expect(t.text()).toBe('1');
  });
});

describe('error boundaries', () => {
  it("renders a loader error in the route's error boundary", async () => {
    const t = renderRoutes(
      [
        {
          id: 'root',
          path: '/',
          Component: () => (
            <div>
              Root
              <Outlet />
            </div>
          ),
          children: [
            {
              id: 'child',
              path: 'child',
              Component: () => <p>Child</p>,
              ErrorBoundary: Boundary,
              loader: () => {
                throw new Error('Kaboom');
              },
            },
          ],
        },
      ],
      {}
    );
    await act(() => t.router.navigate('/child'));
    expect(t.text()).toBe('RootBoundary:Kaboom');
  });

  it('bubbles to the nearest error boundary', async () => {
    const t = renderRoutes(
      [
        {
          id: 'root',
          path: '/',
          Component: () => (
            <div>
              Root
              <Outlet />
            </div>
          ),
          children: [
            {
              id: 'parent',
              path: 'parent',
              ErrorBoundary: Boundary,
              Component: () => (
                <div>
                  Parent
                  <Outlet />
                </div>
              ),
              children: [
                {
                  id: 'child',
                  path: 'child',
                  Component: () => <p>Child</p>,
                  loader: () => {
                    throw new Error('From child');
                  },
                },
              ],
            },
          ],
        },
      ],
      {}
    );
    await act(() => t.router.navigate('/parent/child'));
    expect(t.text()).toBe('RootBoundary:From child');
  });

  it('renders an error thrown while rendering', () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    const onError = vi.fn();
    function Broken(): never {
      throw new Error('Render failed');
    }
    const t = renderRoutes(
      [
        {
          id: 'root',
          path: '/',
          ErrorBoundary: Boundary,
          Component: () => <Outlet />,
          children: [{ id: 'child', index: true, Component: Broken }],
        },
      ],
      {},
      { onError }
    );
    expect(t.text()).toBe('Boundary:Render failed');
    expect(onError).toHaveBeenCalledWith(
      new Error('Render failed'),
      expect.objectContaining({ routeId: 'root' })
    );
    consoleError.mockRestore();
  });

  it('gives the not-found error to the root boundary', async () => {
    const t = renderRoutes(
      [
        {
          id: 'root',
          path: '/',
          ErrorBoundary: Boundary,
          Component: () => <p>Home</p>,
        },
      ],
      { initialEntries: ['/missing'] }
    );
    expect(t.text()).toBe('Boundary:404 No route matches URL "/missing"');
  });

  it('shows the error itself in development without a reporter', () => {
    const t = renderRoutes(
      [
        {
          id: 'root',
          path: '/',
          loader: () => null,
          Component: () => <p>Never</p>,
        },
      ],
      {
        hydrationData: {
          loaderData: {},
          errors: { root: new Error('Server') },
        },
      }
    );
    expect(t.text()).toContain('Server');
  });

  it('reports the error and shows its message in development', () => {
    const onError = vi.fn();
    const t = renderRoutes(
      [
        {
          id: 'root',
          path: '/',
          loader: () => null,
          Component: () => <p>Never</p>,
        },
      ],
      {
        hydrationData: {
          loaderData: {},
          errors: { root: new Error('Server') },
        },
      },
      { onError }
    );
    expect(t.text()).toBe('Server');
    expect(onError).toHaveBeenCalledWith(new Error('Server'), {
      location: expect.objectContaining({ pathname: '/' }),
      routeId: 'root',
    });
  });

  it('reports each new loader error once', async () => {
    const onError = vi.fn();
    const t = renderRoutes(
      [
        {
          id: 'root',
          path: '/',
          ErrorBoundary: Boundary,
          Component: () => <Outlet />,
          children: [
            {
              id: 'child',
              path: 'child',
              loader: () => {
                throw new Error('Once');
              },
            },
          ],
        },
      ],
      {},
      { onError }
    );
    await act(() => t.router.navigate('/child'));
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith(new Error('Once'), {
      location: expect.objectContaining({ pathname: '/child' }),
      routeId: 'root',
    });
  });

  it('recovers when the location changes', async () => {
    const t = renderRoutes(
      [
        {
          id: 'root',
          path: '/',
          ErrorBoundary: Boundary,
          Component: () => <Outlet />,
          children: [
            { id: 'home', index: true, Component: () => <p>Home</p> },
            {
              id: 'bad',
              path: 'bad',
              loader: () => {
                throw new Error('Bad');
              },
            },
          ],
        },
      ],
      {}
    );
    await act(() => t.router.navigate('/bad'));
    expect(t.text()).toBe('Boundary:Bad');
    await act(() => t.router.navigate('/'));
    expect(t.text()).toBe('Home');
  });

  it('says when a boundary commits without an error', async () => {
    let broken = true;
    const Page = () => {
      if (broken) throw new Error('Render');
      return <p>Page</p>;
    };
    const onRouteRendered = vi.fn();
    const t = renderRoutes(
      [
        {
          id: 'root',
          path: '/',
          Component: () => <Outlet />,
          children: [
            { id: 'home', index: true, Component: () => <p>Home</p> },
            {
              id: 'page',
              path: 'page',
              ErrorBoundary: Boundary,
              Component: Page,
            },
          ],
        },
      ],
      { initialEntries: ['/page'] },
      { onError: () => {}, onRouteRendered }
    );
    expect(t.text()).toBe('Boundary:Render');
    // The root rendered, the boundary of the page caught the error
    expect(onRouteRendered).toHaveBeenCalledWith('root');
    expect(onRouteRendered).not.toHaveBeenCalledWith('page');

    broken = false;
    await act(() => t.router.navigate('/'));
    onRouteRendered.mockClear();
    await act(() => t.router.navigate('/page'));
    expect(t.text()).toBe('Page');
    expect(onRouteRendered).toHaveBeenCalledWith('page');
  });
});

describe('Pending', () => {
  function pendingRoutes(loader: () => Promise<unknown>): ReactRoute[] {
    return [
      {
        id: 'root',
        path: '/',
        Component: () => (
          <div>
            Root
            <Outlet />
          </div>
        ),
        children: [
          { id: 'home', index: true, Component: () => <p>Home</p> },
          {
            id: 'slow',
            path: 'slow',
            loader,
            Pending: () => <p>Loading slow</p>,
            Component: () => <Data name="Slow" />,
          },
        ],
      },
    ];
  }

  it('keeps the page during the delay, then shows the Pending of the loading route', async () => {
    vi.useFakeTimers();
    const deferred = createDeferred();
    const t = renderRoutes(
      pendingRoutes(() => deferred.promise),
      {}
    );
    act(() => void t.router.navigate('/slow'));
    expect(t.text()).toBe('RootHome');

    act(() => vi.advanceTimersByTime(DEFAULT_PENDING_DELAY - 1));
    expect(t.text()).toBe('RootHome');

    act(() => vi.advanceTimersByTime(1));
    // The layout it keeps stays, the route it loads shows its Pending
    expect(t.text()).toBe('RootLoading slow');

    deferred.resolve('DONE');
    await flush();
    expect(t.text()).toBe('RootSlow:DONE');
  });

  it('never shows Pending for a navigation faster than the delay', async () => {
    vi.useFakeTimers();
    const deferred = createDeferred();
    const t = renderRoutes(
      pendingRoutes(() => deferred.promise),
      {}
    );
    const seen: string[] = [];
    act(() => void t.router.navigate('/slow'));
    act(() => vi.advanceTimersByTime(100));
    seen.push(t.text());
    deferred.resolve('FAST');
    await flush();
    act(() => vi.advanceTimersByTime(1000));
    seen.push(t.text());
    expect(seen).toEqual(['RootHome', 'RootSlow:FAST']);
  });

  it('uses the delay of the route', async () => {
    vi.useFakeTimers();
    const routes = pendingRoutes(() => new Promise(() => {}));
    routes[0]!.children![1]!.pendingDelay = 0;
    const t = renderRoutes(routes, {});
    act(() => void t.router.navigate('/slow'));
    act(() => vi.advanceTimersByTime(0));
    expect(t.text()).toBe('RootLoading slow');
  });

  it('reports when Pending showed, then when the page rendered (RFC-0019, ticket 13)', async () => {
    vi.useFakeTimers();
    const deferred = createDeferred();
    const events: RouterEvent[] = [];
    const t = renderRoutes(
      pendingRoutes(() => deferred.promise),
      {},
      { observe: (event) => events.push(event) }
    );
    act(() => void t.router.navigate('/slow?tab=1'));
    act(() => vi.advanceTimersByTime(DEFAULT_PENDING_DELAY));
    expect(events).toEqual([
      expect.objectContaining({
        type: 'pending',
        routeId: 'slow',
        delay: DEFAULT_PENDING_DELAY,
        location: '/slow?tab=1',
      }),
    ]);

    deferred.resolve('DONE');
    await flush();
    expect(t.text()).toBe('RootSlow:DONE');
    expect(events.map((event) => event.type)).toEqual(['pending', 'render']);
    const render = events[1] as Extract<RouterEvent, { type: 'render' }>;
    expect(render.location).toBe('/slow?tab=1');
    expect(render.duration).toBeGreaterThanOrEqual(0);
    expect(render.time).toBeTypeOf('number');
  });

  it('uses the delay of the provider', async () => {
    vi.useFakeTimers();
    const t = renderRoutes(
      pendingRoutes(() => new Promise(() => {})),
      {},
      { pendingDelay: 1000 }
    );
    act(() => void t.router.navigate('/slow'));
    act(() => vi.advanceTimersByTime(999));
    expect(t.text()).toBe('RootHome');
    act(() => vi.advanceTimersByTime(1));
    expect(t.text()).toBe('RootLoading slow');
  });

  it('shows the Pending of the routes without data on the first page, at once', async () => {
    const deferred = createDeferred();
    const t = renderRoutes(
      pendingRoutes(() => deferred.promise),
      {
        initialEntries: ['/slow'],
      }
    );
    expect(t.text()).toBe('RootLoading slow');
    deferred.resolve('READY');
    await flush();
    expect(t.text()).toBe('RootSlow:READY');
  });

  it('renders nothing on the first page when no route above has a Pending', async () => {
    const deferred = createDeferred();
    const t = renderRoutes(
      [
        {
          id: 'root',
          path: '/',
          loader: () => deferred.promise,
          Component: () => <Data name="Root" />,
        },
      ],
      {}
    );
    expect(t.text()).toBe('');
    deferred.resolve('R');
    await flush();
    expect(t.text()).toBe('Root:R');
  });

  it('keeps the page when the navigation changes no route', async () => {
    vi.useFakeTimers();
    const t = renderRoutes(
      pendingRoutes(() => new Promise(() => {})),
      {
        initialEntries: ['/slow'],
        hydrationData: { loaderData: { slow: 'S' }, errors: null },
      }
    );
    act(() => void t.router.navigate('/slow?page=2'));
    act(() => vi.advanceTimersByTime(5000));
    expect(t.text()).toBe('RootSlow:S');
  });
});
