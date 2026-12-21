import { describe, it, expect } from 'vitest';
import { createMatchRoutesGuard } from '../../../server/node/match-routes-guard.js';
import { createRequestHandler } from '../../../server/node/index.js';
import { resolveBuildOptions } from '../../../server/build/index.js';

const build = resolveBuildOptions({ buildDirectory: '/does-not-exist' });

function appRouter() {
  const Layout = () => null;
  (Layout as any).path = '/app';
  const About = () => null;
  (About as any).path = '/about';

  return {
    layout: Layout,
    pages: [About],
    routers: [],
    useParentLayout: true,
  } as any;
}

describe('createMatchRoutesGuard (deprecated, RFC-0018 ticket 06)', () => {
  it('only calls next(): pages() answers 404 itself', async () => {
    const guard = createMatchRoutesGuard({ build });
    const response = await guard(
      { request: new Request('http://x/elsewhere') } as any,
      async () => new Response('next', { status: 200 })
    );

    expect(response.status).toBe(200);
    expect(await response.text()).toBe('next');
  });
});

describe('createRequestHandler, a path that matches no page', () => {
  it('answers 404 without running a loader or rendering', async () => {
    let rendered = false;
    const handler = createRequestHandler({
      build,
      modules: {
        entryServer: {
          render: async () => {
            rendered = true;
            return new Response('rendered');
          },
        },
        appRouter: appRouter(),
        config: { ssr: true, prerender: false, redirects: [] } as any,
        manifest: {},
        app: () => null,
        template: () => null,
      },
    });

    const response = await handler({
      request: new Request('http://x/elsewhere'),
    } as any);

    expect(response.status).toBe(404);
    expect(rendered).toBe(false);
  });
});
