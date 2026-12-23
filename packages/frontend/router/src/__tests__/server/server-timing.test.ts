// The durations of the loaders in `Server-Timing` (RFC-0019, ticket 08)
import { describe, expect, it, vi } from 'vitest';
import { pages } from '../../server.js';
import { loaderTiming } from '../../server/pages.js';
import {
  redirect,
  RouterComponent,
  type LayoutComponent,
  type PageComponent,
} from '../../index.js';

function layout(extra: Partial<LayoutComponent> = {}): LayoutComponent {
  const Layout: LayoutComponent = () => null;
  Layout.path = '/';
  Object.assign(Layout, extra);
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

/** Serves the router; the render keeps the headers it receives. */
function serve(router: RouterComponent, timing = true) {
  const handler = pages({
    build: { router },
    render: async (page) => new Response('rendered', { headers: page.headers }),
    onError: () => {},
    timing,
  });
  return (path: string) => handler({ request: new Request(`http://x${path}`) });
}

/** The entries of `Server-Timing`, as `[desc, dur]`. */
function entries(response: Response): [string, number][] {
  const header = response.headers.get('Server-Timing');
  if (!header) return [];
  return header
    .split(/,\s*/)
    .map((entry) => {
      const desc = /desc="([^"]*)"/.exec(entry)?.[1];
      const dur = /dur=([\d.]+)/.exec(entry)?.[1];
      return desc === undefined
        ? null
        : ([desc, Number(dur)] as [string, number]);
    })
    .filter((entry): entry is [string, number] => entry !== null);
}

const loader = (ms = 0) =>
  vi.fn(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
    return { props: {} };
  });

describe('loaderTiming()', () => {
  it('encodes the identifier of a file route, brackets and quotes included', () => {
    expect(loaderTiming('squad/[name]', 12.345)).toBe(
      'loader;desc="squad%2F%5Bname%5D";dur=12.3'
    );
    expect(loaderTiming('a"b', 0)).toBe('loader;desc="a%22b";dur=0.0');
  });
});

describe('pages(): Server-Timing', () => {
  it('gives one entry per loader, on the document and on its data', async () => {
    const get = serve(
      makeRouter(
        [page('/about', { loader: loader(20) })],
        layout({ loader: loader() })
      )
    );

    for (const path of ['/about', '/about.data']) {
      const timings = entries(await get(path));
      expect(timings.map(([desc]) => desc)).toEqual(['layout', '%2Fabout']);
      // The page waits 20 ms: its duration says so
      expect(timings[1]![1]).toBeGreaterThanOrEqual(15);
    }
  });

  it('percent-encodes brackets and characters outside Latin', async () => {
    const get = serve(
      makeRouter([
        page('/squad/:name', { loader: loader() }),
        page('/équipe/日本', { loader: loader() }),
      ])
    );

    const brackets = entries(await get('/squad/Kaede.data'));
    expect(brackets.map(([desc]) => decodeURIComponent(desc))).toContain(
      '/squad/:name'
    );

    const header = (
      await get(
        `/${encodeURIComponent('équipe')}/${encodeURIComponent('日本')}`
      )
    ).headers.get('Server-Timing')!;
    // A header holds Latin only: the identifier is encoded, and decodes back
    expect(/^[\x20-\x7e]*$/.test(header)).toBe(true);
    expect(
      entries(new Response(null, { headers: { 'Server-Timing': header } })).map(
        ([desc]) => decodeURIComponent(desc)
      )
    ).toContain('/équipe/日本');
  });

  it('measures a loader that throws, and a redirect (202 for data)', async () => {
    const get = serve(
      makeRouter([
        page('/broken', {
          loader: async () => {
            throw new Error('down');
          },
        }),
        page('/old', {
          loader: async () => {
            throw redirect('/new');
          },
        }),
      ])
    );

    expect(entries(await get('/broken.data')).map(([d]) => d)).toEqual([
      '%2Fbroken',
    ]);

    const data = await get('/old.data');
    expect(data.status).toBe(202);
    expect(entries(data).map(([d]) => d)).toEqual(['%2Fold']);

    const document = await get('/old');
    expect(document.status).toBe(302);
    expect(entries(document).map(([d]) => d)).toEqual(['%2Fold']);
  });

  it('leaves out routes without a loader, the routes that did not run and the not-found route', async () => {
    const get = serve(
      makeRouter([page('/plain'), page('/with', { loader: loader() })])
    );

    expect(entries(await get('/plain'))).toEqual([]);
    expect(entries(await get('/nowhere'))).toEqual([]);
    expect(
      entries(await get('/with.data?_routes=%2Fwith')).map(([d]) => d)
    ).toEqual(['%2Fwith']);
  });

  it('adds to the Server-Timing a route sets, without replacing it', async () => {
    const get = serve(
      makeRouter([
        page('/cached', {
          loader: loader(),
          headers: () => ({ 'Server-Timing': 'cache;desc="hit"' }),
        }),
      ])
    );

    const header = (await get('/cached.data')).headers.get('Server-Timing');
    expect(header).toMatch(/^cache;desc="hit", loader;desc="%2Fcached";dur=/);
  });

  it('writes nothing when the option is off', async () => {
    const get = serve(
      makeRouter([page('/about', { loader: loader() })]),
      false
    );

    expect((await get('/about')).headers.has('Server-Timing')).toBe(false);
    expect((await get('/about.data')).headers.has('Server-Timing')).toBe(false);
  });
});
