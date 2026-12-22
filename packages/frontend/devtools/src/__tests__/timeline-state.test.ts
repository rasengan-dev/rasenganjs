// The Timeline tab's model (RFC-0019, ticket 13): events grouped by
// navigation, and the bars of one navigation.
import { describe, expect, it } from 'vitest';
import type { DevtoolsEvent } from '../bridge.js';
import {
  buildTimeline,
  buildWaterfall,
  describeEntry,
  findMeasuredRequest,
  formatSize,
  moduleAddresses,
} from '../ui/timeline-state.js';
import type { DataRequest } from '../ui/timings.js';

/** A navigation to `/squad/Kaede` at 10 000, as the router reports it. */
function kaede(): DevtoolsEvent[] {
  return [
    {
      type: 'data-request',
      time: 10_020,
      duration: 712,
      url: 'http://localhost/squad/Kaede.data?_routes=squad%2F%5Bname%5D',
      status: 200,
      statusText: 'OK',
      headers: [['content-type', 'text/x-script']],
      outcome: 'data',
      value: { 'squad/[name]': { data: 1 } },
    },
    {
      type: 'pending',
      time: 10_120,
      routeId: 'squad/[name]',
      delay: 100,
      location: '/squad/Kaede',
    },
    {
      type: 'loader',
      time: 10_020,
      routeId: 'squad/[name]',
      runsOn: 'server',
      outcome: 'data',
    },
    {
      type: 'loader',
      time: 10_020,
      routeId: 'layout',
      runsOn: 'server',
      outcome: 'kept',
    },
    {
      type: 'navigation',
      time: 10_000,
      duration: 738,
      from: '/',
      to: '/squad/Kaede',
      trigger: 'link',
      outcome: 'committed',
      modules: [
        { routeId: 'squad/layout', start: 2, duration: 10 },
        { routeId: 'squad/[name]', start: 2, duration: 18 },
      ],
    },
    { type: 'render', time: 10_738, duration: 8, location: '/squad/Kaede' },
  ];
}

const FIRST = { time: 1_000, path: '/' };

describe('buildTimeline()', () => {
  it('groups the events of a navigation, after the first page', () => {
    const first: DevtoolsEvent[] = [
      {
        type: 'loader',
        time: 1_200,
        routeId: 'home',
        runsOn: 'browser',
        duration: 4,
        outcome: 'data',
      },
      { type: 'render', time: 1_300, duration: 12, location: '/' },
    ];
    const entries = buildTimeline([...first, ...kaede()], FIRST);

    expect(entries.map((entry) => [entry.kind, entry.path])).toEqual([
      ['first', '/'],
      ['navigation', '/squad/Kaede'],
    ]);
    expect(entries[0]!.loaders.map((loader) => loader.routeId)).toEqual([
      'home',
    ]);
    expect(entries[0]!.render?.duration).toBe(12);
    const navigation = entries[1]!;
    expect(navigation.data?.status).toBe(200);
    expect(navigation.pending?.routeId).toBe('squad/[name]');
    expect(navigation.render?.duration).toBe(8);
    expect(navigation.loaders).toHaveLength(2);
  });

  it('names where a redirect went, and keeps prefetches apart', () => {
    const entries = buildTimeline(
      [
        {
          type: 'prefetch',
          time: 900,
          to: '/vault',
          url: 'http://localhost/vault.data',
        },
        // The same intent, asked twice by the link: one line
        {
          type: 'prefetch',
          time: 901,
          to: '/vault',
          url: 'http://localhost/vault.data',
        },
        {
          type: 'loader',
          time: 1_010,
          routeId: 'vault',
          runsOn: 'server',
          outcome: 'redirect',
        },
        {
          type: 'navigation',
          time: 1_000,
          duration: 40,
          from: '/',
          to: '/vault',
          trigger: 'link',
          outcome: 'redirected',
        },
        {
          type: 'navigation',
          time: 1_040,
          duration: 30,
          from: '/',
          to: '/gate',
          trigger: 'link',
          outcome: 'committed',
        },
      ],
      null
    );
    expect(entries.map((entry) => describeEntry(entry, 'server'))).toEqual([
      'Prefetch',
      'Redirected to /gate',
      'Navigation, 30 ms',
    ]);
  });

  it('leaves out what came before a clear', () => {
    const entries = buildTimeline(kaede(), FIRST, 5_000);
    expect(entries.map((entry) => entry.kind)).toEqual(['navigation']);
  });

  it('describes failures, interruptions and missing pages', () => {
    const [navigation] = buildTimeline(
      kaede().map((event) =>
        event.type === 'data-request' ? { ...event, status: 500 } : event
      ),
      null
    );
    expect(describeEntry(navigation!, 'server')).toBe('Failed, 500');

    const [interrupted] = buildTimeline(
      [
        {
          type: 'navigation',
          time: 0,
          duration: 20,
          from: '/',
          to: '/a',
          trigger: 'link',
          outcome: 'interrupted',
        },
      ],
      null
    );
    expect(describeEntry(interrupted!, 'server')).toBe(
      'Interrupted after 20 ms'
    );
    expect(describeEntry(buildTimeline([], FIRST)[0]!, 'static')).toBe(
      'First page, built ahead of time'
    );
  });
});

describe('buildWaterfall()', () => {
  const measured: DataRequest = {
    url: 'http://localhost/squad/Kaede.data?_routes=squad%2F%5Bname%5D',
    pathname: '/squad/Kaede.data',
    start: 10_021,
    end: 10_730,
    initiator: 'fetch',
    fromCache: false,
    loaders: new Map([['squad/[name]', 250]]),
    size: 840,
    decodedSize: 2_100,
  };

  it('draws the modules, the request, its loaders and the render', () => {
    const entry = buildTimeline(kaede(), null)[0]!;
    const waterfall = buildWaterfall(entry, measured);
    expect(
      waterfall.bars.map((bar) => [
        bar.label,
        bar.start,
        bar.duration,
        bar.note,
      ])
    ).toEqual([
      ['GET squad/layout', 2, 10, '10 ms'],
      ['GET squad/[name]', 2, 18, '18 ms'],
      ['GET /squad/Kaede.data', 20, 712, '712 ms'],
      ['squad/[name]', 20, 250, '250 ms, server'],
      ['Render', 738, 8, '8 ms, browser'],
    ]);
    expect(waterfall.kept).toEqual(['layout']);
    expect(waterfall.total).toBe(746);
    expect(waterfall.summary).toBe(
      'squad/[name] sets the length of this navigation. The Pending of squad/[name] showed after 120 ms.'
    );
  });

  it('says a loader of the server was not measured without its request', () => {
    const entry = buildTimeline(kaede(), null)[0]!;
    const bar = buildWaterfall(entry, undefined).bars.find(
      (other) => other.kind === 'server'
    )!;
    expect(bar.note).toBe('server, not measured');
    expect(bar.duration).toBe(712);
  });

  it('gives the first page the loaders of the document', () => {
    const entry = buildTimeline([], FIRST)[0]!;
    const waterfall = buildWaterfall(
      entry,
      undefined,
      new Map([['home', 30]]),
      { start: 5, duration: 60 }
    );
    expect(
      waterfall.bars.map((bar) => [bar.label, bar.start, bar.duration])
    ).toEqual([
      ['GET /', 5, 60],
      ['home', 5, 30],
    ]);
  });
});

describe('the sentence under the bars', () => {
  it('explains nothing for a navigation that did not reach its page', () => {
    const entry = buildTimeline(
      kaede().map((event) =>
        event.type === 'navigation'
          ? { ...event, outcome: 'redirected' }
          : event
      ),
      null
    )[0]!;
    expect(buildWaterfall(entry, undefined).summary).toBe(
      'The Pending of squad/[name] showed after 120 ms.'
    );
  });
});

describe('moduleAddresses()', () => {
  it('names a module by the address the browser asked for, or its file', () => {
    const address = moduleAddresses(
      new Map([
        ['page', '/src/app/_routes/cargo/index.page.tsx'],
        ['layout', '/src/app/_routes/layout.tsx'],
        ['configured', undefined],
      ]),
      [
        {
          name: 'http://localhost:5730/src/app/_routes/cargo/index.page.tsx?t=17',
        },
        { name: 'not a url' },
      ]
    );
    expect(address('page')).toBe('/src/app/_routes/cargo/index.page.tsx');
    // Not asked for yet: its file
    expect(address('layout')).toBe('/src/app/_routes/layout.tsx');
    // No file: its identifier
    expect(address('configured')).toBe('configured');
    expect(address('unknown')).toBe('unknown');
  });

  it('says which module set the length of the navigation', () => {
    const entry = buildTimeline(
      kaede().map((event) =>
        event.type === 'navigation'
          ? {
              ...event,
              modules: [{ routeId: 'squad/[name]', start: 0, duration: 900 }],
            }
          : event
      ),
      null
    )[0]!;
    const waterfall = buildWaterfall(
      entry,
      undefined,
      undefined,
      undefined,
      () => '/src/app/_routes/squad/[name].page.tsx'
    );
    expect(waterfall.summary).toMatch(
      /^Loading \/src\/app\/_routes\/squad\/\[name\]\.page\.tsx sets the length/
    );
  });
});

describe('findMeasuredRequest()', () => {
  it('matches the request by its address, around its time', () => {
    const entry = buildTimeline(kaede(), null)[0]!;
    const request = {
      url: entry.data!.url,
      start: 10_021,
      fromCache: false,
    } as DataRequest;
    const old = { ...request, start: 2_000 };
    expect(findMeasuredRequest([request, old], entry.data)).toBe(request);
    expect(findMeasuredRequest([old], entry.data)).toBeUndefined();
  });
});

it('formatSize()', () => {
  expect([formatSize(840), formatSize(12_400), formatSize(3_200_000)]).toEqual([
    '840 B',
    '12.4 kB',
    '3.2 MB',
  ]);
});
