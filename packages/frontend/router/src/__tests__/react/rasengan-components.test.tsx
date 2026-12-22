// @vitest-environment jsdom
// Moved from `rasengan` (unit/routing/components.test.tsx and
// unit/routing/metadata-provider.test.tsx) by RFC-0018, ticket 13, and run on
// the router's own bindings instead of React Router's static router.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  createMemoryRouter,
  HydrationFallback,
  Link,
  MetadataProvider,
  NotFoundPageComponent,
  Outlet,
  RasenganPageComponent,
  routeErrorMessage,
  RouterProvider,
  ScrollRestoration,
  useLoaderData,
  type ReactRoute,
} from '../../react.js';
import { notFound, RouteErrorResponse } from '../../index.js';
import type { HydrationData } from '../../hydration/global.js';
import { act, renderRoutes } from './render.js';

afterEach(() => {
  document.body.innerHTML = '';
  document.head.innerHTML = '';
  vi.unstubAllEnvs();
});

// As the server renders a page: the data is there, nothing loads
function renderRoute(
  routes: ReactRoute[],
  url = '/',
  hydrationData: HydrationData = { loaderData: {}, errors: null }
): string {
  const router = createMemoryRouter(routes, {
    initialEntries: [url],
    hydrationData,
  });
  return renderToStaticMarkup(<RouterProvider router={router} />);
}

describe('HydrationFallback', () => {
  it('renders a loading message', () => {
    expect(renderToStaticMarkup(<HydrationFallback />)).toBe(
      '<div>Loading page...</div>'
    );
  });
});

describe('NotFoundPageComponent', () => {
  it('renders a 404 / Page not found message', () => {
    const html = renderToStaticMarkup(<NotFoundPageComponent />);
    expect(html).toContain('404');
    expect(html).toContain('Page not found');
  });
});

describe('Link', () => {
  it('renders an anchor with the href, a hash included', () => {
    const html = renderRoute([
      {
        id: 'root',
        path: '/',
        Component: () => (
          <>
            <Link to="/other">Go</Link>
            <Link to="/page#section">Jump</Link>
          </>
        ),
      },
    ]);
    expect(html).toBe(
      '<a href="/other">Go</a><a href="/page#section">Jump</a>'
    );
  });
});

describe('RasenganPageComponent', () => {
  it('passes loader props and route params through to the page', () => {
    const Page = (props: Record<string, any>) => (
      <div data-name={props.name} data-id={props.params.id} />
    );
    const html = renderRoute(
      [
        {
          id: 'user',
          path: '/users/:id',
          loader: () => null,
          Component: () => (
            <RasenganPageComponent
              page={Page as any}
              data={useLoaderData() as any}
            />
          ),
        },
      ],
      '/users/42',
      { loaderData: { user: { props: { name: 'Kakashi' } } }, errors: null }
    );
    expect(html).toBe('<div data-name="Kakashi" data-id="42"></div>');
  });

  it('defaults props to an empty object when data.props is absent', () => {
    const Page = (props: Record<string, unknown>) => (
      <div data-has-name={String('name' in props)} />
    );
    const html = renderRoute([
      {
        id: 'root',
        path: '/',
        Component: () => (
          <RasenganPageComponent page={Page as any} data={{} as any} />
        ),
      },
    ]);
    expect(html).toContain('data-has-name="false"');
  });
});

describe('ErrorBoundary', () => {
  const failing: ReactRoute[] = [
    {
      id: 'root',
      path: '/',
      loader: () => null,
      Component: () => <p>never rendered</p>,
    },
  ];
  const errors = { loaderData: {}, errors: { root: new Error('boom') } };

  it('shows "Application Error" in production', () => {
    vi.stubEnv('DEV', false);
    const html = renderRoute(failing, '/', errors);
    expect(html).toContain('Application Error');
    expect(html).not.toContain('never rendered');
  });

  it('shows a short message in development', () => {
    const html = renderRoute(failing, '/', errors);
    expect(html).toContain('boom');
    expect(html).not.toContain('Application Error');
  });

  it('shows the same message when the router reports errors', () => {
    const router = createMemoryRouter(failing, { hydrationData: errors });
    const html = renderToStaticMarkup(
      <RouterProvider router={router} onError={() => {}} />
    );
    expect(html).toContain('boom');
  });

  it('shows the not-found page in development for notFound()', () => {
    const html = renderRoute(failing, '/', {
      loaderData: {},
      errors: { root: notFound() },
    });
    expect(html).toContain('Page not found');
    expect(html).not.toContain('Not Found');
  });

  it('writes the message of a route error response', () => {
    expect(routeErrorMessage(new RouteErrorResponse(404, 'Not Found'))).toBe(
      '404 Not Found'
    );
    expect(
      routeErrorMessage(new RouteErrorResponse(400, 'Bad Request', 'No id'))
    ).toBe('400 Bad Request: No id');
    expect(
      routeErrorMessage(new RouteErrorResponse(422, 'Invalid', { field: 'a' }))
    ).toBe('422 Invalid: {"field":"a"}');
  });
});

describe('ScrollRestoration', () => {
  it('renders nothing on the server', () => {
    const html = renderRoute([
      { id: 'root', path: '/', Component: () => <ScrollRestoration /> },
    ]);
    expect(html).toBe('');
  });
});

describe('MetadataProvider', () => {
  const routes: ReactRoute[] = [
    {
      id: 'root',
      path: '/',
      loader: () => ({ meta: {} }),
      Component: () => (
        <MetadataProvider>
          <Outlet />
        </MetadataProvider>
      ),
      children: [
        {
          id: 'home',
          index: true,
          loader: () => null,
          Component: () => <p>page content</p>,
        },
        {
          id: 'about',
          path: 'about',
          loader: () => ({
            meta: {
              title: 'About',
              description: 'About us',
              metaTags: [{ name: 'keywords', content: 'about' }],
            },
          }),
          Component: () => <p>about</p>,
        },
      ],
    },
  ];

  it('renders its children as they are on the server', () => {
    const html = renderRoute(routes, '/', {
      loaderData: { root: { meta: {} }, home: { meta: { title: 'Home' } } },
      errors: null,
    });
    expect(html).toBe('<p>page content</p>');
  });

  it('writes the metadata of the branch after a navigation', async () => {
    const t = renderRoutes(routes, {
      hydrationData: {
        loaderData: { root: { meta: {} }, home: null },
        errors: null,
      },
    });
    await act(() => t.router.navigate('/about'));
    expect(document.title).toBe('About');
    expect(
      document.head
        .querySelector('meta[name="description"][data-rg="true"]')
        ?.getAttribute('content')
    ).toBe('About us');
    expect(
      document.head
        .querySelector('meta[property="keywords"]')
        ?.getAttribute('content')
    ).toBe('about');
  });

  it('writes one tag by name, the closest to the page, and replaces the links', async () => {
    const meta = (image: string, icon: string) => ({
      meta: {
        openGraph: { url: '', image },
        links: [{ rel: 'icon', href: icon }],
      },
    });
    const t = renderRoutes(
      [
        {
          id: 'root',
          path: '/',
          loader: () => meta('/root.png', '/root.ico'),
          Component: () => (
            <MetadataProvider>
              <Outlet />
            </MetadataProvider>
          ),
          children: [
            {
              id: 'home',
              index: true,
              loader: () => null,
              Component: () => null,
            },
            {
              id: 'squad',
              path: 'squad',
              loader: () => meta('/squad.png', '/squad.ico'),
              Component: () => <Outlet />,
              children: [
                {
                  id: 'member',
                  path: ':name',
                  // Sets nothing: the image of its layout stays
                  loader: () => ({ meta: { title: 'Kaede' } }),
                  Component: () => null,
                },
              ],
            },
          ],
        },
      ],
      {
        hydrationData: {
          loaderData: { root: meta('/root.png', '/root.ico'), home: null },
          errors: null,
        },
      }
    );
    const all = (selector: string, attribute: string) =>
      [...document.head.querySelectorAll(selector)].map((tag) =>
        tag.getAttribute(attribute)
      );

    await act(() => t.router.navigate('/squad/Kaede'));
    await act(() => t.router.navigate('/'));
    await act(() => t.router.navigate('/squad/Kaede'));

    expect(all('meta[property="og:image"]', 'content')).toEqual(['/squad.png']);
    // One link, not one more by navigation
    expect(all('link[rel="icon"]', 'href')).toEqual(['/squad.ico']);
    expect(document.title).toBe('Kaede');
    t.unmount();
  });

  it('does not throw when the route has no loader data at all', () => {
    const html = renderRoute([
      {
        id: 'root',
        path: '/',
        Component: () => (
          <MetadataProvider>
            <span>no loader</span>
          </MetadataProvider>
        ),
      },
    ]);
    expect(html).toBe('<span>no loader</span>');
  });
});
