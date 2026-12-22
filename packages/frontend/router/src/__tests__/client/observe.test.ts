// The observer of the browser engine (RFC-0019, ticket 09): what it hears of
// navigations and loaders.
import { describe, expect, it, vi } from 'vitest';
import { createMemoryHistory } from '../../client/history.js';
import {
  createRouter,
  type ClientRoute,
  type RouterEvent,
} from '../../client/router.js';
import {
  markServerLoader,
  type DataStrategyResult,
} from '../../client/data-strategy.js';
import { redirect } from '../../model/responses.js';

/** A loader that waits for the test to settle it. */
function deferredLoader() {
  let settle!: (value: unknown) => void;
  let fail!: (error: unknown) => void;
  const loader = vi.fn(
    () =>
      new Promise((resolve, reject) => {
        settle = resolve;
        fail = reject;
      })
  );
  return {
    loader,
    resolve: (value: unknown) => settle(value),
    reject: (error: unknown) => fail(error),
  };
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

/**
 * An engine started on `/`, its first page already loaded (as the server
 * gives it), and the events it reports.
 */
function start(
  routes: ClientRoute[],
  loaderData: Record<string, unknown> = {},
  options: { observe?: (event: RouterEvent) => void } = {}
) {
  const events: RouterEvent[] = [];
  const router = createRouter({
    routes,
    history: createMemoryHistory({ initialEntries: ['/'] }),
    hydrationData: { loaderData, errors: null },
    observe: options.observe ?? ((event) => events.push(event)),
  });
  return { router, events };
}

/** The events without their times, which change on each run. */
function plain(events: RouterEvent[]) {
  return events.map(({ time, ...event }) => {
    expect(typeof time).toBe('number');
    if ('duration' in event && event.duration !== undefined) {
      expect(event.duration).toBeGreaterThanOrEqual(0);
      const { duration, ...rest } = event;
      return rest;
    }
    return event;
  });
}

describe('observe', () => {
  it('reports a plain navigation: the loader in the browser, then the navigation', async () => {
    const page = deferredLoader();
    const { router, events } = start([
      {
        id: 'root',
        path: '/',
        children: [
          { id: 'home', index: true },
          { id: 'about', path: 'about', loader: page.loader },
        ],
      },
    ]);
    expect(events).toEqual([]);

    const done = router.navigate('/about');
    page.resolve({ title: 'About' });
    await done;

    expect(plain(events)).toEqual([
      { type: 'loader', routeId: 'about', runsOn: 'browser', outcome: 'data' },
      {
        type: 'navigation',
        from: '/',
        to: '/about',
        trigger: 'link',
        outcome: 'committed',
      },
    ]);
    const loader = events[0] as Extract<RouterEvent, { type: 'loader' }>;
    expect(loader.duration).toBeTypeOf('number');
  });

  it('reports a navigation another one interrupted, without its loaders', async () => {
    const slow = deferredLoader();
    const fast = deferredLoader();
    const { router, events } = start([
      {
        id: 'root',
        path: '/',
        children: [
          { id: 'home', index: true },
          { id: 'slow', path: 'slow', loader: slow.loader },
          { id: 'fast', path: 'fast', loader: fast.loader },
        ],
      },
    ]);

    void router.navigate('/slow');
    await tick();
    const done = router.navigate('/fast');
    fast.resolve('fast');
    await done;
    slow.resolve('late');
    await tick();

    expect(
      plain(events).map((event) =>
        event.type === 'navigation'
          ? `${event.to} ${event.outcome}`
          : event.type === 'loader'
            ? `${event.routeId} ${event.outcome}`
            : event.type
      )
    ).toEqual(['/slow interrupted', 'fast data', '/fast committed']);
  });

  it('reports a redirect: the loader that asked for it, then each navigation', async () => {
    const { router, events } = start([
      {
        id: 'root',
        path: '/',
        children: [
          { id: 'home', index: true },
          {
            id: 'old',
            path: 'old',
            loader: async () => {
              throw redirect('/new');
            },
          },
          { id: 'new', path: 'new', loader: async () => 'new' },
        ],
      },
    ]);

    await router.navigate('/old');
    await tick();

    expect(plain(events)).toEqual([
      {
        type: 'loader',
        routeId: 'old',
        runsOn: 'browser',
        outcome: 'redirect',
      },
      {
        type: 'navigation',
        from: '/',
        to: '/old',
        trigger: 'link',
        outcome: 'redirected',
      },
      { type: 'loader', routeId: 'new', runsOn: 'browser', outcome: 'data' },
      {
        type: 'navigation',
        from: '/',
        to: '/new',
        trigger: 'link',
        outcome: 'committed',
      },
    ]);
  });

  it('reports a revalidation, and a loader of the server without a duration', async () => {
    // Without a data strategy the engine calls the loader: it ran in the browser
    const server = markServerLoader(vi.fn(async () => 'fresh'));
    const browser = vi.fn(async () => 'fresh');
    const { router, events } = start(
      [
        {
          id: 'root',
          path: '/',
          loader: browser,
          children: [{ id: 'home', index: true, loader: server }],
        },
      ],
      { root: 'old', home: 'old' }
    );

    await router.revalidate();

    expect(plain(events)).toEqual([
      { type: 'loader', routeId: 'root', runsOn: 'browser', outcome: 'data' },
      { type: 'loader', routeId: 'home', runsOn: 'browser', outcome: 'data' },
      {
        type: 'navigation',
        from: '/',
        to: '/',
        trigger: 'revalidate',
        outcome: 'committed',
      },
    ]);
  });

  it('says a loader whose data comes from the server ran there', async () => {
    const server = markServerLoader(vi.fn(async () => 'never called'));
    const events: RouterEvent[] = [];
    const router = createRouter({
      routes: [
        {
          id: 'root',
          path: '/',
          children: [
            { id: 'home', index: true },
            { id: 'about', path: 'about', loader: server },
          ],
        },
      ],
      history: createMemoryHistory({ initialEntries: ['/'] }),
      hydrationData: { loaderData: {}, errors: null },
      // A data strategy that answers for the server, as `createDataStrategy()`
      dataStrategy: async ({ matches }) => {
        const results: Record<string, DataStrategyResult> = {};
        for (const match of matches) {
          if (!match.shouldCallHandler()) continue;
          results[match.route.id] = await match.resolve(
            async () => 'from the server'
          );
        }
        return results;
      },
      observe: (event) => events.push(event),
    });

    await router.navigate('/about');

    expect(events[0]).toMatchObject({
      type: 'loader',
      routeId: 'about',
      runsOn: 'server',
      outcome: 'data',
    });
    expect((events[0] as { duration?: number }).duration).toBeUndefined();
    expect(server).not.toHaveBeenCalled();
  });

  it('reports a failing loader, and a layout that keeps its data', async () => {
    const { router, events } = start(
      [
        {
          id: 'root',
          path: '/',
          loader: async () => 'layout',
          hasErrorBoundary: true,
          children: [
            { id: 'home', index: true },
            {
              id: 'broken',
              path: 'broken',
              loader: async () => {
                throw new Error('down');
              },
            },
          ],
        },
      ],
      { root: 'layout' }
    );

    await router.navigate('/broken');

    expect(plain(events)).toEqual([
      { type: 'loader', routeId: 'root', runsOn: 'browser', outcome: 'kept' },
      {
        type: 'loader',
        routeId: 'broken',
        runsOn: 'browser',
        outcome: 'error',
      },
      {
        type: 'navigation',
        from: '/',
        to: '/broken',
        trigger: 'link',
        outcome: 'committed',
      },
    ]);
    // Kept: the loader did not run, and has no duration
    expect((events[0] as { duration?: number }).duration).toBeUndefined();
  });

  it('reports the loaders the first load runs, without a navigation', async () => {
    // A single-page application: no data in the page, the loaders run here
    const events: RouterEvent[] = [];
    const router = createRouter({
      routes: [
        {
          id: 'root',
          path: '/',
          loader: async () => 'layout',
          children: [{ id: 'home', index: true, loader: async () => 'home' }],
        },
      ],
      history: createMemoryHistory({ initialEntries: ['/'] }),
      observe: (event) => events.push(event),
    });
    await vi.waitFor(() => expect(router.state.initialized).toBe(true));

    expect(plain(events)).toEqual([
      { type: 'loader', routeId: 'root', runsOn: 'browser', outcome: 'data' },
      { type: 'loader', routeId: 'home', runsOn: 'browser', outcome: 'data' },
    ]);
  });

  it('reports back and forward as history', async () => {
    const { router, events } = start([
      {
        id: 'root',
        path: '/',
        children: [
          { id: 'home', index: true },
          { id: 'about', path: 'about' },
        ],
      },
    ]);

    await router.navigate('/about');
    await router.navigate(-1);

    expect(
      events.map((event) => event.type === 'navigation' && event.trigger)
    ).toEqual(['link', 'history']);
  });

  it('keeps an observer that throws away from the engine', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const { router } = start(
        [
          {
            id: 'root',
            path: '/',
            children: [
              { id: 'home', index: true },
              { id: 'about', path: 'about', loader: async () => 'about' },
            ],
          },
        ],
        {},
        {
          observe: () => {
            throw new Error('the observer is broken');
          },
        }
      );

      await router.navigate('/about');

      expect(router.state.location.pathname).toBe('/about');
      expect(router.state.loaderData.about).toBe('about');
      expect(error).toHaveBeenCalled();
    } finally {
      error.mockRestore();
    }
  });

  it('says when the lazy modules of a navigation loaded (ticket 13)', async () => {
    const { router, events } = start([
      {
        id: 'root',
        path: '/',
        children: [
          { id: 'home', index: true },
          {
            id: 'lazy',
            path: 'lazy',
            lazy: () =>
              new Promise((resolve) =>
                setTimeout(() => resolve({ loader: () => 'lazy data' }), 5)
              ),
          },
          { id: 'plain', path: 'plain', loader: () => 'plain' },
        ],
      },
    ]);

    await router.navigate('/lazy');
    await router.navigate('/plain');

    const navigations = events.filter(
      (event): event is Extract<RouterEvent, { type: 'navigation' }> =>
        event.type === 'navigation'
    );
    expect(navigations.map((event) => event.to)).toEqual(['/lazy', '/plain']);
    // One span by route module, here the page's
    const modules = navigations[0]!.modules!;
    expect(modules.map((span) => span.routeId)).toEqual(['lazy']);
    const [span] = modules;
    expect(span!.start).toBeGreaterThanOrEqual(0);
    expect(span!.duration).toBeGreaterThanOrEqual(4);
    expect(span!.start + span!.duration).toBeLessThanOrEqual(
      navigations[0]!.duration + 1
    );
    // Nothing lazy to load
    expect(navigations[1]!.modules).toBeUndefined();
  });

  it('gives each route module its own span (ticket 13)', async () => {
    const later = (value: Record<string, unknown>, ms: number) => () =>
      new Promise<Record<string, unknown>>((resolve) =>
        setTimeout(() => resolve(value), ms)
      );
    const { router, events } = start([
      {
        id: 'root',
        path: '/',
        children: [
          { id: 'home', index: true },
          {
            id: 'deep/layout',
            path: 'deep',
            lazy: later({}, 3),
            children: [
              {
                id: 'deep/page',
                index: true,
                lazy: later({ loader: () => 'deep' }, 8),
              },
            ],
          },
        ],
      },
    ]);

    await router.navigate('/deep');

    const navigation = events.find(
      (event): event is Extract<RouterEvent, { type: 'navigation' }> =>
        event.type === 'navigation'
    )!;
    // In the order they ended: both load at once
    expect(navigation.modules!.map((span) => span.routeId)).toEqual([
      'deep/layout',
      'deep/page',
    ]);
  });

  it('reports a prefetch that has data to ask for (ticket 13)', async () => {
    const { router, events } = start([
      {
        id: 'root',
        path: '/',
        children: [
          { id: 'home', index: true },
          {
            id: 'users',
            path: 'users',
            loader: markServerLoader(() => null),
          },
          { id: 'about', path: 'about' },
        ],
      },
    ]);

    const url = await router.prefetch('/users?page=2');
    // Nothing to ask the server for: no event
    await router.prefetch('/about');

    expect(plain(events)).toEqual([
      { type: 'prefetch', to: '/users?page=2', url },
    ]);
    expect(url).toContain('/users.data?page=2');
  });
});
