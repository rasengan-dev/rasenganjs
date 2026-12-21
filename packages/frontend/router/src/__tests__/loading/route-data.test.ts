import { describe, expect, it, vi } from 'vitest';
import { loadRouteData, mergeLoaderMetadata } from '../../index.js';

const args = { params: { id: '1' }, request: new Request('http://x/') };

describe('loadRouteData()', () => {
  it('gives empty props and the static metadata without a loader', async () => {
    const data = await loadRouteData(
      { metadata: { title: 'T', description: 'D' }, source: 'a.page.tsx' },
      args
    );
    expect(data).toEqual({
      props: {},
      meta: { title: 'T', description: 'D' },
      source: 'a.page.tsx',
    });
  });

  it('calls the loader with the params and the request', async () => {
    const loader = vi.fn(async () => ({ props: { ok: true } }));
    const data = await loadRouteData({ loader, metadata: {} }, args);

    expect(loader).toHaveBeenCalledWith(args);
    expect(data).toMatchObject({ props: { ok: true } });
  });

  it('gives a 302 redirect for a redirect key', async () => {
    const data = await loadRouteData(
      { loader: async () => ({ redirect: '/login' }) },
      args
    );
    expect(data).toBeInstanceOf(Response);
    expect((data as Response).status).toBe(302);
    expect((data as Response).headers.get('Location')).toBe('/login');
  });

  it('throws again what the loader throws', async () => {
    await expect(
      loadRouteData(
        {
          loader: async () => {
            throw new Error('no');
          },
        },
        args
      )
    ).rejects.toThrow('no');
  });
});

describe('mergeLoaderMetadata()', () => {
  it('gives priority to the metadata of the loader', () => {
    const merged = mergeLoaderMetadata(
      { title: 'Loader', metaTags: [{ name: 'a', content: 'loader' }] },
      {
        title: 'Static',
        description: 'Static',
        metaTags: [
          { name: 'a', content: 'static' },
          { name: 'b', content: 'static' },
        ],
      }
    );

    expect(merged).toMatchObject({ title: 'Loader', description: 'Static' });
    expect(merged.metaTags).toEqual([
      { name: 'a', content: 'loader' },
      { name: 'b', content: 'static' },
    ]);
  });

  it('gives a layout no title nor description', () => {
    const merged = mergeLoaderMetadata({ title: 'x' } as any, {}, true);
    expect('title' in merged).toBe(false);
  });
});
