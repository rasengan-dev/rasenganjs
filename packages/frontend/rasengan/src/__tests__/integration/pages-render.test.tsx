// `pages()` with the React Router render function of `rasengan` (RFC-0018,
// tickets 06 and 07): the router matches and loads, React Router renders, the
// router writes the hydration data.
import { describe, it, expect, vi } from 'vitest';
import { renderToReadableStream } from 'react-dom/server.edge';
import { pages } from '@rasenganjs/router/server';
import { readHydrationData } from '@rasenganjs/router/client';
import { notFound, RouterComponent, redirect } from '@rasenganjs/router';
import type { LayoutComponent, PageComponent } from '../../routing/types.js';
import {
  branchMetadata,
  renderWithReactRouter,
} from '../../server/pages/react-router-render.js';
import type { RenderStreamFunction } from '../../entries/server/entry.server.js';

function makeRouter(pages: PageComponent[]) {
  const Layout: LayoutComponent = ({ children }: any) => (
    <main>{children}</main>
  );
  Layout.path = '/';
  Layout.metadata = { metaTags: [{ name: 'layout', content: 'yes' }] };
  const router = new RouterComponent();
  router.layout = Layout;
  router.pages = pages;
  router.routers = [];
  router.useParentLayout = true;
  return router;
}

function setup(pageList: PageComponent[]) {
  const calls: Parameters<RenderStreamFunction>[1][] = [];
  const render: RenderStreamFunction = async (tree, options) => {
    calls.push(options);
    const stream = await renderToReadableStream(
      <>
        {tree}
        {options.hydrationScripts}
      </>
    );
    await stream.allReady;
    return new Response(stream, {
      status: options.statusCode,
      headers: options.responseHeaders,
    });
  };

  const handler = pages({
    build: { router: makeRouter(pageList) },
    render: (page) => renderWithReactRouter(page, render),
    sanitizeErrors: false,
    onError: () => {},
  });

  return {
    calls,
    get: (path: string) => handler({ request: new Request(`http://x${path}`) }),
  };
}

function greetingPage(): PageComponent {
  const Home: PageComponent = ({ greeting }: any) => <p>{greeting}</p>;
  Home.path = '/';
  Home.metadata = { title: 'Home', description: 'The home page' };
  Home.loader = async () => ({ props: { greeting: 'hello from the loader' } });
  return Home;
}

describe('pages() rendered by React Router', () => {
  it('renders the page with its loader props and status 200', async () => {
    const { get, calls } = setup([greetingPage()]);

    const response = await get('/');

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe(
      'text/html; charset=utf-8'
    );
    expect(await response.text()).toContain('hello from the loader');
    expect(calls[0].metadata.page.title).toBe('Home');
    expect(calls[0].statusCode).toBe(200);
  });

  it("writes the hydration data of the loaders in turbo-stream, not React Router's", async () => {
    const date = new Date('2026-12-21T00:00:00Z');
    const Home = greetingPage();
    Home.loader = async () => ({ props: { greeting: 'hi', date } });
    const { get } = setup([Home]);

    const html = await (await get('/')).text();

    expect(html).not.toContain('__staticRouterHydrationData');
    const window: Record<string, unknown> = {};
    for (const [, code] of html.matchAll(
      /<script[^>]*>([\s\S]*?)<\/script>/g
    )) {
      if (code.includes('__rasenganHydration'))
        new Function('window', code)(window);
    }
    const data = (await readHydrationData(window))!;
    const props = (data.loaderData['/'] as any).props;
    expect(props.greeting).toBe('hi');
    expect(props.date).toBeInstanceOf(Date);
  });

  it('renders the not-found route with status 404', async () => {
    const { get, calls } = setup([greetingPage()]);

    const response = await get('/missing');

    expect(response.status).toBe(404);
    expect(calls[0].metadata.page.title).toBe('Not Found');
  });

  it('answers a loader redirect without rendering', async () => {
    const Old: PageComponent = () => null;
    Old.path = '/old';
    Old.loader = async () => ({ redirect: '/' });
    const { get, calls } = setup([greetingPage(), Old]);

    const response = await get('/old');

    expect(response.status).toBe(302);
    expect(response.headers.get('Location')).toBe('/');
    expect(calls).toHaveLength(0);
  });

  it('answers a thrown redirect() too', async () => {
    const Old: PageComponent = () => null;
    Old.path = '/old';
    Old.loader = async () => {
      throw redirect('/', 301);
    };
    const { get } = setup([greetingPage(), Old]);

    const response = await get('/old');

    expect(response.status).toBe(301);
  });

  it('renders the error boundary with status 404 for a thrown notFound()', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const Post: PageComponent = () => <p>post</p>;
    Post.path = '/posts/:slug';
    Post.loader = async () => {
      throw notFound();
    };
    const { get } = setup([greetingPage(), Post]);

    const response = await get('/posts/missing');

    expect(response.status).toBe(404);
    expect(await response.text()).not.toContain('<p>post</p>');
  });

  it('renders the error boundary with status 500 for a loader that throws', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const Bad: PageComponent = () => <p>bad</p>;
    Bad.path = '/bad';
    Bad.loader = async () => {
      throw new Error('loader exploded');
    };
    const { get } = setup([greetingPage(), Bad]);

    const response = await get('/bad');

    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain('<p>bad</p>');
  });
});

describe('branchMetadata', () => {
  it('takes the leaf as the page and the root as the layout', () => {
    expect(
      branchMetadata(['layout', 'page'], {
        layout: { meta: { links: [] } },
        page: { meta: { title: 'Page' } },
      })
    ).toEqual({ page: { title: 'Page' }, layout: { links: [] } });
  });

  it('gives empty metadata to a route without data', () => {
    expect(branchMetadata(['layout', 'page'], {})).toEqual({
      page: {},
      layout: {},
    });
  });
});
