// @vitest-environment jsdom
// The SEO tab's model (RFC-0019, ticket 14).
import { describe, expect, it } from 'vitest';
import {
  describeSeo,
  readHead,
  searchAddress,
  type HeadTag,
  type SeoRoute,
} from '../ui/seo-state.js';

/** A layout that sets an image, and a page that replaces it. */
function branch(): SeoRoute[] {
  return [
    { routeId: 'layout', meta: {}, staticMeta: {} },
    {
      routeId: 'company/layout',
      meta: { openGraph: { url: '', image: '/layout.png' } },
      staticMeta: { openGraph: { url: '', image: '/layout.png' } },
    },
    {
      routeId: 'company/index',
      meta: {
        title: 'Company',
        description: 'From the loader',
        openGraph: { url: '', image: '/page.png' },
      },
      staticMeta: { title: 'Company', description: 'Company page' },
    },
  ];
}

const head = (tags: [string, string, boolean?][]): HeadTag[] =>
  tags.map(([key, value, managed = true]) => ({ key, value, managed }));

describe('describeSeo()', () => {
  it('names the route of each tag, where it comes from, and what it hides', () => {
    const report = describeSeo(
      branch(),
      head([
        ['title', 'Company', false],
        ['description', 'From the loader'],
        ['og:image', '/page.png'],
      ])
    );
    expect(
      report.rows.map((row) => [
        row.key,
        row.tag?.routeId,
        row.origin,
        row.tag?.hidden.map((hidden) => hidden.routeId),
        row.head.kind,
      ])
    ).toEqual([
      ['title', 'company/index', 'metadata', [], 'same'],
      ['description', 'company/index', 'loader', [], 'same'],
      ['og:image', 'company/index', 'loader', ['company/layout'], 'same'],
      // Written by `generateMetadata()` for any Open Graph tag
      ['og:type', '', 'default', [], 'absent'],
      // Not set: a note, not a warning, the image of Open Graph serves
      ['twitter:image', undefined, undefined, undefined, 'absent'],
    ]);
    expect(report.warnings).toBe(0);
    expect(report.preview).toEqual({
      title: 'Company',
      description: 'From the loader',
      image: '/page.png',
    });
  });

  it('counts a missing title, description and image', () => {
    const report = describeSeo([{ routeId: 'page', meta: {} }], []);
    expect(report.rows.map((row) => [row.key, row.missing?.warning])).toEqual([
      ['title', true],
      ['description', true],
      ['og:image', true],
      ['twitter:image', false],
    ]);
    expect(report.warnings).toBe(3);
  });

  it('says what the head holds differently, twice, or besides', () => {
    const report = describeSeo(
      branch(),
      head([
        ['title', 'Old title', false],
        ['og:image', '/page.png'],
        ['og:image', '/layout.png'],
        ['link:icon', '/rasengan.svg', false],
        ['og:url', 'https://old.test', true],
        ['og:type', 'website', true],
        ['viewport', 'width=device-width', false],
      ])
    );
    const state = (key: string) =>
      report.rows.find((row) => row.key === key)!.head;
    expect(state('title')).toEqual({ kind: 'differs', values: ['Old title'] });
    expect(state('description')).toEqual({ kind: 'absent' });
    expect(state('og:image')).toEqual({
      kind: 'twice',
      values: ['/page.png', '/layout.png'],
    });
    // The template's icon, and a tag a previous page left; not the viewport
    expect(report.extra.map((tag) => [tag.key, tag.managed])).toEqual([
      ['link:icon', false],
      ['og:url', true],
    ]);
  });

  it('leaves the origin unknown while the module is not read', () => {
    const [, , page] = branch();
    const report = describeSeo([{ ...page!, staticMeta: undefined }], []);
    expect(report.rows[0]!.origin).toBeUndefined();
  });
});

describe('readHead()', () => {
  it('reads meta tags by property or name, links by rel, and the title', () => {
    const element = document.createElement('head');
    element.innerHTML = `
      <meta name="description" content="Hi" data-rg="true">
      <meta property="og:image" content="/a.png" data-rg="true">
      <link rel="icon" href="/x.svg">
      <link rel="stylesheet">`;
    expect(readHead(element, 'Home')).toEqual([
      { key: 'title', value: 'Home', managed: false },
      { key: 'description', value: 'Hi', managed: true },
      { key: 'og:image', value: '/a.png', managed: true },
      { key: 'link:icon', value: '/x.svg', managed: false },
    ]);
  });
});

it('searchAddress()', () => {
  expect(searchAddress(new URL('http://localhost:5731/company/team%20a'))).toBe(
    'localhost:5731 › company › team a'
  );
});
