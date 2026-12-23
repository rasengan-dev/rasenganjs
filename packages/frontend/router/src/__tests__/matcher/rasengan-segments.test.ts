import { describe, expect, it } from 'vitest';
import { normalizeSegment } from '../../building/flat-routes.js';
import {
  createMatcher,
  computeScore,
  generatePath,
  type RouteTreeNode,
} from '../../matcher/index.js';

// Builds a path from file names, the way file-based routing does.
const path = (...segments: string[]) =>
  segments.map(normalizeSegment).join('/');

function pickIds(routes: RouteTreeNode[], pathname: string, basename?: string) {
  const matches = createMatcher(routes).match(pathname, basename);
  return matches && matches.map((match) => match.route.id);
}

describe("Rasengan's segments", () => {
  it('reads the segments that normalizeSegment() produces', () => {
    expect(path('[_locale]', 'docs', '_edit', '[id]')).toBe(
      ':locale?/docs/edit?/:id'
    );
  });

  // `[_locale]/layout.tsx` with pages under it, as in apps/playground/file-based-routing
  const routes: RouteTreeNode[] = [
    {
      id: 'layout',
      path: '/',
      children: [
        {
          id: '[_locale]/layout',
          path: path('[_locale]'),
          children: [
            { id: '[_locale]/index', index: true },
            { id: '[_locale]/about/index', path: 'about' },
            { id: '[_locale]/profile/[id]', path: path('profile', '[id]') },
            {
              id: '[_locale]/posts/[id]/_edit',
              path: path('posts', '[id]', '_edit'),
            },
          ],
        },
        { id: 'not-found', path: '*' },
      ],
    },
  ];

  it('matches an optional dynamic segment, present or left out', () => {
    const matcher = createMatcher(routes);

    expect(matcher.match('/en/about')!.at(-1)).toMatchObject({
      route: { id: '[_locale]/about/index' },
      params: { locale: 'en' },
    });
    // Left out, the parameter is absent, as with React Router
    const leftOut = matcher.match('/about')!.at(-1)!;
    expect(leftOut.route.id).toBe('[_locale]/about/index');
    expect(leftOut.params).toEqual({});
  });

  it('prefers the optional segment present when both readings match', () => {
    // "/about" could be the locale "about" with the index page, or the about
    // page without a locale: the static segment wins, as with React Router.
    expect(pickIds(routes, '/about')).toEqual([
      'layout',
      '[_locale]/layout',
      '[_locale]/about/index',
    ]);
    expect(pickIds(routes, '/fr')).toEqual([
      'layout',
      '[_locale]/layout',
      '[_locale]/index',
    ]);
    expect(pickIds(routes, '/')).toEqual([
      'layout',
      '[_locale]/layout',
      '[_locale]/index',
    ]);
  });

  it('matches an optional static segment, present or left out', () => {
    const matcher = createMatcher(routes);

    expect(matcher.match('/en/posts/12/edit')!.at(-1)).toMatchObject({
      route: { id: '[_locale]/posts/[id]/_edit' },
      params: { locale: 'en', id: '12' },
    });
    const leftOut = matcher.match('/posts/12')!.at(-1)!;
    expect(leftOut.route.id).toBe('[_locale]/posts/[id]/_edit');
    expect(leftOut.params).toEqual({ id: '12' });
  });

  it('lets a route group add nothing to the path', () => {
    // A `(group)` folder becomes a layout without a path.
    const grouped: RouteTreeNode[] = [
      {
        id: 'layout',
        path: '/',
        children: [
          {
            id: '(marketing)/layout',
            children: [{ id: '(marketing)/pricing', path: 'pricing' }],
          },
        ],
      },
    ];

    expect(pickIds(grouped, '/pricing')).toEqual([
      'layout',
      '(marketing)/layout',
      '(marketing)/pricing',
    ]);
  });

  it('answers the not-found route only when nothing else matches', () => {
    expect(pickIds(routes, '/en/profile/1/more')).toEqual([
      'layout',
      'not-found',
    ]);
  });

  it('ranks with the scores of the RFC', () => {
    expect(computeScore('/users', false)).toBe(2 + 1 + 10);
    expect(computeScore('/users/:id', false)).toBe(3 + 1 + 10 + 3);
    expect(computeScore('/users', true)).toBe(2 + 2 + 1 + 10);
    expect(computeScore('/*', false)).toBe(2 - 2 + 1);
  });

  it('generates paths with optional segments left out', () => {
    expect(generatePath(':locale?/about', {})).toBe('about');
    expect(
      generatePath('/:locale?/posts/:id/edit?', { locale: 'en', id: 3 })
    ).toBe('/en/posts/3/edit');
  });
});

describe('createMatcher', () => {
  const routes: RouteTreeNode[] = [
    { id: 'files', path: '/files/:name' },
    { id: 'not-found', path: '*' },
  ];

  it('decodes each segment on its own and keeps an encoded "/"', () => {
    const [match] = createMatcher(routes).match('/files/a%20b%2Fc')!;

    expect(match).toMatchObject({
      route: { id: 'files' },
      params: { name: 'a b/c' },
    });
  });

  it('ignores the search and the hash', () => {
    expect(pickIds(routes, '/files/a?x=1#top')).toEqual(['files']);
  });

  it('strips the base path, and matches nothing outside it', () => {
    expect(pickIds(routes, '/app/files/a', '/app')).toEqual(['files']);
    expect(pickIds(routes, '/files/a', '/app')).toBeNull();
  });

  it('compiles once and answers many pathnames', () => {
    const matcher = createMatcher(routes);

    expect(pickIds(routes, '/files/a')).toEqual(['files']);
    expect(matcher.match('/files/b')![0]!.params).toEqual({ name: 'b' });
    expect(matcher.match('/other')![0]!.route.id).toBe('not-found');
  });

  it('keeps the base path of the catch-all for children to resolve against', () => {
    const [match] = createMatcher(routes).match('/some/where')!;

    expect(match).toMatchObject({
      params: { '*': 'some/where' },
      pathname: '/some/where',
      pathnameBase: '/',
    });
  });

  it('refuses an index route with children', () => {
    expect(() =>
      createMatcher([
        { id: 'index', index: true, children: [{ id: 'child', path: 'x' }] },
      ])
    ).toThrow('Index routes must not have child routes');
  });
});
