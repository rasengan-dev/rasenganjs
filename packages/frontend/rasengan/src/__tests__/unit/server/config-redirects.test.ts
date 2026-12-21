import { describe, it, expect, vi } from 'vitest';
import { createConfigRedirects } from '../../../server/pages/config-redirects.js';

const next = async () => new Response('page', { status: 200 });

function ctx(url: string) {
  return { request: new Request(url) } as any;
}

describe('createConfigRedirects', () => {
  it('answers 301 for a permanent redirect', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const middleware = createConfigRedirects([
      { source: '/old', destination: '/new', permanent: true },
    ]);

    const response = await middleware(ctx('http://x/old'), next);

    expect(response.status).toBe(301);
    expect(response.headers.get('Location')).toBe('/new');
  });

  it('answers 302 for a redirect that is not permanent', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const middleware = createConfigRedirects([
      { source: '/temp', destination: '/new' },
    ]);

    const response = await middleware(ctx('http://x/temp'), next);

    expect(response.status).toBe(302);
  });

  it('matches the path and the search exactly', async () => {
    const middleware = createConfigRedirects([
      { source: '/old', destination: '/new' },
    ]);

    const response = await middleware(ctx('http://x/old?ref=x'), next);

    expect(await response.text()).toBe('page');
  });

  it('reads the redirects on each request when given a function', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const redirects = vi.fn(async () => [
      { source: '/old', destination: '/new' },
    ]);
    const middleware = createConfigRedirects(redirects);

    await middleware(ctx('http://x/old'), next);
    await middleware(ctx('http://x/old'), next);

    expect(redirects).toHaveBeenCalledTimes(2);
  });

  it('calls next() when nothing matches', async () => {
    const middleware = createConfigRedirects([]);

    const response = await middleware(ctx('http://x/old'), next);

    expect(response.status).toBe(200);
  });
});
