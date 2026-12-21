/*
 * Adapted from React Router 8.5.5 (packages/react-router/__tests__/router/path-resolution-test.ts),
 * https://github.com/remix-run/react-router
 *
 * Copyright (c) React Training LLC 2015-2019
 * Copyright (c) Remix Software Inc. 2020-2021
 * Copyright (c) Shopify Inc. 2022-2023
 *
 * Published under the MIT license. The full notice is in THIRD_PARTY_NOTICES.md,
 * at the root of this package.
 *
 * Rasengan: no `?index` is added when navigating to the current index route.
 * React Router adds it so that a form submission reaches the action of the
 * index route; the router has no actions ([Decision 0028]). The submission
 * tests are left out for the same reason.
 */
import { describe, expect, it } from 'vitest';
import { createMemoryHistory, createPath } from '../../client/history.js';
import { createRouter } from '../../client/router.js';
import { withIds, type TestRoute } from './router-helpers.js';

function routerAt(routes: TestRoute[], entry: string, basename?: string) {
  return createRouter({
    routes: withIds(routes),
    history: createMemoryHistory({ initialEntries: [entry] }),
    basename,
  });
}

function fooRoutes(fooChildren: TestRoute[]): TestRoute[] {
  return [{ path: '/', children: [{ path: 'foo', children: fooChildren }] }];
}

describe('path resolution', () => {
  describe('routing to self', () => {
    // Runs the same navigations from /foo/bar?a=1#hash
    function assertRoutingToSelf(
      fooChildren: TestRoute[],
      expectedPath: string
    ) {
      const getRouter = () =>
        routerAt(fooRoutes(fooChildren), '/foo/bar?a=1#hash');

      // null keeps the search and the hash
      let router = getRouter();
      router.navigate(null, { fromRouteId: 'activeRoute' });
      expect(createPath(router.state.location)).toBe(
        expectedPath + '?a=1#hash'
      );
      router.dispose();

      // "." and "" do not
      router = getRouter();
      router.navigate('.', { fromRouteId: 'activeRoute' });
      expect(createPath(router.state.location)).toBe(expectedPath);
      router.dispose();

      router = getRouter();
      router.navigate('', { fromRouteId: 'activeRoute' });
      expect(createPath(router.state.location)).toBe(expectedPath);
      router.dispose();
    }

    it('from a static route', () => {
      assertRoutingToSelf([{ id: 'activeRoute', path: 'bar' }], '/foo/bar');
    });

    it('from a layout route', () => {
      assertRoutingToSelf(
        [{ id: 'activeRoute', path: 'bar', children: [{ index: true }] }],
        '/foo/bar'
      );
    });

    it('from an index route', () => {
      assertRoutingToSelf(
        [{ path: 'bar', children: [{ id: 'activeRoute', index: true }] }],
        '/foo/bar'
      );
    });

    it('from an index route with a path', () => {
      assertRoutingToSelf(
        [{ id: 'activeRoute', path: 'bar', index: true }],
        '/foo/bar'
      );
    });

    it('from a dynamic param route', () => {
      assertRoutingToSelf([{ id: 'activeRoute', path: ':param' }], '/foo/bar');
    });

    it('from a splat route', () => {
      assertRoutingToSelf([{ id: 'activeRoute', path: '*' }], '/foo/bar');
    });
  });

  describe('routing to parent', () => {
    function assertRoutingToParent(fooChildren: TestRoute[]) {
      const router = routerAt(fooRoutes(fooChildren), '/foo/bar?a=1#hash');
      router.navigate('..', { fromRouteId: 'activeRoute' });
      expect(createPath(router.state.location)).toBe('/foo');
    }

    it('from a static route', () => {
      assertRoutingToParent([{ id: 'activeRoute', path: 'bar' }]);
    });

    it('from a layout route', () => {
      assertRoutingToParent([
        { id: 'activeRoute', path: 'bar', children: [{ index: true }] },
      ]);
    });

    it('from an index route', () => {
      assertRoutingToParent([
        { path: 'bar', children: [{ id: 'activeRoute', index: true }] },
      ]);
    });

    it('from an index route with a path', () => {
      assertRoutingToParent([{ id: 'activeRoute', path: 'bar', index: true }]);
    });

    it('from a dynamic param route', () => {
      assertRoutingToParent([{ id: 'activeRoute', path: ':param' }]);
    });

    it('from a splat route', () => {
      assertRoutingToParent([{ id: 'activeRoute', path: '*' }]);
    });
  });

  describe('routing to sibling', () => {
    function assertRoutingToSibling(fooChildren: TestRoute[]) {
      const router = routerAt(
        fooRoutes([...fooChildren, { path: 'bar-sibling' }]),
        '/foo/bar?a=1#hash'
      );
      router.navigate('../bar-sibling', { fromRouteId: 'activeRoute' });
      expect(createPath(router.state.location)).toBe('/foo/bar-sibling');
    }

    it('from a static route', () => {
      assertRoutingToSibling([{ id: 'activeRoute', path: 'bar' }]);
    });

    it('from a layout route', () => {
      assertRoutingToSibling([
        { id: 'activeRoute', path: 'bar', children: [{ index: true }] },
      ]);
    });

    it('from an index route', () => {
      assertRoutingToSibling([
        { path: 'bar', children: [{ id: 'activeRoute', index: true }] },
      ]);
    });

    it('from an index route with a path', () => {
      assertRoutingToSibling([{ id: 'activeRoute', path: 'bar', index: true }]);
    });

    it('from a dynamic param route', () => {
      assertRoutingToSibling([{ id: 'activeRoute', path: ':param' }]);
    });

    it('from a splat route', () => {
      assertRoutingToSibling([{ id: 'activeRoute', path: '*' }]);
    });
  });

  describe('routing to child', () => {
    function assertRoutingToChild(fooChildren: TestRoute[]) {
      const getRouter = () =>
        routerAt(fooRoutes(fooChildren), '/foo/bar?a=1#hash');

      let router = getRouter();
      router.navigate('baz', { fromRouteId: 'activeRoute' });
      expect(createPath(router.state.location)).toBe('/foo/bar/baz');
      router.dispose();

      router = getRouter();
      router.navigate('./baz', { fromRouteId: 'activeRoute' });
      expect(createPath(router.state.location)).toBe('/foo/bar/baz');
      router.dispose();
    }

    it('from a static route', () => {
      assertRoutingToChild([
        { id: 'activeRoute', path: 'bar', children: [{ path: 'baz' }] },
      ]);
    });

    it('from a layout route', () => {
      assertRoutingToChild([
        {
          id: 'activeRoute',
          path: 'bar',
          children: [{ index: true }, { path: 'baz' }],
        },
      ]);
    });

    it('from a dynamic param route', () => {
      assertRoutingToChild([
        { id: 'activeRoute', path: ':param', children: [{ path: 'baz' }] },
      ]);
    });
  });

  it('resolves relative routes when using relative:path', () => {
    const router = routerAt(
      [
        {
          id: 'a',
          path: '/a',
          children: [
            {
              id: 'bc',
              path: 'b/c',
              children: [
                { id: 'de', path: 'd/e', children: [{ id: 'f', path: 'f' }] },
              ],
            },
          ],
        },
      ],
      '/a/b/c/d/e/f'
    );

    // Without relative:path
    router.navigate('..');
    expect(router.state.location.pathname).toBe('/a/b/c/d/e');
    router.navigate('/a/b/c/d/e/f');

    router.navigate('../..');
    expect(router.state.location.pathname).toBe('/a/b/c');
    router.navigate('/a/b/c/d/e/f');

    // With relative:path
    router.navigate('..', { relative: 'path' });
    expect(router.state.location.pathname).toBe('/a/b/c/d/e');
    router.navigate('/a/b/c/d/e/f');

    router.navigate('../..', { relative: 'path' });
    expect(router.state.location.pathname).toBe('/a/b/c/d');
    router.navigate('/a/b/c/d/e/f');

    // With relative:path, from the middle of the branch
    router.navigate('..', { relative: 'path', fromRouteId: 'f' });
    expect(router.state.location.pathname).toBe('/a/b/c/d/e');
    router.navigate('/a/b/c/d/e/f');

    router.navigate('../..', { relative: 'path', fromRouteId: 'de' });
    expect(router.state.location.pathname).toBe('/a/b/c');
    router.navigate('/a/b/c/d/e/f');

    router.navigate('../..', { relative: 'path', fromRouteId: 'bc' });
    expect(router.state.location.pathname).toBe('/a');
    router.navigate('/a/b/c/d/e/f');

    // Up farther than the number of segments
    router.navigate('../../../../../../../../..', {
      relative: 'path',
      fromRouteId: 'f',
    });
    expect(router.state.location.pathname).toBe('/');

    router.dispose();
  });

  it('handles pathless relative routing when a basename is present', () => {
    const router = routerAt([{ path: '/path' }], '/base/path', '/base');

    expect(createPath(router.state.location)).toBe('/base/path');
    expect(router.state.matches[0]!.route.path).toBe('/path');

    router.navigate('.?a=1');
    expect(createPath(router.state.location)).toBe('/base/path?a=1');
    expect(router.state.matches[0]!.route.path).toBe('/path');

    router.navigate('?b=2');
    expect(createPath(router.state.location)).toBe('/base/path?b=2');
    expect(router.state.matches[0]!.route.path).toBe('/path');

    router.navigate('/path?c=3');
    expect(createPath(router.state.location)).toBe('/base/path?c=3');
    expect(router.state.matches[0]!.route.path).toBe('/path');
  });
});
