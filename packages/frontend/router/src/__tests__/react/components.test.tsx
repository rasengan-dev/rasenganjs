// @vitest-environment jsdom
/*
 * Adapted from React Router 8.5.5 (packages/react-router/__tests__/:
 * dom/link-click-test.tsx, dom/link-href-test.tsx, dom/nav-link-active-test.tsx,
 * navigate-test.tsx, await-test.tsx, dom/scroll-restoration-test.tsx),
 * https://github.com/remix-run/react-router
 *
 * Copyright (c) React Training LLC 2015-2019
 * Copyright (c) Remix Software Inc. 2020-2021
 * Copyright (c) Shopify Inc. 2022-2023
 *
 * Published under the MIT license. The full notice is in THIRD_PARTY_NOTICES.md,
 * at the root of this package.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Suspense, useRef } from 'react';
import { markServerLoader } from '../../client.js';
import {
  Await,
  Link,
  Navigate,
  NavLink,
  Outlet,
  ScrollRestoration,
  useAsyncError,
  useLoaderData,
  useLocation,
  useRouteError,
  type ReactRoute,
} from '../../react.js';
import {
  act,
  click,
  createDeferred,
  flush,
  renderRoutes,
  renderRoutesAsync,
} from './render.js';

afterEach(() => {
  document.body.innerHTML = '';
  document.head.innerHTML = '';
  vi.useRealTimers();
});

function Where() {
  const { pathname, search, hash } = useLocation();
  return <output>{pathname + search + hash}</output>;
}

function where(container: HTMLElement): string {
  return container.querySelector('output')!.textContent!;
}

function withLinks(
  links: React.ReactNode,
  extra: ReactRoute[] = []
): ReactRoute[] {
  return [
    {
      id: 'root',
      path: '/',
      Component: () => (
        <>
          {links}
          <Where />
          <Outlet />
        </>
      ),
      children: [
        { id: 'home', index: true },
        { id: 'about', path: 'about' },
        { id: 'users', path: 'users/*' },
        ...extra,
      ],
    },
  ];
}

describe('Link', () => {
  it('renders the href and navigates on click', async () => {
    const t = renderRoutes(withLinks(<Link to="about?x=1#y">About</Link>), {});
    const a = t.container.querySelector('a')!;
    expect(a.getAttribute('href')).toBe('/about?x=1#y');
    const event = click(a);
    expect(event.defaultPrevented).toBe(true);
    await flush();
    expect(where(t.container)).toBe('/about?x=1#y');
  });

  it('adds the base path to the href', () => {
    const t = renderRoutes(withLinks(<Link to="/about">About</Link>), {
      basename: '/app',
      initialEntries: ['/app'],
    });
    expect(t.container.querySelector('a')!.getAttribute('href')).toBe(
      '/app/about'
    );
  });

  it.each([
    ['a modifier key', { metaKey: true }],
    ['the control key', { ctrlKey: true }],
    ['another button', { button: 1 }],
  ])('leaves a click with %s to the browser', (_, init) => {
    const t = renderRoutes(withLinks(<Link to="/about">About</Link>), {});
    const event = click(t.container.querySelector('a')!, init);
    expect(event.defaultPrevented).toBe(false);
    expect(where(t.container)).toBe('/');
  });

  it('leaves a link with another target to the browser', () => {
    const t = renderRoutes(
      withLinks(
        <Link to="/about" target="_blank">
          About
        </Link>
      ),
      {}
    );
    const event = click(t.container.querySelector('a')!);
    expect(event.defaultPrevented).toBe(false);
  });

  it('leaves reloadDocument and external links to the browser', () => {
    const t = renderRoutes(
      withLinks(
        <>
          <Link to="/about" reloadDocument>
            Reload
          </Link>
          <Link to="https://example.com/x">External</Link>
        </>
      ),
      {}
    );
    const [reload, external] = t.container.querySelectorAll('a');
    expect(external!.getAttribute('href')).toBe('https://example.com/x');
    // jsdom does not navigate: what matters is that the click is not prevented
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    expect(click(reload!).defaultPrevented).toBe(false);
    expect(click(external!).defaultPrevented).toBe(false);
    consoleError.mockRestore();
  });

  it('follows an absolute URL of the application in the application', async () => {
    const t = renderRoutes(
      withLinks(<Link to={`${window.location.origin}/about`}>About</Link>),
      {}
    );
    expect(t.container.querySelector('a')!.getAttribute('href')).toBe('/about');
    click(t.container.querySelector('a')!);
    await flush();
    expect(where(t.container)).toBe('/about');
  });

  it('replaces when the destination is the current URL', async () => {
    const t = renderRoutes(withLinks(<Link to="/about">About</Link>), {
      initialEntries: ['/', '/about'],
    });
    click(t.container.querySelector('a')!);
    await flush();
    expect(t.router.state.historyAction).toBe('REPLACE');
  });

  it('passes state, replace and preventScrollReset', async () => {
    const t = renderRoutes(
      withLinks(
        <Link to="/about" state={{ from: 'home' }} replace preventScrollReset>
          About
        </Link>
      ),
      {}
    );
    click(t.container.querySelector('a')!);
    await flush();
    expect(t.router.state).toMatchObject({
      historyAction: 'REPLACE',
      preventScrollReset: true,
      location: { pathname: '/about', state: { from: 'home' } },
    });
  });

  it('lets onClick prevent the navigation', async () => {
    const t = renderRoutes(
      withLinks(
        <Link to="/about" onClick={(event) => event.preventDefault()}>
          About
        </Link>
      ),
      {}
    );
    click(t.container.querySelector('a')!);
    await flush();
    expect(where(t.container)).toBe('/');
  });

  it('navigates to a hash in the application', async () => {
    const t = renderRoutes(withLinks(<Link to="/about#team">Team</Link>), {});
    click(t.container.querySelector('a')!);
    await flush();
    expect(where(t.container)).toBe('/about#team');
  });

  describe('prefetch', () => {
    const serverLoader = markServerLoader(() => null);
    const routes = (prefetch: 'intent' | 'render' | 'none'): ReactRoute[] =>
      withLinks(
        <Link to="/users" prefetch={prefetch}>
          Users
        </Link>,
        []
      ).map((root) => ({
        ...root,
        children: [
          { id: 'home', index: true },
          {
            id: 'users',
            path: 'users',
            lazy: async () => ({ loader: serverLoader }),
          },
        ],
      }));

    it('loads the module and links the data request on render', async () => {
      const t = renderRoutes(routes('render'), {});
      await flush();
      const link = document.querySelector('link[rel="prefetch"]');
      expect(link?.getAttribute('href')).toBe(
        'http://localhost/users.data?_routes=users'
      );
      expect(link?.getAttribute('as')).toBe('fetch');
      expect(t.router.routes[0]!.children![1]!.lazy).toBeUndefined();
    });

    it('waits for the intent: hover or focus', async () => {
      vi.useFakeTimers();
      const t = renderRoutes(routes('intent'), {});
      const a = t.container.querySelector('a')!;
      expect(document.querySelector('link[rel="prefetch"]')).toBeNull();

      act(() => {
        a.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      });
      act(() => vi.advanceTimersByTime(100));
      vi.useRealTimers();
      await flush();
      expect(
        document.querySelector('link[rel="prefetch"]')?.getAttribute('href')
      ).toBe('http://localhost/users.data?_routes=users');
    });

    it('prefetches nothing by default', async () => {
      renderRoutes(routes('none'), {});
      await flush();
      expect(document.querySelector('link[rel="prefetch"]')).toBeNull();
    });
  });
});

describe('NavLink', () => {
  function nav(container: HTMLElement) {
    return [...container.querySelectorAll('a')].map((a) => ({
      class: a.getAttribute('class'),
      current: a.getAttribute('aria-current'),
    }));
  }

  it('is active on its path and below it, unless end', () => {
    const t = renderRoutes(
      withLinks(
        <>
          <NavLink to="/users">Users</NavLink>
          <NavLink to="/users" end>
            Exact
          </NavLink>
          <NavLink to="/about" className="link">
            About
          </NavLink>
        </>
      ),
      { initialEntries: ['/users/1'] }
    );
    expect(nav(t.container)).toEqual([
      { class: 'active', current: 'page' },
      { class: null, current: null },
      { class: 'link', current: null },
    ]);
  });

  it('is pending while the navigation to it loads', async () => {
    const deferred = createDeferred();
    const t = renderRoutes(
      withLinks(
        <NavLink
          to="/slow"
          className={({ isActive, isPending }) =>
            isPending ? 'is-pending' : isActive ? 'is-active' : 'idle'
          }
        >
          {({ isPending }) => (isPending ? 'Loading' : 'Slow')}
        </NavLink>,
        [{ id: 'slow', path: 'slow', loader: () => deferred.promise }]
      ),
      {}
    );
    const a = () => t.container.querySelector('a')!;
    expect([a().className, a().textContent]).toEqual(['idle', 'Slow']);
    click(a());
    expect([a().className, a().textContent]).toEqual(['is-pending', 'Loading']);
    deferred.resolve(null);
    await flush();
    expect([a().className, a().textContent]).toEqual(['is-active', 'Slow']);
  });

  it('compares without case unless asked', () => {
    const t = renderRoutes(
      withLinks(
        <>
          <NavLink to="/ABOUT">Loose</NavLink>
          <NavLink to="/ABOUT" caseSensitive>
            Strict
          </NavLink>
        </>
      ),
      { initialEntries: ['/about'] }
    );
    expect(nav(t.container).map((n) => n.class)).toEqual(['active', null]);
  });

  it('gives its state to a style function', () => {
    const t = renderRoutes(
      withLinks(
        <NavLink
          to="/"
          style={({ isActive }) => ({
            fontWeight: isActive ? 'bold' : 'normal',
          })}
        >
          Home
        </NavLink>
      ),
      {}
    );
    expect(t.container.querySelector('a')!.style.fontWeight).toBe('bold');
  });
});

describe('Navigate', () => {
  it('navigates once rendered', async () => {
    const t = renderRoutes(
      withLinks(null, [
        {
          id: 'old',
          path: 'old',
          Component: () => <Navigate to="../about" replace />,
        },
      ]),
      { initialEntries: ['/', '/old'] }
    );
    await flush();
    expect(where(t.container)).toBe('/about');
    expect(t.router.state.historyAction).toBe('REPLACE');
  });
});

describe('Await', () => {
  // React throttles the reveal of a Suspense boundary that showed its fallback
  const revealDelay = () => new Promise((resolve) => setTimeout(resolve, 350));

  function AwaitPage() {
    const { value } = useLoaderData<{ value: Promise<string> }>();
    return (
      <Suspense fallback={<p>Waiting</p>}>
        <Await resolve={value} errorElement={<AwaitError />}>
          {(resolved) => <p>Value:{String(resolved)}</p>}
        </Await>
      </Suspense>
    );
  }

  function AwaitError() {
    return <p>Await error:{(useAsyncError() as Error).message}</p>;
  }

  it('renders the value once the promise resolves', async () => {
    const deferred = createDeferred<string>();
    const t = await renderRoutesAsync(
      [{ id: 'root', path: '/', loader: () => null, Component: AwaitPage }],
      {
        hydrationData: {
          loaderData: { root: { value: deferred.promise } },
          errors: null,
        },
      }
    );
    expect(t.text()).toBe('Waiting');
    await act(async () => {
      deferred.resolve('ready');
      await revealDelay();
    });
    expect(t.text()).toBe('Value:ready');
  });

  it('renders the errorElement when the promise is rejected', async () => {
    const deferred = createDeferred<string>();
    const t = await renderRoutesAsync(
      [{ id: 'root', path: '/', loader: () => null, Component: AwaitPage }],
      {
        hydrationData: {
          loaderData: { root: { value: deferred.promise } },
          errors: null,
        },
      }
    );
    await act(async () => {
      deferred.reject(new Error('lost'));
      await revealDelay();
    });
    expect(t.text()).toBe('Await error:lost');
  });

  it('gives the error to the route boundary without an errorElement', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    const deferred = createDeferred<string>();
    const t = await renderRoutesAsync(
      [
        {
          id: 'root',
          path: '/',
          loader: () => null,
          ErrorBoundary: () => (
            <p>Route error:{(useRouteError() as Error).message}</p>
          ),
          Component: () => (
            <Suspense fallback={<p>Waiting</p>}>
              <Await resolve={deferred.promise}>{() => <p>Never</p>}</Await>
            </Suspense>
          ),
        },
      ],
      { hydrationData: { loaderData: { root: null }, errors: null } }
    );
    await act(async () => {
      deferred.reject(new Error('unhandled'));
      await revealDelay();
    });
    expect(t.text()).toBe('Route error:unhandled');
    consoleError.mockRestore();
  });

  it('renders a value that is not a promise at once', async () => {
    const t = await renderRoutesAsync(
      [
        {
          id: 'root',
          path: '/',
          Component: () => <Await resolve={42}>{(v) => <p>{v}</p>}</Await>,
        },
      ],
      {}
    );
    expect(t.text()).toBe('42');
  });
});

describe('ScrollRestoration', () => {
  let scrollTo: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    scrollTo = vi.fn((_x: number, y: number) => {
      Object.defineProperty(window, 'scrollY', {
        value: y,
        configurable: true,
      });
    });
    window.scrollTo = scrollTo as unknown as typeof window.scrollTo;
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
    sessionStorage.clear();
  });

  function scrollRoutes(props: Parameters<typeof ScrollRestoration>[0] = {}) {
    return [
      {
        id: 'root',
        path: '/',
        Component: () => (
          <>
            <ScrollRestoration {...props} />
            <Outlet />
          </>
        ),
        children: [
          { id: 'home', index: true, Component: () => <h1 id="top">Home</h1> },
          {
            id: 'page',
            path: 'page',
            Component: () => <h2 id="section">Section</h2>,
          },
        ],
      },
    ] satisfies ReactRoute[];
  }

  it('scrolls to the top on a new location and restores on back', async () => {
    const t = renderRoutes(scrollRoutes(), {});
    act(() => window.scrollTo(0, 250));
    scrollTo.mockClear();

    await act(() => t.router.navigate('/page'));
    expect(scrollTo).toHaveBeenLastCalledWith(0, 0);

    await act(() => t.router.navigate(-1));
    expect(scrollTo).toHaveBeenLastCalledWith(0, 250);
  });

  it('scrolls to the element the hash names', async () => {
    const t = renderRoutes(scrollRoutes(), {});
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    await act(() => t.router.navigate('/page#section'));
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it('keeps the scroll with preventScrollReset', async () => {
    const t = renderRoutes(scrollRoutes(), {});
    scrollTo.mockClear();
    await act(() => t.router.navigate('/page', { preventScrollReset: true }));
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('always scrolls to the top with alwaysToTop', async () => {
    const t = renderRoutes(scrollRoutes({ alwaysToTop: true }), {});
    act(() => window.scrollTo(0, 400));
    await act(() => t.router.navigate('/page'));
    await act(() => t.router.navigate(-1));
    expect(scrollTo).toHaveBeenLastCalledWith(0, 0);
  });

  it('scrolls a container given as target', async () => {
    const containerScroll = vi.fn();
    function Root() {
      const ref = useRef<HTMLDivElement>(null);
      return (
        <div ref={ref} data-testid="container">
          <ScrollRestoration target={ref} />
          <Outlet />
        </div>
      );
    }
    const t = renderRoutes(
      [
        {
          id: 'root',
          path: '/',
          Component: Root,
          children: [
            { id: 'home', index: true },
            { id: 'page', path: 'page' },
          ],
        },
      ],
      {}
    );
    t.container.querySelector<HTMLElement>(
      '[data-testid="container"]'
    )!.scrollTo = containerScroll;
    scrollTo.mockClear();
    await act(() => t.router.navigate('/page'));
    expect(containerScroll).toHaveBeenLastCalledWith(0, 0);
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('keeps the positions in the session storage when the page is hidden', async () => {
    const t = renderRoutes(scrollRoutes(), {});
    const key = t.router.state.location.key;
    act(() => window.scrollTo(0, 90));
    await act(() => t.router.navigate('/page'));
    window.dispatchEvent(new Event('pagehide'));
    expect(
      JSON.parse(sessionStorage.getItem('rasengan-scroll-positions')!)
    ).toMatchObject({ [key]: 90 });
  });
});
