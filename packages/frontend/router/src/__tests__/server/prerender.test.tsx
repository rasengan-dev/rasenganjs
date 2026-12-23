import { describe, expect, it, vi } from 'vitest';
import { renderToReadableStream } from 'react-dom/server.edge';
import { createHydrationScripts, pages } from '../../server.js';
import { decode } from '../../turbo-stream.js';
import { isStaticBuild, readHydrationData } from '../../client.js';
import {
  compileRouter,
  redirect,
  RouterComponent,
  type LayoutComponent,
  type PageComponent,
} from '../../index.js';

function makeRouter(pageList: PageComponent[]): RouterComponent {
  const Layout: LayoutComponent = () => null;
  Layout.path = '/';
  const router = new RouterComponent();
  router.layout = Layout;
  router.pages = pageList;
  router.routers = [];
  router.useParentLayout = true;
  return router;
}

function page(path: string, loader?: PageComponent['loader']): PageComponent {
  const Page: PageComponent = () => null;
  Page.path = path;
  if (loader) Page.loader = loader;
  return Page;
}

/** Renders the hydration scripts of a page to HTML. */
async function scriptsHtml(
  HydrationScripts: ReturnType<typeof createHydrationScripts>
): Promise<string> {
  const stream = await renderToReadableStream(
    <html>
      <body>
        <HydrationScripts />
      </body>
    </html>
  );
  await stream.allReady;
  return new Response(stream).text();
}

/** Runs the hydration scripts against a fake window. */
function runScripts(html: string): Record<string, unknown> {
  const window: Record<string, unknown> = {};
  for (const [, code] of html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)) {
    if (code.includes('__rasenganHydration')) {
      new Function('window', code)(window);
    }
  }
  return window;
}

describe('pages().prerender()', () => {
  it('runs the loaders once, for the document and the data', async () => {
    const loader = vi.fn(async () => ({ props: { name: 'Ada' } }));
    const router = makeRouter([page('/users/ada', loader)]);
    const pageId = compileRouter(router)[0].children!.find(
      (route) => route.type === 'page'
    )!.id;

    let html = '';
    const handler = pages({
      build: { router },
      render: async ({ HydrationScripts }) => {
        html = await scriptsHtml(HydrationScripts);
        return new Response('document', {
          headers: { 'Content-Type': 'text/html' },
        });
      },
    });

    const { document, data } = await handler.prerender('/users/ada');

    expect(loader).toHaveBeenCalledTimes(1);
    expect(document.status).toBe(200);
    expect(await document.text()).toBe('document');

    const { value } = await decode<Record<string, { data: unknown }>>(
      data.body!
    );
    expect(value[pageId]).toEqual({
      data: expect.objectContaining({ props: { name: 'Ada' } }),
    });

    // The document says it was generated at build time
    const window = runScripts(html);
    expect(isStaticBuild(window)).toBe(true);
    const hydration = await readHydrationData(window);
    expect(hydration?.loaderData[pageId]).toEqual(
      expect.objectContaining({ props: { name: 'Ada' } })
    );
  });

  it('answers a redirect as a 3xx document and a 202-style data body', async () => {
    const router = makeRouter([
      page('/old', async () => {
        throw redirect('/new');
      }),
    ]);
    const handler = pages({
      build: { router },
      render: async () => new Response('never'),
    });

    const { document, data } = await handler.prerender('/old');

    expect(document.status).toBe(302);
    expect(document.headers.get('Location')).toBe('/new');
    expect(data.status).toBe(202);
    const { value } = await decode(data.body!);
    expect(value).toEqual({
      redirect: '/new',
      status: 302,
      replace: false,
      reload: false,
    });
  });

  it('renders the not-found page with status 404', async () => {
    const router = makeRouter([page('/a')]);
    const handler = pages({
      build: { router },
      render: async ({ status }) => new Response('not found', { status }),
    });

    const { document, data } = await handler.prerender('/*');
    expect(document.status).toBe(404);
    expect(data.status).toBe(404);
  });

  it('does not mark the pages it serves at request time', async () => {
    let html = '';
    const handler = pages({
      build: { router: makeRouter([page('/a')]) },
      render: async ({ HydrationScripts }) => {
        html = await scriptsHtml(HydrationScripts);
        return new Response('document');
      },
    });

    await handler({ request: new Request('http://localhost/a') });
    expect(isStaticBuild(runScripts(html))).toBe(false);
  });
});
