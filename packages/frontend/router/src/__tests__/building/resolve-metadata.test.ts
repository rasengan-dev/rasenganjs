import { describe, expect, it } from 'vitest';
import { resolveMetadata } from '../../building/resolve-metadata.js';
import type { Metadata } from '../../model/types.js';

/** What `mergeLoaderMetadata()` gives a route that set nothing. */
const SKELETON: Metadata = {
  metaTags: [],
  links: [],
  openGraph: { url: '', image: '' },
  twitter: { card: 'summary_large_image', image: '', title: '' },
};

describe('resolveMetadata()', () => {
  it('keeps the value of the route closest to the page, and what it hides', () => {
    const { metadata, tags } = resolveMetadata([
      {
        routeId: 'layout',
        meta: {
          ...SKELETON,
          openGraph: { url: '', image: '/root.png', type: 'website' },
          metaTags: [{ name: 'theme-color', content: '#000' }],
        },
      },
      {
        routeId: 'squad/layout',
        meta: {
          ...SKELETON,
          openGraph: { url: '', image: '/squad.png' },
          metaTags: [{ name: 'theme-color', content: '#123' }],
        },
      },
      {
        routeId: 'squad/[name]',
        meta: { ...SKELETON, title: 'Kaede', description: 'Plans for three' },
      },
    ]);

    expect(
      tags.map((tag) => [
        tag.key,
        tag.value,
        tag.routeId,
        tag.hidden.map((h) => h.routeId),
      ])
    ).toEqual([
      ['title', 'Kaede', 'squad/[name]', []],
      ['description', 'Plans for three', 'squad/[name]', []],
      ['og:image', '/squad.png', 'squad/layout', ['layout']],
      ['og:type', 'website', 'layout', []],
      ['theme-color', '#123', 'squad/layout', ['layout']],
    ]);
    expect(metadata).toEqual({
      title: 'Kaede',
      description: 'Plans for three',
      openGraph: { image: '/squad.png', type: 'website' },
      metaTags: [{ name: 'theme-color', content: '#123' }],
    });
  });

  it('reads a Twitter card only with something to show', () => {
    expect(resolveMetadata([{ routeId: 'page', meta: SKELETON }]).tags).toEqual(
      []
    );
    const { tags } = resolveMetadata([
      {
        routeId: 'page',
        meta: { twitter: { card: 'summary', image: '/x.png', title: '' } },
      },
    ]);
    expect(tags.map((tag) => tag.key)).toEqual([
      'twitter:card',
      'twitter:image',
    ]);
  });

  it('keeps one link by rel', () => {
    const { metadata, tags } = resolveMetadata([
      { routeId: 'layout', meta: { links: [{ rel: 'icon', href: '/a.ico' }] } },
      {
        routeId: 'page',
        meta: {
          links: [
            { rel: 'icon', href: '/b.ico' },
            { rel: 'canonical', href: 'https://app.test/page' },
          ],
        },
      },
    ]);
    expect(tags.map((tag) => [tag.key, tag.value])).toEqual([
      ['link:icon', '/b.ico'],
      ['link:canonical', 'https://app.test/page'],
    ]);
    expect(metadata.links).toHaveLength(2);
  });

  it('gives nothing for a branch without metadata', () => {
    expect(resolveMetadata([{ routeId: 'page' }])).toEqual({
      metadata: {},
      tags: [],
    });
  });
});
