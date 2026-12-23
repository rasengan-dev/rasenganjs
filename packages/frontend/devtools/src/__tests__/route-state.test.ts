// What the Route tab says of a page (RFC-0019, ticket 11): where each loader
// ran, how long it took, and how the page was reached.
import { describe, expect, it } from 'vitest';
import type { DevtoolsEvent, LoaderEvent, NavigationEvent } from '../bridge.js';
import {
  describePage,
  describeVisit,
  formatDuration,
  lastVisit,
  paramNames,
  type PageInput,
} from '../ui/route-state.js';
import {
  loaderTimings,
  toDataRequest,
  type DataRequest,
} from '../ui/timings.js';

const PATHS: Record<string, string | undefined> = {
  layout: '/',
  'squad/layout': 'squad',
  'squad/[name]': ':name',
};

/** The branch of `/squad/Kaede`, whose matches share one parameters object. */
function branch() {
  const params = { name: 'Kaede' };
  return ['layout', 'squad/layout', 'squad/[name]'].map((id) => ({
    route: { id },
    params,
  }));
}

function input(overrides: Partial<PageInput> = {}): PageInput {
  return {
    mode: 'server',
    matches: branch(),
    loaderData: { layout: {}, 'squad/layout': {}, 'squad/[name]': {} },
    errors: null,
    events: [],
    requests: [],
    documentTimings: new Map([
      ['layout', 41.2],
      ['squad/layout', 250.1],
      ['squad/[name]', 701.4],
    ]),
    dataPath: (to) => `${to.split('?')[0]}.data`,
    pathOf: (id) => PATHS[id],
    ...overrides,
  };
}

function navigation(details: Partial<NavigationEvent> = {}): NavigationEvent {
  return {
    type: 'navigation',
    time: 10_000,
    duration: 800,
    from: '/squad/Ren',
    to: '/squad/Kaede',
    trigger: 'link',
    outcome: 'committed',
    ...details,
  };
}

function loader(
  routeId: string,
  details: Partial<LoaderEvent> = {}
): LoaderEvent {
  return {
    type: 'loader',
    time: 10_000,
    routeId,
    runsOn: 'server',
    outcome: 'data',
    ...details,
  };
}

function request(details: Partial<DataRequest> = {}): DataRequest {
  return {
    url: 'http://localhost/squad/Kaede.data',
    pathname: '/squad/Kaede.data',
    size: 120,
    decodedSize: 300,
    start: 10_010,
    end: 10_720,
    initiator: 'fetch',
    fromCache: false,
    loaders: new Map([['squad/[name]', 701.4]]),
    ...details,
  };
}

describe('describePage()', () => {
  it('gives the first page the durations of the document', () => {
    const { visit, routes } = describePage(input());
    expect(visit.kind).toBe('first');
    expect(routes.map((route) => [route.place, route.duration])).toEqual([
      ['server', 41.2],
      ['server', 250.1],
      ['server', 701.4],
    ]);
    expect(routes[2]!.summary).toBe('Ran on the server for this page');
  });

  it('gives each route the parameters of its own path', () => {
    const { routes } = describePage(input());
    expect(routes.map((route) => route.params)).toEqual([
      [],
      [],
      [['name', 'Kaede']],
    ]);
  });

  it('does not say a loader ran when the server did not time it', () => {
    const { routes } = describePage(
      input({ documentTimings: new Map([['squad/[name]', 701.4]]) })
    );
    expect(routes[0]).toMatchObject({
      place: 'server',
      duration: undefined,
      summary: 'Data from the server for this page',
    });
    expect(routes[2]!.summary).toBe('Ran on the server for this page');
  });

  it('says a route without data has no loader', () => {
    const { routes } = describePage(
      input({ loaderData: { 'squad/[name]': {} }, documentTimings: new Map() })
    );
    expect(routes[0]).toMatchObject({ hasLoader: false, summary: 'No loader' });
    expect(routes[2]).toMatchObject({ hasLoader: true, place: 'server' });
  });

  it('says a static site ran its loaders when it was built', () => {
    const { routes } = describePage(
      input({ mode: 'static', documentTimings: new Map() })
    );
    expect(routes[2]).toMatchObject({
      place: 'server',
      duration: undefined,
      summary: 'Ran when the site was built',
    });
  });

  it('gives the loaders of a single-page application the time they took in the browser', () => {
    const { visit, routes } = describePage(
      input({
        mode: 'single-page',
        documentTimings: new Map(),
        events: [
          loader('layout', { runsOn: 'browser', duration: 12.3, time: 5 }),
          loader('squad/[name]', { runsOn: 'browser', duration: 30, time: 5 }),
        ],
      })
    );
    expect(visit.kind).toBe('first');
    expect(routes[0]).toMatchObject({ place: 'browser', duration: 12.3 });
    expect(routes[2]).toMatchObject({
      place: 'browser',
      duration: 30,
      summary: 'Ran in the browser',
    });
  });

  it('reads the durations of a navigation from its data request', () => {
    const events: DevtoolsEvent[] = [
      loader('layout', { outcome: 'kept' }),
      loader('squad/layout', { outcome: 'kept' }),
      loader('squad/[name]'),
      navigation(),
    ];
    const { visit, routes } = describePage(
      input({ events, requests: [request()] })
    );
    expect(visit).toMatchObject({ kind: 'navigation', prefetched: false });
    expect(routes.map((route) => route.outcome)).toEqual([
      'kept',
      'kept',
      'data',
    ]);
    expect(routes[0]!.summary).toBe('Data kept from the previous page');
    expect(routes[0]!.duration).toBeUndefined();
    expect(routes[2]).toMatchObject({ place: 'server', duration: 701.4 });
  });

  it('says that data read from a prefetch has no duration of its own', () => {
    const events: DevtoolsEvent[] = [loader('squad/[name]'), navigation()];
    const prefetch = request({ initiator: 'link', start: 2_000, end: 2_700 });

    // The router read the response the prefetch left in the cache
    const cached = describePage(
      input({ events, requests: [prefetch, request({ fromCache: true })] })
    );
    expect(cached.visit.prefetched).toBe(true);
    expect(cached.routes[2]).toMatchObject({
      prefetched: true,
      duration: undefined,
      summary: 'Read from a prefetch, which ran it on the server earlier',
    });

    // The browser did not even list a request for the navigation
    expect(
      describePage(input({ events, requests: [prefetch] })).routes[2]!
        .prefetched
    ).toBe(true);

    // A prefetch the navigation did not use: the time is its own
    const fetched = describePage(
      input({ events, requests: [prefetch, request()] })
    );
    expect(fetched.routes[2]).toMatchObject({
      prefetched: false,
      duration: 701.4,
    });
  });

  it('ignores the data requests of other pages and of other times', () => {
    const events: DevtoolsEvent[] = [loader('squad/[name]'), navigation()];
    const { routes } = describePage(
      input({
        events,
        requests: [
          request({ pathname: '/squad/Ren.data' }),
          request({ start: 1_000 }),
        ],
      })
    );
    expect(routes[2]!.duration).toBeUndefined();
  });

  it('says what a revalidation did not reload', () => {
    const events: DevtoolsEvent[] = [
      loader('layout', { outcome: 'kept' }),
      loader('squad/[name]'),
      navigation({ trigger: 'revalidate', from: '/squad/Kaede' }),
    ];
    const { visit, routes } = describePage(
      input({ events, requests: [request()] })
    );
    expect(visit.kind).toBe('revalidation');
    expect(routes[0]!.summary).toBe('Not reloaded by this revalidation');
  });

  it('says a loader threw or asked for a redirect', () => {
    const events: DevtoolsEvent[] = [
      loader('squad/layout', { outcome: 'redirect' }),
      loader('squad/[name]', { outcome: 'error', runsOn: 'browser' }),
      navigation(),
    ];
    const { routes } = describePage(input({ events }));
    expect(routes[1]!.summary).toBe('The loader asked for a redirect');
    expect(routes[2]!.summary).toBe('The loader threw');
  });
});

describe('lastVisit()', () => {
  it('keeps the loaders of the first page out of the first navigation', () => {
    const first = loader('layout', { time: 5, runsOn: 'browser' });
    const ran = loader('squad/[name]');
    const visit = lastVisit([first, ran, navigation()]);
    expect(visit.loaders).toEqual([ran]);
  });

  it('takes the navigation that showed the page, after a redirect', () => {
    const events: DevtoolsEvent[] = [
      loader('squad/layout', { outcome: 'redirect' }),
      navigation({ outcome: 'redirected', to: '/vault' }),
      loader('squad/[name]', { time: 10_900 }),
      navigation({ time: 10_850, to: '/gate' }),
      navigation({ time: 12_000, outcome: 'interrupted' }),
    ];
    const visit = lastVisit(events);
    expect(visit.navigation?.to).toBe('/gate');
    expect(visit.loaders.map((event) => event.routeId)).toEqual([
      'squad/[name]',
    ]);
  });
});

describe('the words of the tab', () => {
  it('describe how the page was reached', () => {
    const first = { kind: 'first', prefetched: false } as const;
    expect(describeVisit(first, 'server', 3)).toBe(
      'First page, rendered by the server'
    );
    expect(describeVisit(first, 'static', 3)).toBe(
      'First page, built ahead of time'
    );
    expect(describeVisit(first, 'single-page', 0)).toBe(
      'First page, rendered in the browser'
    );

    const visit = {
      kind: 'navigation',
      navigation: navigation({ duration: 738 }),
      request: request(),
      prefetched: false,
    } as const;
    expect(describeVisit(visit, 'server', 2)).toBe(
      'Navigation from /squad/Ren, 738 ms. One data request, 2 loaders in parallel on the server.'
    );
    expect(describeVisit({ ...visit, prefetched: true }, 'server', 1)).toBe(
      'Navigation from /squad/Ren, 738 ms. Its data was read from a prefetch.'
    );
  });

  it('format durations', () => {
    expect(formatDuration(0.4)).toBe('0 ms');
    expect(formatDuration(250.6)).toBe('251 ms');
    expect(formatDuration(2114)).toBe('2.1 s');
  });

  it('read the parameters of a path', () => {
    expect(paramNames(':name')).toEqual(['name']);
    expect(paramNames('users/:id/:tab?')).toEqual(['id', 'tab']);
    expect(paramNames('docs/*')).toEqual(['*']);
    expect(paramNames(undefined)).toEqual([]);
  });
});

describe('Server-Timing', () => {
  it('gives the duration of each loader, its identifier decoded', () => {
    expect(
      loaderTimings([
        { name: 'loader', description: 'squad%2F%5Bname%5D', duration: 701.4 },
        { name: 'loader', description: 'layout', duration: 41 },
        { name: 'db', description: 'query', duration: 3 },
        { name: 'loader', description: '%E0%A4%A', duration: 1 },
      ])
    ).toEqual(
      new Map([
        ['squad/[name]', 701.4],
        ['layout', 41],
      ])
    );
  });

  it('keeps the data requests, and says when the cache answered', () => {
    const entry = (details: Partial<PerformanceResourceTiming>) =>
      ({
        name: 'http://localhost/squad/Kaede.data?_routes=squad%2F%5Bname%5D',
        startTime: 100,
        responseEnd: 800,
        initiatorType: 'fetch',
        transferSize: 900,
        decodedBodySize: 600,
        serverTiming: [],
        ...details,
      }) as unknown as PerformanceResourceTiming;

    expect(toDataRequest(entry({}), 1_000)).toMatchObject({
      pathname: '/squad/Kaede.data',
      start: 1_100,
      end: 1_800,
      fromCache: false,
    });
    expect(toDataRequest(entry({ transferSize: 0 }), 0)!.fromCache).toBe(true);
    expect(toDataRequest(entry({ name: 'http://localhost/app.js' }), 0)).toBe(
      null
    );
  });
});
