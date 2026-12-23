/*
 * Adapted from React Router 8.5.5 (packages/react-router/__tests__/greedy-matching-test.tsx
 * and route-depth-order-matching-test.tsx), https://github.com/remix-run/react-router
 *
 * Copyright (c) React Training LLC 2015-2019
 * Copyright (c) Remix Software Inc. 2020-2021
 * Copyright (c) Shopify Inc. 2022-2023
 *
 * Published under the MIT license. The full notice is in THIRD_PARTY_NOTICES.md,
 * at the root of this package.
 *
 * React Router checks these cases by rendering routes; here they check the
 * branch the matcher returns, which is what decided that rendering.
 */
import { describe, expect, it } from 'vitest';
import { createMatcher, type RouteTreeNode } from '../../matcher/index.js';

function pickIds(routes: RouteTreeNode[], pathname: string) {
  const matches = createMatcher(routes).match(pathname);
  return matches && matches.map((match) => match.route.id);
}

describe('greedy matching', () => {
  const routes: RouteTreeNode[] = [
    { id: 'root', path: '/' },
    {
      id: 'home-layout',
      path: 'home',
      children: [
        { id: 'home', index: true },
        { id: 'home-not-found', path: '*' },
      ],
    },
    { id: 'not-found', path: '*' },
  ];

  it('matches the root route', () => {
    expect(pickIds(routes, '/')).toEqual(['root']);
  });

  it('matches the index route', () => {
    expect(pickIds(routes, '/home')).toEqual(['home-layout', 'home']);
  });

  it('matches the nested "not found" route', () => {
    expect(pickIds(routes, '/home/typo')).toEqual([
      'home-layout',
      'home-not-found',
    ]);
  });

  it('matches the "not found" route', () => {
    expect(pickIds(routes, '/hometypo')).toEqual(['not-found']);
  });
});

describe('nested routes with no path', () => {
  it('matches them depth-first', () => {
    const routes: RouteTreeNode[] = [
      {
        id: 'first',
        children: [{ id: 'second', children: [{ id: 'third', path: '/' }] }],
      },
    ];

    expect(pickIds(routes, '/')).toEqual(['first', 'second', 'third']);
  });
});

describe('nested /', () => {
  it('matches them depth-first', () => {
    const routes: RouteTreeNode[] = [
      {
        id: 'first',
        path: '/',
        children: [
          { id: 'second', path: '/', children: [{ id: 'third', path: '/' }] },
        ],
      },
    ];

    expect(pickIds(routes, '/')).toEqual(['first', 'second', 'third']);
  });
});

describe('routes with identical paths', () => {
  it('matches them in order', () => {
    const routes: RouteTreeNode[] = [
      { id: 'first', path: '/home' },
      { id: 'second', path: '/home' },
    ];

    expect(pickIds(routes, '/home')).toEqual(['first']);
  });
});
