/*
 * Adapted from React Router 8.5.5 (packages/react-router/__tests__/router/:
 * router-test.ts, navigation-test.ts, interruptions-test.ts),
 * https://github.com/remix-run/react-router
 *
 * Copyright (c) React Training LLC 2015-2019
 * Copyright (c) Remix Software Inc. 2020-2021
 * Copyright (c) Shopify Inc. 2022-2023
 *
 * Published under the MIT license. The full notice is in THIRD_PARTY_NOTICES.md,
 * at the root of this package.
 *
 * Rasengan: until ticket 12 the engine loads nothing. Where React Router's
 * tests wait for a loader, these tests give the data of the navigation
 * themselves (`createTestRouter()`); tests on fetchers, actions, submissions
 * and blockers are left out ([Decision 0028]).
 */
import { JSDOM } from 'jsdom';
import { describe, expect, it, vi } from 'vitest';
import {
  createBrowserHistory,
  createMemoryHistory,
  createPath,
} from '../../client/history.js';
import {
  createRouter,
  IDLE_NAVIGATION,
  isHashChangeOnly,
  type RouterState,
} from '../../client/router.js';
import { RouteErrorResponse } from '../../model/route-error-response.js';
import {
  createTestRouter,
  tick,
  withIds,
  type IdentifiedRoute,
  type TestRoute,
} from './router-helpers.js';

const TASK_ROUTES: TestRoute[] = [
  {
    id: 'root',
    path: '/',
    children: [
      { id: 'index', index: true },
      { id: 'tasks', path: 'tasks' },
      { id: 'tasksId', path: 'tasks/:id' },
    ],
  },
];

function notFoundError(pathname: string) {
  return new RouteErrorResponse(
    404,
    'Not Found',
    `No route matches URL "${pathname}"`
  );
}

function setup(options: {
  routes: TestRoute[];
  initialEntries?: string[];
  basename?: string;
}) {
  const history = createMemoryHistory({
    initialEntries: options.initialEntries,
  });
  const router = createRouter({
    routes: withIds(options.routes),
    history,
    basename: options.basename,
  });
  return { history, router };
}

describe('a router', () => {
  describe('init', () => {
    it('requires routes', () => {
      expect(() =>
        createRouter({ routes: [], history: createMemoryHistory() })
      ).toThrow('You must provide a non-empty routes array to createRouter');
    });

    it('matches the initial location', () => {
      const routes = withIds([
        {
          path: '/',
          children: [
            {
              id: 'child-keep-me',
              path: 'child',
              children: [{ path: 'grandchild' }],
            },
          ],
        },
      ]);
      const original = JSON.parse(JSON.stringify(routes));
      const router = createRouter({
        routes,
        history: createMemoryHistory({ initialEntries: ['/child/grandchild'] }),
      });
      // The routes are not changed in place
      expect(JSON.parse(JSON.stringify(routes))).toEqual(original);
      expect(router.state.matches).toMatchObject([
        { route: { id: '0' } },
        { route: { id: 'child-keep-me' } },
        { route: { id: '0-0-0' } },
      ]);
    });

    it('throws if it finds duplicate route ids', () => {
      expect(() =>
        createRouter({
          routes: [
            {
              id: 'parent',
              path: '/',
              children: [
                {
                  id: 'child',
                  path: 'child',
                  children: [{ id: 'child', path: 'grandchild' }],
                },
              ],
            },
          ],
          history: createMemoryHistory(),
        })
      ).toThrow('Found a route id collision on id "child"');
    });

    it('throws if it finds index routes with children', () => {
      expect(() =>
        createRouter({
          routes: [
            {
              id: 'index',
              index: true,
              children: [{ id: 'nope', path: 'nope' }],
            },
          ],
          history: createMemoryHistory(),
        })
      ).toThrow('Index routes must not have child routes');
    });

    it('supports a basename prop for route matching', () => {
      const { router } = setup({
        basename: '/base/name',
        routes: [{ path: 'path' }],
        initialEntries: ['/base/name/path'],
      });
      expect(router.state).toMatchObject({
        location: {
          hash: '',
          key: expect.any(String),
          pathname: '/base/name/path',
          search: '',
          state: null,
        },
        matches: [
          {
            params: {},
            pathname: '/path',
            pathnameBase: '/path',
            route: { id: '0', path: 'path' },
          },
        ],
        initialized: true,
      });
    });

    it('supports a basename prop for route matching without a leading slash', () => {
      const { router } = setup({
        basename: 'base/name',
        routes: [{ path: 'path' }],
        initialEntries: ['/base/name/path'],
      });
      expect(router.basename).toBe('/base/name');
      expect(router.state.matches).toMatchObject([
        { pathname: '/path', route: { id: '0' } },
      ]);
    });

    it('starts from the hydration data', () => {
      const router = createRouter({
        routes: withIds(TASK_ROUTES),
        history: createMemoryHistory({ initialEntries: ['/tasks'] }),
        hydrationData: {
          loaderData: { root: 'ROOT', tasks: 'TASKS' },
          errors: null,
        },
      });
      expect(router.state).toMatchObject({
        historyAction: 'POP',
        loaderData: { root: 'ROOT', tasks: 'TASKS' },
        errors: null,
        initialized: true,
        navigation: IDLE_NAVIGATION,
        revalidation: 'idle',
        // The server rendered the page: the scroll stays where it is
        restoreScrollPosition: false,
        preventScrollReset: false,
      });
    });

    it('starts without hydration data', () => {
      const { router } = setup({ routes: TASK_ROUTES });
      expect(router.state).toMatchObject({
        loaderData: {},
        errors: null,
        restoreScrollPosition: null,
      });
    });

    it('supports subscribers', async () => {
      const { router, loads } = createTestRouter(
        {
          routes: [{ id: 'root', path: '/' }],
          history: createMemoryHistory(),
          hydrationData: { loaderData: { root: 0 }, errors: null },
        },
        ['/']
      );
      expect(router.state.loaderData).toEqual({ root: 0 });

      const subscriber = vi.fn<(state: RouterState<IdentifiedRoute>) => void>();
      const unsubscribe = router.subscribe(subscriber);
      const subscriber2 =
        vi.fn<(state: RouterState<IdentifiedRoute>) => void>();
      const unsubscribe2 = router.subscribe(subscriber2);

      let navigation = router.navigate('/?key=a');
      loads.at(-1)!.resolve({ loaderData: { root: 1 }, errors: null });
      await navigation;
      for (const spy of [subscriber, subscriber2]) {
        expect(spy.mock.calls[0]![0].navigation.state).toBe('loading');
        expect(spy.mock.calls[0]![0].navigation.location!.search).toBe(
          '?key=a'
        );
        expect(spy.mock.calls[1]![0].navigation.state).toBe('idle');
        expect(spy.mock.calls[1]![0].location.search).toBe('?key=a');
      }

      unsubscribe2();
      navigation = router.navigate('/?key=b');
      loads.at(-1)!.resolve({ loaderData: { root: 2 }, errors: null });
      await navigation;
      expect(subscriber.mock.calls[2]![0].navigation.state).toBe('loading');
      expect(subscriber.mock.calls[3]![0].location.search).toBe('?key=b');

      unsubscribe();
      navigation = router.navigate('/?key=c');
      loads.at(-1)!.resolve({ loaderData: { root: 3 }, errors: null });
      await navigation;
      expect(subscriber).toHaveBeenCalledTimes(4);
      expect(subscriber2).toHaveBeenCalledTimes(2);
      expect(router.state.loaderData).toEqual({ root: 3 });
    });
  });

  describe('no route match', () => {
    it('navigations to root catch', () => {
      const router = createRouter({
        routes: withIds(TASK_ROUTES),
        history: createMemoryHistory(),
        hydrationData: {
          loaderData: { root: 'ROOT', index: 'INDEX' },
          errors: null,
        },
      });
      router.navigate('/not-found');
      // The data of the root stays, the data below it goes
      expect(router.state.loaderData).toEqual({ root: 'ROOT' });
      expect(router.state.errors).toEqual({
        root: notFoundError('/not-found'),
      });
      expect(router.state.matches).toMatchObject([
        { params: {}, pathname: '', route: { id: 'root' } },
      ]);
    });

    it('matches root pathless route', () => {
      const { router } = setup({
        routes: [{ id: 'root', children: [{ path: 'foo' }] }],
      });
      router.navigate('/not-found');
      expect(router.state.errors).toEqual({
        root: notFoundError('/not-found'),
      });
      expect(router.state.matches).toMatchObject([
        { params: {}, pathname: '', route: { id: 'root' } },
      ]);
    });
  });

  describe('navigation', () => {
    it('navigates through a history stack without data loading', async () => {
      const { router, history } = setup({
        routes: [
          { id: 'index', index: true },
          { id: 'tasks', path: 'tasks' },
          { id: 'tasksId', path: 'tasks/:id' },
        ],
        initialEntries: ['/'],
      });

      expect(router.state).toMatchObject({
        historyAction: 'POP',
        location: {
          pathname: '/',
          search: '',
          hash: '',
          state: null,
          key: expect.any(String),
        },
        navigation: IDLE_NAVIGATION,
        loaderData: {},
        matches: [expect.objectContaining({ pathname: '/' })],
      });
      expect(history.action).toEqual('POP');
      expect(history.location.pathname).toEqual('/');

      await router.navigate('/tasks');
      expect(router.state).toMatchObject({
        historyAction: 'PUSH',
        location: { pathname: '/tasks', search: '', hash: '', state: null },
        navigation: IDLE_NAVIGATION,
        loaderData: {},
        matches: [expect.objectContaining({ pathname: '/tasks' })],
      });
      expect(history.action).toEqual('PUSH');
      expect(history.location.pathname).toEqual('/tasks');

      await router.navigate('/tasks/1', { replace: true });
      expect(router.state).toMatchObject({
        historyAction: 'REPLACE',
        location: { pathname: '/tasks/1' },
        navigation: IDLE_NAVIGATION,
        matches: [expect.objectContaining({ pathname: '/tasks/1' })],
      });
      expect(history.action).toEqual('REPLACE');
      expect(history.location.pathname).toEqual('/tasks/1');

      router.navigate(-1);
      await tick();
      expect(router.state).toMatchObject({
        historyAction: 'POP',
        location: { pathname: '/' },
        navigation: IDLE_NAVIGATION,
        matches: [expect.objectContaining({ pathname: '/' })],
      });
      expect(history.action).toEqual('POP');
      expect(history.location.pathname).toEqual('/');

      await router.navigate('/tasks?foo=bar#hash');
      expect(router.state).toMatchObject({
        historyAction: 'PUSH',
        location: {
          pathname: '/tasks',
          search: '?foo=bar',
          hash: '#hash',
          state: null,
        },
        navigation: IDLE_NAVIGATION,
        matches: [expect.objectContaining({ pathname: '/tasks' })],
      });
      expect(history.location).toEqual({
        pathname: '/tasks',
        search: '?foo=bar',
        hash: '#hash',
        state: null,
        key: expect.any(String),
      });
    });

    it('navigates through a history stack without data loading (with a basename)', async () => {
      const { router, history } = setup({
        basename: '/base/name',
        routes: [
          { id: 'index', index: true },
          { id: 'tasks', path: 'tasks' },
          { id: 'tasksId', path: 'tasks/:id' },
        ],
        initialEntries: ['/base/name'],
      });

      expect(router.state).toMatchObject({
        location: { pathname: '/base/name' },
        matches: [{ route: { id: 'index' } }],
      });

      await router.navigate('/tasks');
      expect(router.state).toMatchObject({
        location: { pathname: '/base/name/tasks' },
        matches: [{ route: { id: 'tasks' } }],
      });
      expect(history.action).toEqual('PUSH');
      expect(history.location.pathname).toEqual('/base/name/tasks');

      await router.navigate('/tasks/1');
      expect(router.state).toMatchObject({
        location: { pathname: '/base/name/tasks/1' },
        matches: [{ route: { id: 'tasksId' } }],
      });
      expect(history.location.pathname).toEqual('/base/name/tasks/1');

      await router.navigate('/');
      expect(history.location.pathname).toEqual('/base/name');
    });

    it('keeps the state given with the navigation', async () => {
      const { router, history } = setup({ routes: TASK_ROUTES });
      await router.navigate('/tasks', { state: { from: 'home' } });
      expect(router.state.location.state).toEqual({ from: 'home' });
      expect(history.location.state).toEqual({ from: 'home' });
    });

    it('persists location keys throughout navigations', async () => {
      const { router, history } = setup({ routes: TASK_ROUTES });
      expect(router.state.location.key).toBe('default');

      await router.navigate('/tasks');
      const key = router.state.location.key;
      expect(key).not.toBe('default');
      expect(history.location.key).toBe(key);

      await router.navigate(-1);
      expect(router.state.location.key).toBe('default');

      await router.navigate(1);
      expect(router.state.location.key).toBe(key);
    });

    it('records preventScrollReset', async () => {
      const { router } = setup({ routes: TASK_ROUTES });
      await router.navigate('/tasks', { preventScrollReset: true });
      expect(router.state.preventScrollReset).toBe(true);
      expect(router.state.restoreScrollPosition).toBe(null);

      await router.navigate('/tasks/1');
      expect(router.state.preventScrollReset).toBe(false);
    });

    it('handles 404 routes', () => {
      const { router } = setup({ routes: TASK_ROUTES, initialEntries: ['/'] });
      router.navigate('/junk');
      expect(router.state).toMatchObject({
        location: { pathname: '/junk' },
        navigation: IDLE_NAVIGATION,
        loaderData: {},
        errors: { root: notFoundError('/junk') },
      });
    });

    it.each(['PUSH', 'REPLACE', 'POP'] as const)(
      'handles 404 routes without a root route (%s navigation)',
      async (historyAction) => {
        const { router } = setup({
          routes: [
            { id: 'one', path: '/one' },
            { id: 'two', path: '/two' },
          ],
          initialEntries: ['/junk', '/one'],
        });

        if (historyAction === 'POP') {
          await router.navigate(-1);
        } else {
          await router.navigate('/junk', {
            replace: historyAction === 'REPLACE',
          });
        }

        expect(router.state).toMatchObject({
          historyAction,
          initialized: true,
          location: { pathname: '/junk' },
          navigation: IDLE_NAVIGATION,
          loaderData: {},
          matches: [{ route: { id: '__shim-error-route__' } }],
          errors: { '__shim-error-route__': notFoundError('/junk') },
        });

        await router.navigate('/two');
        expect(router.state).toMatchObject({
          location: { pathname: '/two' },
          navigation: IDLE_NAVIGATION,
          matches: [{ route: { id: 'two' } }],
          errors: null,
        });
      }
    );

    it('handles 404 routes when the root route contains a path (initialization)', () => {
      const { router } = setup({
        routes: [{ id: 'root', path: '/path', children: [{ index: true }] }],
        initialEntries: ['/junk'],
      });
      expect(router.state).toMatchObject({
        errors: { root: notFoundError('/junk') },
        initialized: true,
        location: { pathname: '/junk' },
        matches: [{ route: { id: 'root' } }],
      });
    });

    it('handles 404 routes when the root route contains a path (navigation)', () => {
      const { router } = setup({
        routes: [{ id: 'root', path: '/path', children: [{ index: true }] }],
        initialEntries: ['/path'],
      });
      expect(router.state).toMatchObject({ errors: null });
      router.navigate('/junk');
      expect(router.state).toMatchObject({
        errors: { root: notFoundError('/junk') },
        location: { pathname: '/junk' },
        matches: [{ route: { id: 'root' } }],
      });
    });

    it('rejects external targets', () => {
      const { router, history } = setup({ routes: TASK_ROUTES });
      for (const to of [
        'https://example.com/tasks',
        '//example.com/tasks',
        'javascript:alert(1)',
      ]) {
        expect(() => router.navigate(to)).toThrow(
          'External navigation is not allowed'
        );
      }
      expect(router.state.location.pathname).toBe('/');
      expect(history.location.pathname).toBe('/');
    });

    it('handles promises for navigations', async () => {
      const { router, loads } = createTestRouter(
        { routes: TASK_ROUTES, history: createMemoryHistory() },
        ['/tasks']
      );
      const sequence: string[] = [];
      router.navigate('/tasks').then(() => sequence.push('/tasks complete'));
      await tick();
      expect(sequence).toEqual([]);

      loads[0]!.resolve({ loaderData: { tasks: 'TASKS' }, errors: null });
      await tick();
      expect(router.state.navigation).toBe(IDLE_NAVIGATION);
      expect(sequence).toEqual(['/tasks complete']);
    });

    it('handles promises for popstate navigations', async () => {
      const { router, loads } = createTestRouter(
        {
          routes: TASK_ROUTES,
          history: createMemoryHistory(),
          hydrationData: { loaderData: { index: 'INDEX DATA' }, errors: null },
        },
        ['/']
      );
      const sequence: string[] = [];
      await router.navigate('/tasks');
      expect(router.state.location.pathname).toBe('/tasks');
      expect(router.state.navigation).toBe(IDLE_NAVIGATION);

      router.navigate(-1).then(() => sequence.push('back complete'));
      await tick();
      expect(sequence).toEqual([]);

      loads[0]!.resolve({ loaderData: { index: 'INDEX DATA' }, errors: null });
      await tick();
      expect(router.state.navigation).toBe(IDLE_NAVIGATION);
      expect(sequence).toEqual(['back complete']);
    });

    it('handles promises for interrupted navigations', async () => {
      const { router, loads } = createTestRouter(
        {
          routes: [
            { id: 'index', path: '/' },
            { id: 'a', path: '/a' },
            { id: 'b', path: '/b' },
            { id: 'c', path: '/c' },
          ],
          history: createMemoryHistory(),
        },
        ['/a', '/b', '/c']
      );
      const sequence: string[] = [];
      router.navigate('/a').then(() => sequence.push('/a complete'));
      loads[0]!.resolve({ loaderData: { a: 'A DATA' }, errors: null });
      await tick();
      expect(router.state.navigation).toBe(IDLE_NAVIGATION);

      router.navigate('/b').then(() => sequence.push('/b complete'));
      await tick();
      expect(sequence).toEqual(['/a complete']);

      router.navigate('/c').then(() => sequence.push('/c complete'));
      await tick();
      expect(sequence).toEqual(['/a complete', '/b complete']);

      loads[1]!.resolve({ loaderData: { b: 'B DATA' }, errors: null }); // ignored
      await tick();
      expect(router.state.navigation.state).toBe('loading');
      expect(sequence).toEqual(['/a complete', '/b complete']);

      loads[2]!.resolve({ loaderData: { c: 'C DATA' }, errors: null });
      await tick();
      expect(router.state.navigation).toBe(IDLE_NAVIGATION);
      expect(router.state.loaderData).toEqual({ c: 'C DATA' });
      expect(sequence).toEqual(['/a complete', '/b complete', '/c complete']);
    });

    it('handles promises for interrupted popstate navigations', async () => {
      const { router, loads } = createTestRouter(
        {
          routes: [
            { id: 'index', path: '/' },
            { id: 'a', path: '/a' },
            { id: 'b', path: '/b' },
          ],
          history: createMemoryHistory(),
          hydrationData: { loaderData: { index: 'INDEX DATA' }, errors: null },
        },
        ['/', '/a', '/b']
      );
      const sequence: string[] = [];
      router.navigate('/a').then(() => sequence.push('/a complete'));
      loads[0]!.resolve({ loaderData: { a: 'A DATA' }, errors: null });
      await tick();
      expect(router.state.navigation).toBe(IDLE_NAVIGATION);

      router.navigate(-1).then(() => sequence.push('back complete'));
      await tick();
      expect(sequence).toEqual(['/a complete']);

      router.navigate('/b').then(() => sequence.push('/b complete'));
      await tick();
      expect(sequence).toEqual(['/a complete', 'back complete']);

      loads[1]!.resolve({ loaderData: { index: 'INDEX DATA' }, errors: null });
      await tick();
      expect(router.state.navigation.state).toBe('loading');
      expect(sequence).toEqual(['/a complete', 'back complete']);

      loads[2]!.resolve({ loaderData: { b: 'B DATA' }, errors: null });
      await tick();
      expect(router.state.navigation).toBe(IDLE_NAVIGATION);
      expect(sequence).toEqual(['/a complete', 'back complete', '/b complete']);
    });
  });

  describe('hash changes', () => {
    function hashSetup(initialEntry: string) {
      return createTestRouter(
        {
          routes: TASK_ROUTES,
          history: createMemoryHistory({ initialEntries: [initialEntry] }),
          hydrationData: {
            loaderData: { root: 'ROOT', tasks: 'TASKS' },
            errors: null,
          },
        },
        ['/tasks', '/tasks/1']
      );
    }

    it('does not load on hash change only navigations (no hash -> hash)', () => {
      const { router, loads } = hashSetup('/tasks');
      router.navigate('/tasks#hash');
      expect(loads).toHaveLength(0);
      expect(router.state.location.hash).toBe('#hash');
    });

    it('does not load on hash change only navigations (hash -> new hash)', () => {
      const { router, loads } = hashSetup('/tasks#hash');
      router.navigate('/tasks#other');
      expect(loads).toHaveLength(0);
      expect(router.state.location.hash).toBe('#other');
    });

    it('does not load on same-hash navigations', () => {
      const { router, loads } = hashSetup('/tasks#hash');
      router.navigate('/tasks#hash');
      expect(loads).toHaveLength(0);
    });

    it('loads on same-hash navigations to new paths', () => {
      const { router, loads } = hashSetup('/tasks#hash');
      router.navigate('/tasks/1#hash');
      expect(loads).toHaveLength(1);
    });

    it('loads on hash removal navigations (same path)', () => {
      const { router, loads } = hashSetup('/tasks#hash');
      router.navigate('/tasks');
      expect(loads).toHaveLength(1);
    });

    it('sets all right states on hash change only', () => {
      const { router } = hashSetup('/tasks');
      const key = router.state.location.key;
      router.navigate('/tasks#hash');
      expect(router.state).toMatchObject({
        historyAction: 'PUSH',
        location: { pathname: '/tasks', hash: '#hash' },
        navigation: IDLE_NAVIGATION,
        loaderData: { root: 'ROOT', tasks: 'TASKS' },
        errors: null,
      });
      expect(router.state.location.key).not.toBe(key);
    });

    it('tells hash-only changes apart', () => {
      const path = (hash: string, pathname = '/a', search = '') => ({
        pathname,
        search,
        hash,
      });
      expect(isHashChangeOnly(path(''), path('#x'))).toBe(true);
      expect(isHashChangeOnly(path('#x'), path('#y'))).toBe(true);
      expect(isHashChangeOnly(path('#x'), path('#x'))).toBe(true);
      expect(isHashChangeOnly(path('#x'), path(''))).toBe(false);
      expect(isHashChangeOnly(path(''), path(''))).toBe(false);
      expect(isHashChangeOnly(path('', '/a'), path('#x', '/b'))).toBe(false);
      expect(isHashChangeOnly(path('', '/a', '?q'), path('#x'))).toBe(false);
    });
  });

  describe('navigation states', () => {
    it('initialization', () => {
      const { router } = setup({ routes: TASK_ROUTES });
      expect(router.state.navigation).toBe(IDLE_NAVIGATION);
    });

    it('get', async () => {
      const { router, loads } = createTestRouter(
        { routes: TASK_ROUTES, history: createMemoryHistory() },
        ['/tasks']
      );
      const navigation = router.navigate('/tasks');
      expect(router.state.navigation).toEqual({
        state: 'loading',
        location: expect.objectContaining({ pathname: '/tasks' }),
        matches: [
          expect.objectContaining({
            route: expect.objectContaining({ id: 'root' }),
          }),
          expect.objectContaining({
            route: expect.objectContaining({ id: 'tasks' }),
          }),
        ],
        historyAction: 'PUSH',
      });
      // The page still shows the previous location while loading
      expect(router.state.location.pathname).toBe('/');

      loads[0]!.resolve({ loaderData: { tasks: 'TASKS' }, errors: null });
      await navigation;
      expect(router.state.navigation).toBe(IDLE_NAVIGATION);
      expect(router.state.location.pathname).toBe('/tasks');
    });
  });

  describe('interruptions', () => {
    it('aborts previous load', async () => {
      const { router, loads } = createTestRouter(
        { routes: TASK_ROUTES, history: createMemoryHistory() },
        ['/tasks', '/tasks/1']
      );
      router.navigate('/tasks');
      router.navigate('/tasks/1');
      expect(loads[0]!.args.signal.aborted).toBe(true);
      expect(loads[1]!.args.signal.aborted).toBe(false);
    });

    it('aborts multiple subsequent loads', async () => {
      const { router, loads } = createTestRouter(
        { routes: TASK_ROUTES, history: createMemoryHistory() },
        ['/tasks', '/tasks/1', '/tasks/2']
      );
      router.navigate('/tasks');
      router.navigate('/tasks/1');
      router.navigate('/tasks/2');
      expect(loads.map((load) => load.args.signal.aborted)).toEqual([
        true,
        true,
        false,
      ]);

      // A late answer of an aborted navigation is ignored
      loads[0]!.resolve({ loaderData: { tasks: 'TASKS' }, errors: null });
      await tick();
      expect(router.state.navigation.state).toBe('loading');

      loads[2]!.resolve({ loaderData: { tasksId: 'TASK 2' }, errors: null });
      await tick();
      expect(router.state.location.pathname).toBe('/tasks/2');
      expect(router.state.loaderData).toEqual({ tasksId: 'TASK 2' });
    });

    it('is interrupted by a navigation that loads nothing', async () => {
      const { router, loads } = createTestRouter(
        { routes: TASK_ROUTES, history: createMemoryHistory() },
        ['/tasks']
      );
      router.navigate('/tasks');
      await router.navigate('/tasks/1');
      expect(loads[0]!.args.signal.aborted).toBe(true);
      expect(router.state.location.pathname).toBe('/tasks/1');
      expect(router.state.navigation).toBe(IDLE_NAVIGATION);
    });
  });

  describe('loader data', () => {
    it('keeps the data of the routes that stay matched', async () => {
      const { router, loads } = createTestRouter(
        {
          routes: TASK_ROUTES,
          history: createMemoryHistory(),
          hydrationData: {
            loaderData: { root: 'ROOT', index: 'INDEX' },
            errors: null,
          },
        },
        ['/tasks']
      );
      const navigation = router.navigate('/tasks');
      loads[0]!.resolve({ loaderData: { tasks: 'TASKS' }, errors: null });
      await navigation;
      expect(router.state.loaderData).toEqual({ root: 'ROOT', tasks: 'TASKS' });
    });

    it('drops the data below a route that failed', async () => {
      const { router, loads } = createTestRouter(
        {
          routes: [
            {
              id: 'root',
              path: '/',
              children: [
                {
                  id: 'parent',
                  path: 'p',
                  children: [{ id: 'child', path: 'c' }],
                },
              ],
            },
          ],
          history: createMemoryHistory({ initialEntries: ['/p/c'] }),
          hydrationData: {
            loaderData: { root: 'ROOT', parent: 'PARENT', child: 'CHILD' },
            errors: null,
          },
        },
        ['/p/c']
      );
      const navigation = router.navigate('/p/c?again');
      loads[0]!.resolve({
        loaderData: {},
        errors: { parent: new Error('boom') },
      });
      await navigation;
      expect(router.state.loaderData).toEqual({
        root: 'ROOT',
        parent: 'PARENT',
      });
      expect(router.state.errors).toEqual({ parent: new Error('boom') });
    });
  });

  describe('router.dispose', () => {
    it('cancels pending navigations', () => {
      const { router, loads } = createTestRouter(
        { routes: TASK_ROUTES, history: createMemoryHistory() },
        ['/tasks']
      );
      router.navigate('/tasks');
      expect(router.state.navigation.state).toBe('loading');

      router.dispose();
      expect(loads[0]!.args.signal.aborted).toBe(true);
    });

    it('stops listening to the history and drops the subscribers', () => {
      const { router, history } = setup({ routes: TASK_ROUTES });
      const subscriber = vi.fn();
      router.subscribe(subscriber);
      history.push('/tasks');
      router.dispose();
      history.go(-1);
      expect(router.state.location.pathname).toBe('/');
      expect(subscriber).not.toHaveBeenCalled();
    });
  });
});

// Rasengan: the engine over the browser history, in a DOM
describe('a router over the browser history', () => {
  function browserSetup(initialUrl: string) {
    const dom = new JSDOM('<!DOCTYPE html>', { url: 'http://localhost/' });
    dom.window.history.replaceState(null, '', initialUrl);
    const window = dom.window as unknown as Window;
    const router = createRouter({
      routes: withIds([
        {
          id: 'root',
          path: '/',
          children: [
            { id: 'index', index: true },
            { id: 'page', path: ':slug' },
          ],
        },
      ]),
      history: createBrowserHistory({ window }),
    });
    return { router, window };
  }

  it('pushes, replaces and goes back and forward', async () => {
    const { router, window } = browserSetup('/');

    await router.navigate('/a');
    expect(window.location.pathname).toBe('/a');
    await router.navigate('/b?q=1#top');
    expect(window.location.href).toBe('http://localhost/b?q=1#top');
    await router.navigate('/c', { replace: true });
    expect(window.history.length).toBe(3);

    await router.navigate(-1);
    expect(router.state).toMatchObject({
      historyAction: 'POP',
      location: { pathname: '/a' },
      matches: [
        { route: { id: 'root' } },
        { route: { id: 'page' }, params: { slug: 'a' } },
      ],
    });

    await router.navigate(1);
    expect(router.state.location.pathname).toBe('/c');
    router.dispose();
  });

  it('encodes a pathname the same way on push and on back navigation', async () => {
    const { router } = browserSetup('/');

    await router.navigate('/café');
    const pushed = createPath(router.state.location);
    expect(pushed).toBe('/caf%C3%A9');
    expect(router.state.matches[1]!.params).toEqual({ slug: 'café' });

    await router.navigate('/other');
    await router.navigate(-1);
    expect(createPath(router.state.location)).toBe(pushed);
    router.dispose();
  });

  it('follows back navigations it did not start', async () => {
    const { router, window } = browserSetup('/');
    await router.navigate('/a');
    await router.navigate('/b');

    const committed = new Promise<void>((resolve) => {
      const unsubscribe = router.subscribe(() => {
        unsubscribe();
        resolve();
      });
    });
    window.history.back();
    await committed;
    expect(router.state).toMatchObject({
      historyAction: 'POP',
      location: { pathname: '/a' },
    });
    router.dispose();
  });
});
