/*
 * Adapted from React Router 8.5.5 (packages/react-router/__tests__/router/:
 * navigation-test.ts, should-revalidate-test.ts, revalidate-test.ts,
 * redirects-test.ts, scroll-restoration-test.ts, navigation-blocking-test.ts,
 * interruptions-test.ts, router-test.ts "data loading", lazy-test.ts),
 * https://github.com/remix-run/react-router
 *
 * Copyright (c) React Training LLC 2015-2019
 * Copyright (c) Remix Software Inc. 2020-2021
 * Copyright (c) Shopify Inc. 2022-2023
 *
 * Published under the MIT license. The full notice is in THIRD_PARTY_NOTICES.md,
 * at the root of this package.
 *
 * Rasengan: no fetchers, actions or submissions, and no blocking of back and
 * forward navigations ([Decision 0028]). Redirects read their location as the
 * server does (`resolveRedirectLocation()` in `pages()`): a path starting with
 * "/" is taken as it is, base path included.
 */
import { describe, expect, it, vi } from 'vitest';
import { createMemoryHistory } from '../../client/history.js';
import {
  createDataStrategy,
  markServerLoader,
} from '../../client/data-strategy.js';
import {
  IDLE_BLOCKER,
  IDLE_NAVIGATION,
  type ShouldRevalidateFunctionArgs,
} from '../../client/router.js';
import { redirect } from '../../model/responses.js';
import { RouteErrorResponse } from '../../model/route-error-response.js';
import { encode } from '../../turbo-stream/encode.js';
import { DATA_MARKER_HEADER } from '../../model/data-protocol.js';
import {
  createDeferred,
  createTestRouter,
  tick,
  type TestRoute,
} from './router-helpers.js';

const TASK_ROUTES: TestRoute[] = [
  {
    id: 'root',
    path: '/',
    loader: true,
    hasErrorBoundary: true,
    children: [
      { id: 'index', index: true, loader: true },
      { id: 'tasks', path: 'tasks', loader: true, hasErrorBoundary: true },
      { id: 'tasksId', path: 'tasks/:id', loader: true },
      { id: 'noLoader', path: 'no-loader' },
    ],
  },
];

const HYDRATED = {
  hydrationData: {
    loaderData: { root: 'ROOT', index: 'INDEX' },
    errors: null,
  },
};

function fakeWindow() {
  return {
    location: { assign: vi.fn(), replace: vi.fn() },
  } as unknown as Window & {
    location: {
      assign: ReturnType<typeof vi.fn>;
      replace: ReturnType<typeof vi.fn>;
    };
  };
}

describe('loading', () => {
  describe('which loaders run', () => {
    it('fetches data on navigation', async () => {
      const t = createTestRouter({ routes: TASK_ROUTES, ...HYDRATED });
      const navigation = t.router.navigate('/tasks');
      expect(t.count('root')).toBe(0);
      expect(t.count('tasks')).toBe(1);
      await t.last('tasks').resolve('TASKS');
      await navigation;
      expect(t.router.state.loaderData).toEqual({
        root: 'ROOT',
        tasks: 'TASKS',
      });
    });

    it('allows `null` as a valid data value', async () => {
      const t = createTestRouter({ routes: TASK_ROUTES, ...HYDRATED });
      t.router.navigate('/tasks');
      await t.last('tasks').resolve(null);
      expect(t.router.state.loaderData).toEqual({ root: 'ROOT', tasks: null });
    });

    it('sends the request and the params to loaders', async () => {
      const t = createTestRouter({ routes: TASK_ROUTES, ...HYDRATED });
      t.router.navigate('/tasks/1?q=2');
      const call = t.last('tasksId');
      expect(call.params).toEqual({ id: '1' });
      expect(call.request.method).toBe('GET');
      expect(call.request.url).toBe('http://localhost/tasks/1?q=2');
      expect(call.request.signal.aborted).toBe(false);
    });

    it('does not fetch unchanging layout data', async () => {
      const t = createTestRouter({ routes: TASK_ROUTES, ...HYDRATED });
      t.router.navigate('/tasks');
      await t.last('tasks').resolve('TASKS');
      t.router.navigate('/tasks/1');
      expect(t.count('root')).toBe(0);
      expect(t.count('tasksId')).toBe(1);
    });

    it('reloads all routes on search changes', async () => {
      const t = createTestRouter({ routes: TASK_ROUTES, ...HYDRATED });
      t.router.navigate('/?q=1');
      expect(t.count('root')).toBe(1);
      expect(t.count('index')).toBe(1);
      await t.last('root').resolve('ROOT*');
      await t.last('index').resolve('INDEX*');
      expect(t.router.state.loaderData).toEqual({
        root: 'ROOT*',
        index: 'INDEX*',
      });

      // The same search: nothing new for the layout
      t.router.navigate('/tasks?q=1');
      expect(t.count('root')).toBe(1);
    });

    it('reloads only routes with changed params', async () => {
      const t = createTestRouter({
        routes: TASK_ROUTES,
        initialEntries: ['/tasks/1'],
        hydrationData: {
          loaderData: { root: 'ROOT', tasksId: 'TASK 1' },
          errors: null,
        },
      });
      t.router.navigate('/tasks/2');
      expect(t.count('root')).toBe(0);
      expect(t.count('tasksId')).toBe(1);
      await t.last('tasksId').resolve('TASK 2');
      expect(t.router.state.loaderData).toEqual({
        root: 'ROOT',
        tasksId: 'TASK 2',
      });
    });

    it('reloads all routes on refresh', async () => {
      const t = createTestRouter({ routes: TASK_ROUTES, ...HYDRATED });
      t.router.navigate('/');
      expect(t.count('root')).toBe(1);
      expect(t.count('index')).toBe(1);
    });

    it('reloads a route whose catch-all changed', async () => {
      const t = createTestRouter({
        routes: [
          {
            id: 'root',
            path: '/',
            loader: true,
            children: [{ id: 'files', path: 'files/*', loader: true }],
          },
        ],
        initialEntries: ['/files/a'],
        hydrationData: {
          loaderData: { root: 'ROOT', files: 'A' },
          errors: null,
        },
      });
      t.router.navigate('/files/b');
      expect(t.count('files')).toBe(1);
      expect(t.count('root')).toBe(0);
    });

    it('commits at once when nothing has to load', async () => {
      const t = createTestRouter({ routes: TASK_ROUTES, ...HYDRATED });
      const subscriber = vi.fn();
      t.router.subscribe(subscriber);
      t.router.navigate('/no-loader');
      expect(subscriber).toHaveBeenCalledTimes(1);
      expect(t.router.state.location.pathname).toBe('/no-loader');
      expect(t.router.state.loaderData).toEqual({ root: 'ROOT' });
    });
  });

  describe('shouldRevalidate', () => {
    it('provides a default implementation and its arguments', async () => {
      const shouldRevalidate = vi.fn(
        (args: ShouldRevalidateFunctionArgs) => args.defaultShouldRevalidate
      );
      const t = createTestRouter({
        routes: [
          {
            id: 'root',
            path: '/',
            loader: true,
            shouldRevalidate,
            children: [
              { id: 'index', index: true },
              { id: 'child', path: 'child/:id' },
            ],
          },
        ],
        hydrationData: { loaderData: { root: 'ROOT' }, errors: null },
      });

      t.router.navigate('/child/1');
      expect(shouldRevalidate).toHaveBeenLastCalledWith({
        currentUrl: new URL('http://localhost/'),
        currentParams: {},
        nextUrl: new URL('http://localhost/child/1'),
        nextParams: { id: '1' },
        defaultShouldRevalidate: false,
      });
      expect(t.count('root')).toBe(0);

      t.router.navigate('/child/1?a=b');
      expect(shouldRevalidate).toHaveBeenLastCalledWith(
        expect.objectContaining({ defaultShouldRevalidate: true })
      );
      expect(t.count('root')).toBe(1);
    });

    it('requires an explicit false return value to override default true behavior', async () => {
      const t = createTestRouter({
        routes: [
          {
            id: 'root',
            path: '/',
            loader: true,
            shouldRevalidate: () => false,
          },
        ],
        hydrationData: { loaderData: { root: 'ROOT' }, errors: null },
      });
      await t.router.navigate('/?q=1');
      expect(t.count('root')).toBe(0);
      expect(t.router.state.loaderData).toEqual({ root: 'ROOT' });
    });

    it('requires an explicit true return value to override default false behavior', () => {
      const t = createTestRouter({
        routes: [
          {
            id: 'root',
            path: '/',
            loader: true,
            shouldRevalidate: () => true,
            children: [{ id: 'a', path: 'a' }],
          },
        ],
        hydrationData: { loaderData: { root: 'ROOT' }, errors: null },
      });
      t.router.navigate('/a');
      expect(t.count('root')).toBe(1);
    });

    it('does not ask new routes', () => {
      const shouldRevalidate = vi.fn(() => false);
      const t = createTestRouter({
        routes: [
          { id: 'root', path: '/' },
          { id: 'a', path: '/a', loader: true, shouldRevalidate },
        ],
      });
      t.router.navigate('/a');
      expect(shouldRevalidate).not.toHaveBeenCalled();
      expect(t.count('a')).toBe(1);
    });
  });

  describe('errors', () => {
    it("uses the throwing route's error boundary", async () => {
      const t = createTestRouter({ routes: TASK_ROUTES, ...HYDRATED });
      t.router.navigate('/tasks');
      await t.last('tasks').reject(new Error('Kaboom!'));
      expect(t.router.state.errors).toEqual({ tasks: new Error('Kaboom!') });
      expect(t.router.state.loaderData).toEqual({ root: 'ROOT' });
    });

    it('uses the nearest error boundary', async () => {
      const t = createTestRouter({ routes: TASK_ROUTES, ...HYDRATED });
      t.router.navigate('/tasks/1');
      await t.last('tasksId').reject(new Error('Kaboom!'));
      expect(t.router.state.errors).toEqual({ root: new Error('Kaboom!') });
      // The data of the boundary stays: its loader did not throw
      expect(t.router.state.loaderData).toEqual({ root: 'ROOT' });
    });

    it('clears out the error on new locations', async () => {
      const t = createTestRouter({ routes: TASK_ROUTES, ...HYDRATED });
      t.router.navigate('/tasks');
      await t.last('tasks').reject(new Error('Kaboom!'));
      expect(t.router.state.errors).toEqual({ tasks: new Error('Kaboom!') });

      t.router.navigate('/no-loader');
      expect(t.router.state.errors).toBe(null);
    });

    it('clears previous loader data of the throwing route', async () => {
      const t = createTestRouter({
        routes: TASK_ROUTES,
        initialEntries: ['/tasks'],
        hydrationData: {
          loaderData: { root: 'ROOT', tasks: 'TASKS' },
          errors: null,
        },
      });
      t.router.navigate('/tasks?again');
      await t.last('root').resolve('ROOT*');
      await t.last('tasks').reject(new Error('Kaboom!'));
      expect(t.router.state.loaderData).toEqual({ root: 'ROOT*' });
      expect(t.router.state.errors).toEqual({ tasks: new Error('Kaboom!') });
    });

    it('turns a thrown Response into a route error response', async () => {
      const t = createTestRouter({ routes: TASK_ROUTES, ...HYDRATED });
      t.router.navigate('/tasks');
      await t
        .last('tasks')
        .reject(
          new Response('nope', { status: 401, statusText: 'Unauthorized' })
        );
      expect(t.router.state.errors).toEqual({
        tasks: new RouteErrorResponse(401, 'Unauthorized'),
      });
    });

    it('re-runs loaders on post-error navigations', async () => {
      const t = createTestRouter({ routes: TASK_ROUTES, ...HYDRATED });
      t.router.navigate('/tasks');
      await t.last('tasks').reject(new Error('Kaboom!'));
      t.router.navigate('/');
      // The index lost nothing, but the root reloads as the URL is new
      expect(t.count('index')).toBe(1);
    });
  });

  describe('interruptions', () => {
    // RFC-0018, ticket 12: an interrupted navigation never commits its data
    it('never commits the data of an interrupted navigation', async () => {
      const t = createTestRouter({ routes: TASK_ROUTES, ...HYDRATED });
      const states: unknown[] = [];
      t.router.subscribe((state) => states.push(state.loaderData));

      t.router.navigate('/tasks');
      t.router.navigate('/tasks/1');
      // The first navigation answers first, after it was interrupted
      await t.last('tasks').resolve('TASKS (stale)');
      expect(t.router.state.location.pathname).toBe('/');
      await t.last('tasksId').resolve('TASK 1');

      expect(t.router.state.location.pathname).toBe('/tasks/1');
      expect(t.router.state.loaderData).toEqual({
        root: 'ROOT',
        tasksId: 'TASK 1',
      });
      expect(JSON.stringify(states)).not.toContain('stale');
    });

    it('never commits the error of an interrupted navigation', async () => {
      const t = createTestRouter({ routes: TASK_ROUTES, ...HYDRATED });
      t.router.navigate('/tasks');
      t.router.navigate('/tasks/1');
      await t.last('tasks').reject(new Error('stale'));
      await t.last('tasksId').resolve('TASK 1');
      expect(t.router.state.errors).toBe(null);
    });

    it('never follows the redirect of an interrupted navigation', async () => {
      const t = createTestRouter({ routes: TASK_ROUTES, ...HYDRATED });
      t.router.navigate('/tasks');
      t.router.navigate('/tasks/1');
      await t.last('tasks').resolve(redirect('/no-loader'));
      await t.last('tasksId').resolve('TASK 1');
      expect(t.router.state.location.pathname).toBe('/tasks/1');
    });

    it('aborts previous load when interrupted by a back navigation', async () => {
      const t = createTestRouter({ routes: TASK_ROUTES, ...HYDRATED });
      await t.router.navigate('/no-loader');
      t.router.navigate('/tasks');
      t.router.navigate(-1);
      expect(t.last('tasks').signal.aborted).toBe(true);
      // Back to "/", whose index lost its data when it was left
      expect(t.router.state.navigation.location?.pathname).toBe('/');
      await t.last('index').resolve('INDEX');
      expect(t.router.state.location.pathname).toBe('/');
    });
  });

  describe('redirects', () => {
    const REDIRECT_ROUTES: TestRoute[] = [
      {
        id: 'root',
        path: '/',
        children: [
          {
            id: 'parent',
            path: 'parent',
            loader: true,
            children: [
              { id: 'index', index: true, loader: true },
              { id: 'child', path: 'child', loader: true },
            ],
          },
          { id: 'other', path: 'other', loader: true },
          { id: 'plain', path: 'plain' },
        ],
      },
    ];

    it('redirects from loaders (throw)', async () => {
      const t = createTestRouter({ routes: TASK_ROUTES, ...HYDRATED });
      t.router.navigate('/tasks');
      await t.last('tasks').reject(redirect('/tasks/1'));
      expect(t.router.state.navigation.state).toBe('loading');
      expect(t.router.state.navigation.location?.pathname).toBe('/tasks/1');
      await t.last('tasksId').resolve('TASK 1');
      expect(t.router.state).toMatchObject({
        historyAction: 'PUSH',
        location: { pathname: '/tasks/1' },
        navigation: IDLE_NAVIGATION,
        loaderData: { root: 'ROOT', tasksId: 'TASK 1' },
      });
      expect(t.history.location.pathname).toBe('/tasks/1');
      // The redirecting location never entered the history
      const back = t.router.navigate(-1);
      await t.last('index').resolve('INDEX');
      await back;
      expect(t.router.state.location.pathname).toBe('/');
    });

    it('redirects from loaders (return)', async () => {
      const t = createTestRouter({ routes: TASK_ROUTES, ...HYDRATED });
      t.router.navigate('/tasks');
      await t.last('tasks').resolve(redirect('/no-loader'));
      expect(t.router.state.location.pathname).toBe('/no-loader');
    });

    it('replaces when the navigation replaces', async () => {
      const t = createTestRouter({ routes: REDIRECT_ROUTES });
      await t.router.navigate('/plain');
      t.router.navigate('/other', { replace: true });
      await t.last('other').resolve(redirect('/plain?again'));
      expect(t.router.state).toMatchObject({
        historyAction: 'REPLACE',
        location: { pathname: '/plain', search: '?again' },
      });
      await t.router.navigate(-1);
      expect(t.router.state.location.pathname).toBe('/');
    });

    it('supports relative routing in redirects (from parent navigation loader)', async () => {
      const t = createTestRouter({ routes: REDIRECT_ROUTES });
      t.router.navigate('/parent/child');
      await t.last('parent').resolve(redirect('../plain'));
      await t.last('child').resolve('CHILD');
      expect(t.router.state.location.pathname).toBe('/plain');
    });

    it('supports relative routing in redirects (from child navigation loader)', async () => {
      const t = createTestRouter({ routes: REDIRECT_ROUTES });
      t.router.navigate('/parent/child');
      await t.last('parent').resolve('PARENT');
      await t.last('child').resolve(redirect('..'));
      // "/parent": its parent loader ran, its index loads
      expect(t.router.state.navigation.location?.pathname).toBe('/parent');
      expect(t.count('index')).toBe(1);
    });

    it('supports relative routing in redirects (from index navigation loader)', async () => {
      const t = createTestRouter({ routes: REDIRECT_ROUTES });
      t.router.navigate('/parent');
      await t.last('parent').resolve('PARENT');
      await t.last('index').resolve(redirect('child'));
      expect(t.router.state.navigation.location?.pathname).toBe(
        '/parent/child'
      );
      await t.last('parent').resolve('PARENT');
      await t.last('child').resolve('CHILD');
      expect(t.router.state.location.pathname).toBe('/parent/child');
    });

    it('supports . redirects', async () => {
      const t = createTestRouter({ routes: REDIRECT_ROUTES });
      t.router.navigate('/parent');
      await t.last('parent').resolve(redirect('.?reloaded'));
      await t.last('index').resolve('INDEX');
      expect(t.router.state.navigation.location).toMatchObject({
        pathname: '/parent',
        search: '?reloaded',
      });
    });

    it('preserves query and hash in redirects', async () => {
      const t = createTestRouter({ routes: REDIRECT_ROUTES });
      t.router.navigate('/other');
      await t.last('other').resolve(redirect('/plain?key=value#hash'));
      expect(t.router.state.location).toMatchObject({
        pathname: '/plain',
        search: '?key=value',
        hash: '#hash',
      });
    });

    it('takes a path starting with "/" as it is, base path included', async () => {
      const t = createTestRouter({
        routes: REDIRECT_ROUTES,
        basename: '/base',
        initialEntries: ['/base'],
      });
      t.router.navigate('/other');
      await t.last('other').resolve(redirect('/base/plain'));
      expect(t.router.state.location.pathname).toBe('/base/plain');
    });

    it('applies the base path to relative redirects', async () => {
      const t = createTestRouter({
        routes: REDIRECT_ROUTES,
        basename: '/base',
        initialEntries: ['/base'],
      });
      t.router.navigate('/other');
      await t.last('other').resolve(redirect('../plain'));
      expect(t.router.state.location.pathname).toBe('/base/plain');
    });

    it('loads a document for a path outside the base path', async () => {
      const window = fakeWindow();
      const t = createTestRouter({
        routes: REDIRECT_ROUTES,
        basename: '/base',
        initialEntries: ['/base'],
        window,
      });
      t.router.navigate('/other');
      await t.last('other').resolve(redirect('/elsewhere'));
      expect(window.location.assign).toHaveBeenCalledWith(
        'http://localhost/elsewhere'
      );
      expect(t.router.state.location.pathname).toBe('/base');
    });

    it('processes external redirects if window is present (push)', async () => {
      const window = fakeWindow();
      const t = createTestRouter({ routes: REDIRECT_ROUTES, window });
      t.router.navigate('/other');
      await t.last('other').resolve(redirect('http://remix.run/blog'));
      expect(window.location.assign).toHaveBeenCalledWith(
        'http://remix.run/blog'
      );
      expect(window.location.replace).not.toHaveBeenCalled();
    });

    it('processes external redirects if window is present (replace)', async () => {
      const window = fakeWindow();
      const t = createTestRouter({ routes: REDIRECT_ROUTES, window });
      t.router.navigate('/other', { replace: true });
      await t.last('other').resolve(redirect('http://remix.run/blog'));
      expect(window.location.replace).toHaveBeenCalledWith(
        'http://remix.run/blog'
      );
      expect(window.location.assign).not.toHaveBeenCalled();
    });

    it('processes redirects with document reload if asked (assign)', async () => {
      const window = fakeWindow();
      const t = createTestRouter({ routes: REDIRECT_ROUTES, window });
      t.router.navigate('/other');
      const response = redirect('/plain');
      response.headers.set('X-Rasengan-Reload', '1');
      await t.last('other').resolve(response);
      expect(window.location.assign).toHaveBeenCalledWith(
        'http://localhost/plain'
      );
    });

    it('properly handles same-origin absolute URLs', async () => {
      const window = fakeWindow();
      const t = createTestRouter({ routes: REDIRECT_ROUTES, window });
      t.router.navigate('/other');
      await t.last('other').resolve(redirect('http://localhost/plain?a=1#b'));
      expect(window.location.assign).not.toHaveBeenCalled();
      expect(t.router.state.location).toMatchObject({
        pathname: '/plain',
        search: '?a=1',
        hash: '#b',
      });
    });

    it("treats same-origin absolute URLs as external if they don't match the basename", async () => {
      const window = fakeWindow();
      const t = createTestRouter({
        routes: REDIRECT_ROUTES,
        basename: '/base',
        initialEntries: ['/base'],
        window,
      });
      t.router.navigate('/other');
      await t.last('other').resolve(redirect('http://localhost/elsewhere'));
      expect(window.location.assign).toHaveBeenCalledWith(
        'http://localhost/elsewhere'
      );
    });

    it.each([
      'javascript:alert(1)',
      'data:text/html,hi',
      '//evil.com/x',
      '/\\evil.com',
    ])(
      'refuses the redirect to %s, as an error of the route',
      async (location) => {
        const window = fakeWindow();
        const t = createTestRouter({
          routes: [
            {
              id: 'root',
              path: '/',
              hasErrorBoundary: true,
              children: [{ id: 'other', path: 'other', loader: true }],
            },
          ],
          window,
        });
        t.router.navigate('/other');
        await t
          .last('other')
          .resolve(
            new Response(null, { status: 302, headers: { Location: location } })
          );
        expect(window.location.assign).not.toHaveBeenCalled();
        expect(t.router.state.location.pathname).toBe('/other');
        expect(String(t.router.state.errors?.root)).toContain(
          'Refused redirect'
        );
      }
    );

    it('does not treat 300 or 304 as redirects', async () => {
      const t = createTestRouter({ routes: REDIRECT_ROUTES });
      t.router.navigate('/other');
      const response = new Response(null, {
        status: 304,
        headers: { Location: '/plain' },
      });
      await t.last('other').resolve(response);
      expect(t.router.state.location.pathname).toBe('/other');
    });

    it('handles redirects returned from revalidations', async () => {
      const t = createTestRouter({
        routes: TASK_ROUTES,
        initialEntries: ['/tasks'],
        hydrationData: {
          loaderData: { root: 'ROOT', tasks: 'TASKS' },
          errors: null,
        },
      });
      const revalidation = t.router.revalidate();
      await t.last('root').resolve('ROOT*');
      await t.last('tasks').resolve(redirect('/no-loader'));
      // The revalidation goes on through the redirect: the root reloads
      await t.last('root').resolve('ROOT**');
      await revalidation;
      expect(t.router.state).toMatchObject({
        location: { pathname: '/no-loader' },
        historyAction: 'PUSH',
        revalidation: 'idle',
      });
    });
  });

  describe('router.revalidate', () => {
    it('handles uninterrupted revalidation in an idle state (from POP)', async () => {
      const t = createTestRouter({ routes: TASK_ROUTES, ...HYDRATED });
      const key = t.router.state.location.key;
      const revalidation = t.router.revalidate();
      expect(t.router.state).toMatchObject({
        historyAction: 'POP',
        navigation: IDLE_NAVIGATION,
        revalidation: 'loading',
      });
      await t.last('root').resolve('ROOT*');
      await t.last('index').resolve('INDEX*');
      await revalidation;
      expect(t.router.state).toMatchObject({
        historyAction: 'POP',
        location: { pathname: '/', key },
        navigation: IDLE_NAVIGATION,
        revalidation: 'idle',
        loaderData: { root: 'ROOT*', index: 'INDEX*' },
        restoreScrollPosition: false,
      });
      expect(t.history.action).toBe('POP');
    });

    it('handles uninterrupted revalidation in an idle state (from PUSH)', async () => {
      const t = createTestRouter({ routes: TASK_ROUTES, ...HYDRATED });
      t.router.navigate('/tasks');
      await t.last('tasks').resolve('TASKS');
      const length = t.history.index;

      const revalidation = t.router.revalidate();
      await t.last('root').resolve('ROOT*');
      await t.last('tasks').resolve('TASKS*');
      await revalidation;
      expect(t.router.state).toMatchObject({
        historyAction: 'PUSH',
        location: { pathname: '/tasks' },
        loaderData: { root: 'ROOT*', tasks: 'TASKS*' },
      });
      // The history did not move
      expect(t.history.index).toBe(length);
    });

    it('handles revalidation when a hash is present', async () => {
      const t = createTestRouter({
        routes: TASK_ROUTES,
        initialEntries: ['/#hash'],
        ...HYDRATED,
      });
      t.router.revalidate();
      expect(t.count('root')).toBe(1);
      expect(t.count('index')).toBe(1);
    });

    it('reloads only the given routes', async () => {
      const t = createTestRouter({ routes: TASK_ROUTES, ...HYDRATED });
      const revalidation = t.router.revalidate({ routes: ['index'] });
      expect(t.count('root')).toBe(0);
      expect(t.count('index')).toBe(1);
      await t.last('index').resolve('INDEX*');
      await revalidation;
      expect(t.router.state.loaderData).toEqual({
        root: 'ROOT',
        index: 'INDEX*',
      });
    });

    it('leverages shouldRevalidate on revalidation routes', async () => {
      const shouldRevalidate = vi.fn(
        ({ defaultShouldRevalidate }: ShouldRevalidateFunctionArgs) =>
          defaultShouldRevalidate && false
      );
      const t = createTestRouter({
        routes: [
          {
            id: 'root',
            path: '/',
            loader: true,
            shouldRevalidate,
            children: [{ id: 'index', index: true, loader: true }],
          },
        ],
        ...HYDRATED,
      });
      t.router.revalidate();
      expect(shouldRevalidate).toHaveBeenCalledWith(
        expect.objectContaining({ defaultShouldRevalidate: true })
      );
      expect(t.count('root')).toBe(0);
      expect(t.count('index')).toBe(1);
    });

    it('handles revalidation interrupted by a navigation', async () => {
      const t = createTestRouter({ routes: TASK_ROUTES, ...HYDRATED });
      t.router.revalidate();
      const staleRoot = t.last('root');
      t.router.navigate('/tasks');
      expect(staleRoot.signal.aborted).toBe(true);
      expect(t.router.state.navigation.state).toBe('loading');

      // The revalidation goes on in the navigation: the root reloads
      await staleRoot.resolve('ROOT (stale)');
      await t.last('root').resolve('ROOT*');
      await t.last('tasks').resolve('TASKS');
      expect(t.router.state).toMatchObject({
        location: { pathname: '/tasks' },
        navigation: IDLE_NAVIGATION,
        revalidation: 'idle',
      });
      expect(t.router.state.loaderData).toEqual({
        root: 'ROOT*',
        tasks: 'TASKS',
      });
    });

    it('handles navigation interrupted by a revalidation', async () => {
      const t = createTestRouter({ routes: TASK_ROUTES, ...HYDRATED });
      t.router.navigate('/tasks');
      const firstTasks = t.last('tasks');
      const revalidation = t.router.revalidate();
      expect(firstTasks.signal.aborted).toBe(true);
      expect(t.router.state.navigation.location?.pathname).toBe('/tasks');
      expect(t.router.state.revalidation).toBe('loading');

      // Every route of the destination reloads
      await t.last('root').resolve('ROOT*');
      await t.last('tasks').resolve('TASKS*');
      await revalidation;
      expect(t.router.state).toMatchObject({
        historyAction: 'PUSH',
        location: { pathname: '/tasks' },
        navigation: IDLE_NAVIGATION,
        revalidation: 'idle',
        loaderData: { root: 'ROOT*', tasks: 'TASKS*' },
      });
      expect(t.history.location.pathname).toBe('/tasks');
    });

    it('handles errors from revalidations', async () => {
      const t = createTestRouter({ routes: TASK_ROUTES, ...HYDRATED });
      t.router.revalidate();
      await t.last('root').resolve('ROOT*');
      await t.last('index').reject(new Error('Kaboom!'));
      expect(t.router.state).toMatchObject({
        revalidation: 'idle',
        errors: { root: new Error('Kaboom!') },
        loaderData: { root: 'ROOT*' },
      });
    });

    it('exposes a revalidation promise across navigations', async () => {
      const t = createTestRouter({ routes: TASK_ROUTES, ...HYDRATED });
      let done = false;
      t.router.revalidate().then(() => (done = true));
      t.router.navigate('/tasks');
      await tick();
      expect(done).toBe(false);
      await t.last('root').resolve('ROOT*');
      await t.last('tasks').resolve('TASKS');
      expect(done).toBe(true);
    });
  });

  describe('hydration', () => {
    it('marks as initialized immediately when no loaders are present', () => {
      const t = createTestRouter({
        routes: [{ id: 'root', path: '/' }],
      });
      expect(t.router.state.initialized).toBe(true);
    });

    it('hydrates initial data', () => {
      const t = createTestRouter({ routes: TASK_ROUTES, ...HYDRATED });
      expect(t.router.state).toMatchObject({
        initialized: true,
        loaderData: { root: 'ROOT', index: 'INDEX' },
      });
      expect(t.count('root') + t.count('index')).toBe(0);
    });

    it('kicks off initial data load if no hydration data is provided', async () => {
      const t = createTestRouter({ routes: TASK_ROUTES });
      expect(t.router.state).toMatchObject({
        initialized: false,
        // The first load is not a navigation
        navigation: IDLE_NAVIGATION,
        loaderData: {},
      });
      await t.last('root').resolve('ROOT');
      await t.last('index').resolve('INDEX');
      expect(t.router.state).toMatchObject({
        historyAction: 'POP',
        initialized: true,
        loaderData: { root: 'ROOT', index: 'INDEX' },
      });
    });

    it('loads only the routes whose data is missing', async () => {
      const t = createTestRouter({
        routes: TASK_ROUTES,
        hydrationData: { loaderData: { root: 'ROOT' }, errors: null },
      });
      expect(t.router.state.initialized).toBe(false);
      expect(t.count('root')).toBe(0);
      await t.last('index').resolve('INDEX');
      expect(t.router.state).toMatchObject({
        initialized: true,
        loaderData: { root: 'ROOT', index: 'INDEX' },
      });
    });

    it('runs a loader that asks to on hydration', async () => {
      const t = createTestRouter({
        routes: [
          {
            id: 'root',
            path: '/',
            loader: true,
            hydrate: true,
          },
        ],
        hydrationData: { loaderData: { root: 'SERVER' }, errors: null },
      });
      expect(t.router.state.initialized).toBe(false);
      await t.last('root').resolve('CLIENT');
      expect(t.router.state.loaderData).toEqual({ root: 'CLIENT' });
    });

    it('does not load below a boundary the server filled', () => {
      const t = createTestRouter({
        routes: TASK_ROUTES,
        initialEntries: ['/tasks'],
        hydrationData: {
          loaderData: { root: 'ROOT' },
          errors: { tasks: new Error('SSR') },
        },
      });
      expect(t.router.state.initialized).toBe(true);
      expect(t.count('tasks')).toBe(0);
    });

    it('keeps the errors of the server while hydrating', async () => {
      const t = createTestRouter({
        routes: [
          {
            id: 'root',
            path: '/',
            loader: true,
            hasErrorBoundary: true,
            children: [
              { id: 'a', path: 'a', loader: true, hasErrorBoundary: true },
            ],
          },
        ],
        initialEntries: ['/a'],
        hydrationData: { loaderData: {}, errors: { a: new Error('SSR') } },
      });
      await t.last('root').resolve('ROOT');
      expect(t.router.state.errors).toEqual({ a: new Error('SSR') });
      expect(t.router.state.loaderData).toEqual({ root: 'ROOT' });
    });

    it('handles interruptions of initial data load', async () => {
      const t = createTestRouter({ routes: TASK_ROUTES });
      const firstRoot = t.last('root');
      t.router.navigate('/tasks');
      expect(firstRoot.signal.aborted).toBe(true);
      expect(t.router.state.initialized).toBe(false);
      await t.last('root').resolve('ROOT');
      await t.last('tasks').resolve('TASKS');
      expect(t.router.state).toMatchObject({
        initialized: true,
        location: { pathname: '/tasks' },
        loaderData: { root: 'ROOT', tasks: 'TASKS' },
      });
    });

    it('handles errors in initial data load', async () => {
      const t = createTestRouter({ routes: TASK_ROUTES });
      await t.last('root').resolve('ROOT');
      await t.last('index').reject(new Error('Kaboom!'));
      expect(t.router.state).toMatchObject({
        initialized: true,
        errors: { root: new Error('Kaboom!') },
      });
    });

    it('loads the lazy routes of the first page before deciding what to load', async () => {
      const lazy = createDeferred<Record<string, unknown>>();
      const t = createTestRouter({
        routes: [{ id: 'root', path: '/', lazy: () => lazy.promise }],
        hydrationData: { loaderData: { root: 'SERVER' }, errors: null },
      });
      expect(t.router.state.initialized).toBe(false);
      const loader = vi.fn(() => 'CLIENT');
      lazy.resolve({ loader, Component: 'Root' });
      await tick();
      // The server gave the data: the loader does not run
      expect(loader).not.toHaveBeenCalled();
      expect(t.router.state).toMatchObject({
        initialized: true,
        loaderData: { root: 'SERVER' },
      });
      expect(t.router.routes[0]).toMatchObject({ Component: 'Root' });
      expect(t.router.routes[0]!.lazy).toBeUndefined();
    });
  });

  describe('lazy routes', () => {
    it('loads the route when first matched, then runs its loader', async () => {
      const lazy = vi.fn(async () => ({
        loader: () => 'LAZY DATA',
        Component: 'Lazy',
      }));
      const t = createTestRouter({
        routes: [
          { id: 'root', path: '/' },
          { id: 'lazy', path: '/lazy', lazy },
        ],
      });
      await t.router.navigate('/lazy');
      expect(t.router.state.loaderData).toEqual({ lazy: 'LAZY DATA' });
      expect(t.router.state.matches[0]!.route).toMatchObject({
        Component: 'Lazy',
      });

      await t.router.navigate('/');
      await t.router.navigate('/lazy');
      expect(lazy).toHaveBeenCalledTimes(1);
    });

    it('does not change the routes given', async () => {
      const routes = [
        { id: 'root', path: '/' },
        { id: 'lazy', path: '/lazy', lazy: async () => ({ Component: 'X' }) },
      ];
      const t = createTestRouter({ routes });
      await t.router.navigate('/lazy');
      expect(routes[1]).not.toHaveProperty('Component');
      expect(t.router.state.loaderData).toEqual({});
    });

    it('ignores the tree properties of a lazy route', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const t = createTestRouter({
        routes: [
          { id: 'root', path: '/' },
          { id: 'lazy', path: '/lazy', lazy: async () => ({ path: '/x' }) },
        ],
      });
      await t.router.navigate('/lazy');
      expect(t.router.routes[1]!.path).toBe('/lazy');
      expect(warn).toHaveBeenCalled();
      warn.mockRestore();
    });

    it('gives a failed module load to the error boundary', async () => {
      const t = createTestRouter({
        routes: [
          {
            id: 'root',
            path: '/',
            hasErrorBoundary: true,
            children: [
              {
                id: 'lazy',
                path: 'lazy',
                lazy: () => Promise.reject(new Error('chunk failed')),
              },
            ],
          },
        ],
      });
      await t.router.navigate('/lazy');
      expect(t.router.state.errors).toEqual({
        root: new Error('chunk failed'),
      });
    });
  });

  describe('mapRouteProperties', () => {
    it('applies to every route, and again once a lazy route is loaded', async () => {
      const t = createTestRouter({
        routes: [
          {
            id: 'root',
            path: '/',
            children: [
              {
                id: 'lazy',
                path: 'lazy',
                lazy: async () => ({ boundary: 'yes' }),
              },
              { id: 'boom', path: 'boom', loader: true },
            ],
          },
        ],
        mapRouteProperties: (route) =>
          (route as { boundary?: string }).boundary
            ? { hasErrorBoundary: true }
            : { hasErrorBoundary: false },
      });
      expect(t.router.routes[0]!.hasErrorBoundary).toBe(false);
      await t.router.navigate('/lazy');
      expect(t.router.routes[0]!.children![0]!.hasErrorBoundary).toBe(true);
    });
  });

  describe('router.createHref', () => {
    it('gives the href of a destination', () => {
      const t = createTestRouter({ routes: TASK_ROUTES, ...HYDRATED });
      expect(t.router.createHref('/tasks?a=1#b')).toBe('/tasks?a=1#b');
      expect(t.router.createHref({ pathname: '/tasks', search: '?x' })).toBe(
        '/tasks?x'
      );
    });
  });

  describe('router.prefetch', () => {
    const serverLoader = markServerLoader(() => null);

    function prefetchSetup() {
      return createTestRouter({
        routes: [
          {
            id: 'root',
            path: '/',
            loader: serverLoader,
            children: [
              { id: 'home', index: true },
              {
                id: 'users',
                path: 'users',
                lazy: async () => ({ loader: serverLoader }),
              },
              { id: 'browser', path: 'browser', loader: () => 'B' },
              { id: 'static', path: 'static' },
            ],
          },
        ],
        hydrationData: { loaderData: { root: 'ROOT' }, errors: null },
      });
    }

    it('loads the lazy routes and gives the URL of the data request', async () => {
      const t = prefetchSetup();
      expect(await t.router.prefetch('/users')).toBe(
        'http://localhost/users.data?_routes=users'
      );
      expect(t.router.routes[0]!.children![1]!.lazy).toBeUndefined();
      // Nothing navigated
      expect(t.router.state.location.pathname).toBe('/');
    });

    it('asks for every route when every route loads from the server', async () => {
      const t = prefetchSetup();
      expect(await t.router.prefetch('/users?q=1')).toBe(
        'http://localhost/users.data?q=1'
      );
    });

    it('gives null when no server loader would run', async () => {
      const t = prefetchSetup();
      expect(await t.router.prefetch('/browser')).toBe(null);
      expect(await t.router.prefetch('/static')).toBe(null);
    });

    it('resolves a relative destination from a route', async () => {
      const t = prefetchSetup();
      expect(await t.router.prefetch('users', { fromRouteId: 'root' })).toBe(
        'http://localhost/users.data?_routes=users'
      );
    });

    it('prepares nothing for another site or a missing route', async () => {
      const t = prefetchSetup();
      expect(await t.router.prefetch('https://example.com/x')).toBe(null);
      const missing = createTestRouter({
        routes: [{ id: 'only', path: '/only' }],
        initialEntries: ['/only'],
      });
      expect(await missing.router.prefetch('/nothing')).toBe(null);
    });
  });

  describe('scroll restoration', () => {
    it('restores scroll on navigations', async () => {
      const t = createTestRouter({ routes: TASK_ROUTES, ...HYDRATED });
      const positions: Record<string, number> = {};
      let y = 0;
      t.router.enableScrollRestoration(positions, () => y);
      expect(t.router.state.restoreScrollPosition).toBe(false);

      const indexKey = t.router.state.location.key;
      y = 100;
      await t.router.navigate('/no-loader');
      expect(positions[indexKey]).toBe(100);
      // A new location: nothing saved
      expect(t.router.state.restoreScrollPosition).toBe(null);

      y = 200;
      t.router.navigate(-1);
      await t.last('index').resolve('INDEX');
      expect(t.router.state.restoreScrollPosition).toBe(100);
    });

    it('restores scroll using custom key', async () => {
      const t = createTestRouter({ routes: TASK_ROUTES, ...HYDRATED });
      const positions: Record<string, number> = { '/no-loader': 50 };
      t.router.enableScrollRestoration(
        positions,
        () => 25,
        (location) => location.pathname
      );
      await t.router.navigate('/no-loader');
      expect(positions['/']).toBe(25);
      expect(t.router.state.restoreScrollPosition).toBe(50);
    });

    it('does not restore scroll on revalidation', async () => {
      const t = createTestRouter({ routes: TASK_ROUTES, ...HYDRATED });
      const positions: Record<string, number> = {};
      t.router.enableScrollRestoration(positions, () => 10);
      t.router.revalidate();
      await t.last('root').resolve('ROOT*');
      await t.last('index').resolve('INDEX*');
      expect(t.router.state.restoreScrollPosition).toBe(false);
    });

    it('resets on navigations, unless asked not to', async () => {
      const t = createTestRouter({ routes: TASK_ROUTES, ...HYDRATED });
      await t.router.navigate('/no-loader');
      expect(t.router.state.preventScrollReset).toBe(false);
      const navigation = t.router.navigate('/', { preventScrollReset: true });
      await t.last('index').resolve('INDEX');
      await navigation;
      expect(t.router.state.preventScrollReset).toBe(true);
    });

    it('prevents scroll reset on navigations that redirect', async () => {
      const t = createTestRouter({ routes: TASK_ROUTES, ...HYDRATED });
      t.router.navigate('/tasks', { preventScrollReset: true });
      await t.last('tasks').resolve(redirect('/no-loader'));
      expect(t.router.state).toMatchObject({
        location: { pathname: '/no-loader' },
        preventScrollReset: true,
      });
    });

    it('stops saving positions when disabled', async () => {
      const t = createTestRouter({ routes: TASK_ROUTES, ...HYDRATED });
      const positions: Record<string, number> = {};
      const disable = t.router.enableScrollRestoration(positions, () => 5);
      disable();
      await t.router.navigate('/no-loader');
      expect(positions).toEqual({});
    });
  });

  describe('navigation blocking', () => {
    function blockingSetup() {
      const t = createTestRouter({
        routes: [
          { id: 'index', path: '/' },
          { id: 'about', path: '/about' },
          { id: 'contact', path: '/contact' },
        ],
      });
      return t;
    }

    it("initializes an 'unblocked' blocker", () => {
      const t = blockingSetup();
      expect(t.router.getBlocker('KEY', () => true)).toBe(IDLE_BLOCKER);
    });

    describe.each([
      ['push', false],
      ['replace', true],
    ] as const)('on history %s', (_, replace) => {
      it('navigates when the blocker returns false', async () => {
        const t = blockingSetup();
        t.router.getBlocker('KEY', () => false);
        await t.router.navigate('/about', { replace });
        expect(t.router.state.location.pathname).toBe('/about');
        expect(t.router.getBlocker('KEY', () => false)).toBe(IDLE_BLOCKER);
      });

      it('does not navigate when the blocker returns true', async () => {
        const t = blockingSetup();
        const fn = vi.fn(() => true);
        t.router.getBlocker('KEY', fn);
        await t.router.navigate('/about', { replace });
        expect(t.router.state.location.pathname).toBe('/');
        expect(fn).toHaveBeenCalledWith({
          currentLocation: expect.objectContaining({ pathname: '/' }),
          nextLocation: expect.objectContaining({ pathname: '/about' }),
          historyAction: replace ? 'REPLACE' : 'PUSH',
        });
        expect(t.router.getBlocker('KEY', fn)).toMatchObject({
          state: 'blocked',
          location: { pathname: '/about' },
          proceed: expect.any(Function),
          reset: expect.any(Function),
        });
      });

      it('navigates after proceeding', async () => {
        const t = blockingSetup();
        const fn = () => true;
        t.router.getBlocker('KEY', fn);
        await t.router.navigate('/about', { replace });
        const states: string[] = [];
        t.router.subscribe((s) => states.push(s.blockers.get('KEY')!.state));

        t.router.getBlocker('KEY', fn).proceed!();
        await tick();
        expect(states).toEqual(['proceeding', 'unblocked']);
        expect(t.router.state.location.pathname).toBe('/about');
        expect(t.router.state.historyAction).toBe(replace ? 'REPLACE' : 'PUSH');
        expect(t.history.index).toBe(replace ? 0 : 1);
      });

      it('stays at current location after resetting', async () => {
        const t = blockingSetup();
        const fn = () => true;
        t.router.getBlocker('KEY', fn);
        await t.router.navigate('/about', { replace });
        t.router.getBlocker('KEY', fn).reset!();
        expect(t.router.getBlocker('KEY', fn)).toBe(IDLE_BLOCKER);
        expect(t.router.state.location.pathname).toBe('/');
      });
    });

    it('preserves a blocked blocker through a revalidation', async () => {
      const t = createTestRouter({ routes: TASK_ROUTES, ...HYDRATED });
      const fn = () => true;
      t.router.getBlocker('KEY', fn);
      await t.router.navigate('/no-loader');
      t.router.revalidate();
      await t.last('root').resolve('ROOT*');
      await t.last('index').resolve('INDEX*');
      expect(t.router.getBlocker('KEY', fn).state).toBe('blocked');
    });

    it('does not block back and forward navigations', async () => {
      const t = blockingSetup();
      await t.router.navigate('/about');
      t.router.getBlocker('KEY', () => true);
      await t.router.navigate(-1);
      expect(t.router.state.location.pathname).toBe('/');
    });

    it('drops a deleted blocker', async () => {
      const t = blockingSetup();
      t.router.getBlocker('KEY', () => true);
      t.router.deleteBlocker('KEY');
      await t.router.navigate('/about');
      expect(t.router.state.location.pathname).toBe('/about');
    });
  });

  describe('with the data strategy of the data protocol', () => {
    function dataResponse(value: unknown, status = 200) {
      return new Response(encode(value), {
        status,
        headers: {
          [DATA_MARKER_HEADER]: 'yes',
          'Content-Type': 'text/x-script',
        },
      });
    }

    function serverSetup(fetch: typeof globalThis.fetch, window?: Window) {
      const serverLoader = markServerLoader(() => {
        throw new Error('runs on the server');
      });
      return createTestRouter({
        routes: [
          {
            id: 'root',
            path: '/',
            loader: serverLoader,
            hasErrorBoundary: true,
            children: [
              { id: 'page', path: 'page', loader: serverLoader },
              { id: 'browser', path: 'browser', loader: () => 'IN BROWSER' },
            ],
          },
        ],
        hydrationData: { loaderData: { root: 'ROOT' }, errors: null },
        dataStrategy: createDataStrategy({ fetch }),
        window,
      });
    }

    it('loads server loaders through one data request', async () => {
      const fetch = vi.fn(async () => dataResponse({ page: { data: 'PAGE' } }));
      const t = serverSetup(fetch as typeof globalThis.fetch);
      await t.router.navigate('/page');
      expect(fetch).toHaveBeenCalledTimes(1);
      expect(String((fetch.mock.calls[0] as unknown[])[0])).toBe(
        'http://localhost/page.data?_routes=page'
      );
      expect(t.router.state.loaderData).toEqual({ root: 'ROOT', page: 'PAGE' });
    });

    it('runs browser loaders in the browser', async () => {
      const fetch = vi.fn();
      const t = serverSetup(fetch as typeof globalThis.fetch);
      await t.router.navigate('/browser');
      expect(fetch).not.toHaveBeenCalled();
      expect(t.router.state.loaderData).toEqual({
        root: 'ROOT',
        browser: 'IN BROWSER',
      });
    });

    it('places a server error on the nearest boundary', async () => {
      const fetch = vi.fn(async () =>
        dataResponse({
          page: { error: new RouteErrorResponse(404, 'Not Found') },
        })
      );
      const t = serverSetup(fetch as typeof globalThis.fetch);
      await t.router.navigate('/page');
      expect(t.router.state.errors).toEqual({
        root: new RouteErrorResponse(404, 'Not Found'),
      });
    });

    it('follows a redirect of the server, with its replace flag', async () => {
      const fetch = vi.fn(async () =>
        dataResponse(
          { redirect: '/browser', status: 302, replace: true, reload: false },
          202
        )
      );
      const t = serverSetup(fetch as typeof globalThis.fetch);
      await t.router.navigate('/page');
      await tick();
      expect(t.router.state).toMatchObject({
        location: { pathname: '/browser' },
        historyAction: 'REPLACE',
      });
    });

    it('loads a document when the server asks', async () => {
      const window = fakeWindow();
      const fetch = vi.fn(async () =>
        dataResponse(
          { redirect: '/browser', status: 302, replace: false, reload: true },
          202
        )
      );
      const t = serverSetup(fetch as typeof globalThis.fetch, window);
      await t.router.navigate('/page');
      expect(window.location.assign).toHaveBeenCalledWith(
        'http://localhost/browser'
      );
    });
  });
});
