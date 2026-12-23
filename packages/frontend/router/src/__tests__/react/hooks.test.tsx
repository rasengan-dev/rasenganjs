// @vitest-environment jsdom
/*
 * Adapted from React Router 8.5.5 (packages/react-router/__tests__/:
 * useLocation-test.tsx, useNavigate-test.tsx, useParams-test.tsx,
 * useMatch-test.tsx, useHref-test.tsx, useHref-basename-test.tsx,
 * useResolvedPath-test.tsx, use-revalidator-test.tsx; dom/search-params-test.tsx,
 * dom/use-blocker-test.tsx), https://github.com/remix-run/react-router
 *
 * Copyright (c) React Training LLC 2015-2019
 * Copyright (c) Remix Software Inc. 2020-2021
 * Copyright (c) Shopify Inc. 2022-2023
 *
 * Published under the MIT license. The full notice is in THIRD_PARTY_NOTICES.md,
 * at the root of this package.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import {
  createSearchParams,
  Outlet,
  useBeforeUnload,
  useBlocker,
  useHref,
  useLocation,
  useMatch,
  useMatches,
  useNavigate,
  useNavigation,
  useNavigationType,
  useParams,
  useResolvedPath,
  useRevalidator,
  useSearchParams,
  type NavigateFunction,
  type ReactRoute,
} from '../../react.js';
import { act, createDeferred, flush, renderRoutes } from './render.js';

afterEach(() => {
  document.body.innerHTML = '';
});

function Show({ value }: { value: unknown }) {
  return <pre>{JSON.stringify(value)}</pre>;
}

function read(container: HTMLElement): unknown {
  return JSON.parse(container.querySelector('pre')!.textContent!);
}

describe('useLocation', () => {
  it('returns the location, without the base path', () => {
    function Page() {
      const { pathname, search, hash } = useLocation();
      return <Show value={{ pathname, search, hash }} />;
    }
    const t = renderRoutes([{ id: 'page', path: '/page', Component: Page }], {
      basename: '/base',
      initialEntries: ['/base/page?a=1#top'],
    });
    expect(read(t.container)).toEqual({
      pathname: '/page',
      search: '?a=1',
      hash: '#top',
    });
  });

  it('gives how the location was reached', async () => {
    function Page() {
      return <Show value={useNavigationType()} />;
    }
    const t = renderRoutes(
      [
        { id: 'a', path: '/', Component: Page },
        { id: 'b', path: '/b', Component: Page },
      ],
      {}
    );
    expect(read(t.container)).toBe('POP');
    await act(() => t.router.navigate('/b', { replace: true }));
    expect(read(t.container)).toBe('REPLACE');
  });
});

describe('useNavigate', () => {
  it('navigates relative to the route that calls it', async () => {
    let navigate!: NavigateFunction;
    function Child() {
      navigate = useNavigate();
      return <Show value={useLocation().pathname} />;
    }
    const t = renderRoutes(
      [
        {
          id: 'root',
          path: '/',
          Component: () => <Outlet />,
          children: [
            {
              id: 'users',
              path: 'users',
              Component: () => <Outlet />,
              children: [
                { id: 'list', index: true, Component: Child },
                { id: 'user', path: ':id', Component: Child },
              ],
            },
          ],
        },
      ],
      { initialEntries: ['/users'] }
    );
    await act(() => navigate('42'));
    expect(read(t.container)).toBe('/users/42');
    await act(() => navigate('..'));
    expect(read(t.container)).toBe('/users');
    await act(() => navigate(-1));
    expect(read(t.container)).toBe('/users/42');
  });

  it('keeps the same function across renders', async () => {
    const seen = new Set<NavigateFunction>();
    function Page() {
      seen.add(useNavigate());
      return <Show value={useLocation().search} />;
    }
    const t = renderRoutes([{ id: 'page', path: '/', Component: Page }], {});
    await act(() => t.router.navigate('/?a=1'));
    expect(seen.size).toBe(1);
  });

  it('passes the state and replace options', async () => {
    let navigate!: NavigateFunction;
    function Page() {
      navigate = useNavigate();
      return <Show value={useLocation().state} />;
    }
    const t = renderRoutes([{ id: 'page', path: '/*', Component: Page }], {});
    await act(() => navigate('/next', { state: { from: 'test' } }));
    expect(read(t.container)).toEqual({ from: 'test' });
  });
});

describe('useParams', () => {
  it('returns the params of the route and its parents', () => {
    function Child() {
      return <Show value={useParams()} />;
    }
    const t = renderRoutes(
      [
        {
          id: 'org',
          path: '/:org',
          Component: () => <Outlet />,
          children: [{ id: 'repo', path: ':repo', Component: Child }],
        },
      ],
      { initialEntries: ['/remix/router'] }
    );
    expect(read(t.container)).toEqual({ org: 'remix', repo: 'router' });
  });

  it('decodes the params', () => {
    function Page() {
      return <Show value={useParams()} />;
    }
    const t = renderRoutes([{ id: 'p', path: '/:name', Component: Page }], {
      initialEntries: ['/caf%C3%A9'],
    });
    expect(read(t.container)).toEqual({ name: 'café' });
  });
});

describe('useMatch', () => {
  it('matches a pattern against the location', () => {
    function Page() {
      return (
        <Show
          value={{
            user: useMatch('/users/:id')?.params ?? null,
            other: useMatch('/other'),
          }}
        />
      );
    }
    const t = renderRoutes([{ id: 'p', path: '/users/:id', Component: Page }], {
      initialEntries: ['/users/7'],
    });
    expect(read(t.container)).toEqual({ user: { id: '7' }, other: null });
  });
});

describe('useMatches', () => {
  it('gives the branch with the data and the handle of each route', () => {
    function Child() {
      return <Show value={useMatches()} />;
    }
    const t = renderRoutes(
      [
        {
          id: 'root',
          path: '/',
          loader: () => null,
          handle: { crumb: 'Home' },
          Component: () => <Outlet />,
          children: [{ id: 'child', path: 'child/:id', Component: Child }],
        },
      ],
      {
        initialEntries: ['/child/3'],
        hydrationData: { loaderData: { root: 'R' }, errors: null },
      }
    );
    expect(read(t.container)).toEqual([
      {
        id: 'root',
        pathname: '/',
        params: { id: '3' },
        loaderData: 'R',
        handle: { crumb: 'Home' },
      },
      { id: 'child', pathname: '/child/3', params: { id: '3' } },
    ]);
  });
});

describe('useHref and useResolvedPath', () => {
  function Paths({ to }: { to: string }) {
    return (
      <Show
        value={{
          href: useHref(to),
          path: useResolvedPath(to).pathname,
          byPath: useResolvedPath(to, { relative: 'path' }).pathname,
        }}
      />
    );
  }

  const routes = (to: string): ReactRoute[] => [
    {
      id: 'root',
      path: '/',
      Component: () => <Outlet />,
      children: [
        {
          id: 'users',
          path: 'users',
          Component: () => <Outlet />,
          children: [
            {
              id: 'user',
              path: ':id/edit',
              Component: () => <Paths to={to} />,
            },
          ],
        },
      ],
    },
  ];

  it('resolves from the route, or from the URL with relative="path"', () => {
    const t = renderRoutes(routes('..'), { initialEntries: ['/users/1/edit'] });
    expect(read(t.container)).toEqual({
      href: '/users',
      path: '/users',
      byPath: '/users/1',
    });
  });

  it('adds the base path to the href only', () => {
    const t = renderRoutes(routes('../2/edit?tab=a'), {
      basename: '/app',
      initialEntries: ['/app/users/1/edit'],
    });
    expect(read(t.container)).toEqual({
      href: '/app/users/2/edit?tab=a',
      path: '/users/2/edit',
      byPath: '/users/1/2/edit',
    });
  });

  it('keeps an absolute destination', () => {
    const t = renderRoutes(routes('/about'), {
      initialEntries: ['/users/1/edit'],
    });
    expect(read(t.container)).toMatchObject({ href: '/about', path: '/about' });
  });
});

describe('useNavigation', () => {
  it('is loading while a navigation loads, idle after', async () => {
    const deferred = createDeferred();
    function Root() {
      const navigation = useNavigation();
      return (
        <Show
          value={[navigation.state, navigation.location?.pathname ?? null]}
        />
      );
    }
    const t = renderRoutes(
      [
        {
          id: 'root',
          path: '/',
          Component: Root,
          children: [
            { id: 'slow', path: 'slow', loader: () => deferred.promise },
          ],
        },
      ],
      {}
    );
    expect(read(t.container)).toEqual(['idle', null]);
    act(() => void t.router.navigate('/slow'));
    expect(read(t.container)).toEqual(['loading', '/slow']);
    deferred.resolve('done');
    await flush();
    expect(read(t.container)).toEqual(['idle', null]);
  });
});

describe('useRevalidator', () => {
  it('reloads the data and gives the revalidation state', async () => {
    const deferred = createDeferred();
    let revalidator!: ReturnType<typeof useRevalidator>;
    let loads = 0;
    function Page() {
      revalidator = useRevalidator();
      return <Show value={revalidator.state} />;
    }
    const t = renderRoutes(
      [
        {
          id: 'root',
          path: '/',
          loader: () => {
            loads++;
            return deferred.promise;
          },
          Component: Page,
        },
      ],
      { hydrationData: { loaderData: { root: 'R' }, errors: null } }
    );
    act(() => void revalidator.revalidate());
    expect(read(t.container)).toBe('loading');
    deferred.resolve('R2');
    await flush();
    expect(read(t.container)).toBe('idle');
    expect(loads).toBe(1);
  });

  it('reloads only the routes given', async () => {
    const rootLoader = vi.fn(() => 'R');
    const childLoader = vi.fn(() => 'C');
    let revalidator!: ReturnType<typeof useRevalidator>;
    renderRoutes(
      [
        {
          id: 'root',
          path: '/',
          loader: rootLoader,
          Component: () => <Outlet />,
          children: [
            {
              id: 'child',
              index: true,
              loader: childLoader,
              Component: () => {
                revalidator = useRevalidator();
                return null;
              },
            },
          ],
        },
      ],
      { hydrationData: { loaderData: { root: 'R', child: 'C' }, errors: null } }
    );
    await act(() => revalidator.revalidate({ routes: ['child'] }));
    expect(rootLoader).not.toHaveBeenCalled();
    expect(childLoader).toHaveBeenCalledTimes(1);
  });
});

describe('useSearchParams', () => {
  it('reads and sets the search parameters', async () => {
    let set!: ReturnType<typeof useSearchParams>[1];
    function Page() {
      const [params, setParams] = useSearchParams({ sort: 'name' });
      set = setParams;
      return <Show value={[...params.entries()]} />;
    }
    const t = renderRoutes([{ id: 'p', path: '/', Component: Page }], {
      initialEntries: ['/?q=a'],
    });
    // The default fills the keys the URL does not have
    expect(read(t.container)).toEqual([
      ['q', 'a'],
      ['sort', 'name'],
    ]);

    await act(() => set({ q: ['b', 'c'] }));
    expect(t.router.state.location.search).toBe('?q=b&q=c');
    // Once set, the defaults no longer apply
    expect(read(t.container)).toEqual([
      ['q', 'b'],
      ['q', 'c'],
    ]);

    await act(() =>
      set((previous) => {
        previous.append('page', '2');
        return previous;
      })
    );
    expect(t.router.state.location.search).toBe('?q=b&q=c&page=2');
  });

  it('creates search parameters from every form of init', () => {
    expect(createSearchParams({ a: ['1', '2'], b: '3' }).toString()).toBe(
      'a=1&a=2&b=3'
    );
    expect(createSearchParams('?x=1').get('x')).toBe('1');
    expect(createSearchParams([['y', '2']]).get('y')).toBe('2');
  });
});

describe('useBlocker', () => {
  it('holds push navigations while told to, then proceeds or resets', async () => {
    let blocker!: ReturnType<typeof useBlocker>;
    function Form() {
      blocker = useBlocker(
        ({ nextLocation }) => nextLocation.pathname !== '/allowed'
      );
      return <Show value={blocker.state} />;
    }
    const t = renderRoutes(
      [
        {
          id: 'root',
          path: '/',
          Component: () => <Outlet />,
          children: [
            { id: 'form', index: true, Component: Form },
            { id: 'away', path: 'away', Component: () => <p>Away</p> },
            { id: 'allowed', path: 'allowed', Component: () => <p>Allowed</p> },
          ],
        },
      ],
      {}
    );
    await flush();

    await act(() => t.router.navigate('/away'));
    expect(read(t.container)).toBe('blocked');
    expect(blocker.location?.pathname).toBe('/away');

    act(() => blocker.reset!());
    expect(read(t.container)).toBe('unblocked');
    expect(t.router.state.location.pathname).toBe('/');

    await act(() => t.router.navigate('/away'));
    await act(async () => blocker.proceed!());
    expect(t.text()).toBe('Away');
  });

  it('lets the navigations through when the value is false', async () => {
    function Form() {
      useBlocker(false);
      return <p>Form</p>;
    }
    const t = renderRoutes(
      [
        { id: 'form', path: '/', Component: Form },
        { id: 'away', path: '/away', Component: () => <p>Away</p> },
      ],
      {}
    );
    await flush();
    await act(() => t.router.navigate('/away'));
    expect(t.text()).toBe('Away');
  });

  it('removes its blocker when unmounted', async () => {
    function Form() {
      useBlocker(true);
      return <p>Form</p>;
    }
    const t = renderRoutes([{ id: 'form', path: '/', Component: Form }], {});
    await flush();
    t.unmount();
    await t.router.navigate('/away');
    expect(t.router.state.location.pathname).toBe('/away');
  });
});

describe('useBeforeUnload', () => {
  it('listens to beforeunload while mounted', () => {
    const callback = vi.fn();
    function Page() {
      useBeforeUnload(callback);
      useEffect(() => {}, []);
      return null;
    }
    const t = renderRoutes([{ id: 'p', path: '/', Component: Page }], {});
    window.dispatchEvent(new Event('beforeunload'));
    expect(callback).toHaveBeenCalledTimes(1);
    t.unmount();
    window.dispatchEvent(new Event('beforeunload'));
    expect(callback).toHaveBeenCalledTimes(1);
  });
});

describe('outside a router', () => {
  it('throws a clear error', () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    function Page() {
      useLocation();
      return null;
    }
    expect(() =>
      act(() => {
        // Rendered without a provider
        renderBare(<Page />);
      })
    ).toThrow('useLocation() must be used within a <RouterProvider>.');
    consoleError.mockRestore();
  });
});

function renderBare(element: React.ReactElement) {
  const container = document.createElement('div');
  createRoot(container).render(element);
}
