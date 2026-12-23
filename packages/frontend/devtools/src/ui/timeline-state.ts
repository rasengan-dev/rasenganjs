// What the Timeline tab shows (RFC-0019, section 10, ticket 13): the event log
// of the bridge grouped by navigation, and the bars of one navigation.
//
// The router sends the events of a navigation before the navigation itself:
// its data request and its loaders, then the navigation once it ended, then
// the render of its page. A `Pending` shows while it runs. `notFound()` is
// recorded when the page commits, before the navigation event.
import type {
  DataRequestEvent,
  DevtoolsApp,
  DevtoolsEvent,
  LoaderEvent,
  NavigationEvent,
  NotFoundEvent,
  PendingEvent,
  PrefetchEvent,
  RenderEvent,
} from '../bridge.js';
import { formatDuration } from './route-state.js';
import type { DataRequest } from './timings.js';

/** One line of the list: a navigation, the first page, or a prefetch. */
export interface TimelineEntry {
  /** Stable while the event log grows. */
  readonly key: string;
  readonly kind: 'first' | 'navigation' | 'prefetch';
  /** When it started, in milliseconds since 1970. */
  readonly time: number;
  /** The path it went to. */
  readonly path: string;
  readonly navigation?: NavigationEvent;
  readonly loaders: readonly LoaderEvent[];
  readonly data?: DataRequestEvent;
  readonly render?: RenderEvent;
  readonly pending?: PendingEvent;
  readonly notFound?: NotFoundEvent;
  readonly prefetch?: PrefetchEvent;
  /** Where a redirected navigation went: the path of the next one. */
  readonly redirectedTo?: string;
}

/** Events a few milliseconds early still belong to the navigation. */
const SLACK = 50;

/** A prefetch of the same data this soon after another is the same one. */
const PREFETCH_REPEAT = 2000;

/**
 * Groups the events by navigation, from the oldest to the newest. The first
 * page comes first: the loaders it ran in the browser, its render. Events
 * before `since` (a clear) are left out, the first page with them.
 */
export function buildTimeline(
  events: readonly DevtoolsEvent[],
  firstPage: { time: number; path: string } | null,
  since = 0
): TimelineEntry[] {
  const kept = events.filter((event) => event.time >= since);
  const entries: Mutable<TimelineEntry>[] = [];
  const first: Mutable<TimelineEntry> | null =
    firstPage && firstPage.time >= since
      ? { key: 'first', kind: 'first', loaders: [], ...firstPage }
      : null;
  if (first) entries.push(first);

  // The events waiting for the navigation they belong to
  let waiting: DevtoolsEvent[] = [];
  let lastNavigation: Mutable<TimelineEntry> | null = null;

  kept.forEach((event, index) => {
    switch (event.type) {
      case 'prefetch': {
        // A link may ask twice for one intent (hover, then focus): one line
        const same = entries.some(
          (entry) =>
            entry.prefetch?.url === event.url &&
            event.time - entry.time < PREFETCH_REPEAT
        );
        if (same) return;
        entries.push({
          key: `prefetch-${event.time}-${index}`,
          kind: 'prefetch',
          time: event.time,
          path: event.to,
          loaders: [],
          prefetch: event,
        });
        return;
      }
      case 'render': {
        // The page of the last navigation to this path, or of the first page
        const owner =
          lastNavigation &&
          !lastNavigation.render &&
          lastNavigation.navigation!.outcome === 'committed' &&
          lastNavigation.path === event.location
            ? lastNavigation
            : null;
        if (owner) owner.render = event;
        else if (first && !first.render && !lastNavigation)
          first.render = event;
        return;
      }
      case 'navigation': {
        const start = event.time - SLACK;
        const end = event.time + event.duration + SLACK;
        const mine = waiting.filter(
          (other) => other.time >= start && other.time <= end
        );
        const before = waiting.filter((other) => !mine.includes(other));
        // What came before it and is not its own: the first page's loaders
        if (first && !lastNavigation) addTo(first, before);
        waiting = [];
        const entry: Mutable<TimelineEntry> = {
          key: `navigation-${event.time}-${index}`,
          kind: 'navigation',
          time: event.time,
          path: event.to,
          navigation: event,
          loaders: [],
        };
        addTo(entry, mine);
        // A redirect goes on as the next navigation
        if (lastNavigation?.navigation!.outcome === 'redirected') {
          lastNavigation.redirectedTo = event.to;
        }
        entries.push(entry);
        lastNavigation = entry;
        return;
      }
      default:
        waiting.push(event);
    }
  });
  // The loaders of the first page, before any navigation
  if (first && !lastNavigation) addTo(first, waiting);

  return entries;
}

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

function addTo(entry: Mutable<TimelineEntry>, events: DevtoolsEvent[]) {
  const loaders: LoaderEvent[] = [...entry.loaders];
  for (const event of events) {
    if (event.type === 'loader') loaders.push(event);
    else if (event.type === 'data-request') entry.data ??= event;
    else if (event.type === 'pending') entry.pending ??= event;
    else if (event.type === 'not-found') entry.notFound ??= event;
  }
  entry.loaders = loaders;
}

/** The line under the path, in the list. */
export function describeEntry(
  entry: TimelineEntry,
  mode: DevtoolsApp['mode'] | undefined
): string {
  if (entry.kind === 'prefetch') return 'Prefetch';
  if (entry.kind === 'first') {
    if (mode === 'static') return 'First page, built ahead of time';
    if (mode === 'single-page') return 'First page, rendered in the browser';
    return 'First page, server rendered';
  }

  const navigation = entry.navigation!;
  const duration = formatDuration(navigation.duration);
  if (navigation.outcome === 'interrupted')
    return `Interrupted after ${duration}`;
  if (navigation.outcome === 'redirected') {
    return entry.redirectedTo
      ? `Redirected to ${entry.redirectedTo}`
      : 'Redirected';
  }
  if (entry.notFound) return 'Not found';
  const status = entry.data?.status;
  if (status !== undefined && status >= 400) return `Failed, ${status}`;
  if (entry.loaders.some((loader) => loader.outcome === 'error')) {
    return 'Failed in a loader';
  }
  return navigation.trigger === 'revalidate'
    ? `Revalidation, ${duration}`
    : `Navigation, ${duration}`;
}

/** One bar of the waterfall. */
export interface TimelineBar {
  readonly key: string;
  readonly label: string;
  /** From the start of the navigation, in milliseconds. */
  readonly start: number;
  readonly duration: number;
  readonly kind: 'modules' | 'request' | 'server' | 'browser' | 'render';
  /** The text after the bar. */
  readonly note: string;
  /** A loader of the server: placed inside its request, its start unknown. */
  readonly inexact?: boolean;
}

/** What the waterfall of one entry shows. */
export interface Waterfall {
  readonly bars: readonly TimelineBar[];
  /** The loaders that did not run: their data was kept. */
  readonly kept: readonly string[];
  /** The longest of the whole, in milliseconds: the scale. */
  readonly total: number;
  /** The sentence under the bars. */
  readonly summary: string;
}

/**
 * The bars of a navigation: its modules, its data request with the loaders of
 * the server inside it, the loaders of the browser, and the render of its
 * page. `request` is what the browser measured of the data request, when it
 * has it: the durations of the loaders of the server come from it.
 */
export function buildWaterfall(
  entry: TimelineEntry,
  request: DataRequest | undefined,
  documentLoaders: ReadonlyMap<string, number> = new Map(),
  documentRequest?: { start: number; duration: number },
  moduleUrl: (routeId: string) => string = (routeId) => routeId
): Waterfall {
  const origin = entry.time;
  const bars: TimelineBar[] = [];
  const kept: string[] = [];
  const navigation = entry.navigation;

  // One bar by route module, named by the address the browser asked for
  for (const span of navigation?.modules ?? []) {
    bars.push({
      key: `module-${span.routeId}`,
      label: `GET ${moduleUrl(span.routeId)}`,
      start: span.start,
      duration: span.duration,
      kind: 'modules',
      note: formatDuration(span.duration),
    });
  }

  // Where the loaders of the server ran: the data request, or the document
  let serverWindow: { start: number; duration: number } | undefined;
  let serverDurations: ReadonlyMap<string, number> = new Map();
  if (entry.kind === 'first') {
    serverDurations = documentLoaders;
    if (documentRequest) {
      serverWindow = documentRequest;
      bars.push({
        key: 'request',
        label: `GET ${entry.path}`,
        ...documentRequest,
        kind: 'request',
        note: formatDuration(documentRequest.duration),
      });
    }
  } else if (entry.data) {
    const data = entry.data;
    serverWindow = { start: data.time - origin, duration: data.duration };
    serverDurations = request?.loaders ?? new Map();
    let label: string;
    try {
      label = new URL(data.url).pathname;
    } catch {
      label = data.url;
    }
    bars.push({
      key: 'request',
      label: `GET ${label}`,
      ...serverWindow,
      kind: 'request',
      note: request?.fromCache
        ? `${formatDuration(data.duration)}, from the cache`
        : formatDuration(data.duration),
    });
  }

  for (const loader of entry.loaders) {
    if (loader.outcome === 'kept') {
      kept.push(loader.routeId);
      continue;
    }
    if (loader.runsOn === 'browser') {
      const duration = loader.duration ?? 0;
      bars.push({
        key: `loader-${loader.routeId}`,
        label: loader.routeId,
        start: Math.max(0, loader.time - origin),
        duration,
        kind: 'browser',
        note: `${formatDuration(duration)}, browser`,
      });
      continue;
    }
    // On the server: inside its request, from its start
    const measured = serverDurations.get(loader.routeId);
    const window = serverWindow ?? { start: 0, duration: 0 };
    bars.push({
      key: `loader-${loader.routeId}`,
      label: loader.routeId,
      start: window.start,
      duration: measured ?? window.duration,
      kind: 'server',
      note:
        measured !== undefined
          ? `${formatDuration(measured)}, server`
          : 'server, not measured',
      inexact: true,
    });
  }

  // The loaders the server ran for the first page, which the browser never saw
  if (entry.kind === 'first') {
    for (const [routeId, duration] of documentLoaders) {
      if (bars.some((bar) => bar.key === `loader-${routeId}`)) continue;
      bars.push({
        key: `loader-${routeId}`,
        label: routeId,
        start: serverWindow?.start ?? 0,
        duration,
        kind: 'server',
        note: `${formatDuration(duration)}, server`,
        inexact: true,
      });
    }
  }

  if (entry.render) {
    bars.push({
      key: 'render',
      label: 'Render',
      start: Math.max(0, entry.render.time - origin),
      duration: entry.render.duration,
      kind: 'render',
      note: `${formatDuration(entry.render.duration)}, browser`,
    });
  }

  const total = Math.max(
    1,
    navigation?.duration ?? 0,
    ...bars.map((bar) => bar.start + bar.duration)
  );

  return { bars, kept, total, summary: summarize(entry, bars) };
}

/** What set the length of the navigation, and when `Pending` showed. */
function summarize(entry: TimelineEntry, bars: readonly TimelineBar[]): string {
  const parts: string[] = [];
  // The longest wait before the render: a loader, the request or the modules
  const waits = bars.filter(
    (bar) => bar.kind !== 'render' && bar.kind !== 'request'
  );
  const longest = waits.reduce<TimelineBar | undefined>(
    (best, bar) =>
      !best || bar.start + bar.duration > best.start + best.duration
        ? bar
        : best,
    undefined
  );
  // Only a navigation that reached its page has a length to explain
  const reached =
    entry.kind === 'first' || entry.navigation?.outcome === 'committed';
  if (longest && longest.duration > 0 && reached) {
    const what =
      longest.kind === 'modules'
        ? `Loading ${longest.label.replace(/^GET /, '')}`
        : longest.label;
    parts.push(
      `${what} sets the length of this ${entry.kind === 'first' ? 'page' : 'navigation'}.`
    );
  }
  if (entry.pending) {
    parts.push(
      `The Pending of ${entry.pending.routeId} showed after ${formatDuration(
        entry.pending.time - entry.time
      )}.`
    );
  }
  return parts.join(' ');
}

/** A size in bytes, for display: `840 B`, `12.4 kB`. */
export function formatSize(bytes: number): string {
  if (bytes < 1000) return `${bytes} B`;
  if (bytes < 1_000_000) return `${(bytes / 1000).toFixed(1)} kB`;
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}

/** The request the browser measured for a data request of the router. */
export function findMeasuredRequest(
  requests: readonly DataRequest[],
  data: DataRequestEvent | undefined
): DataRequest | undefined {
  if (!data) return undefined;
  // The newest with the same address, started around it
  for (let i = requests.length - 1; i >= 0; i--) {
    const request = requests[i]!;
    if (request.url !== data.url) continue;
    if (Math.abs(request.start - data.time) <= 1000 || request.fromCache) {
      return request;
    }
  }
  return undefined;
}

/**
 * The address of the module of each route, for its bar: the one the browser
 * asked for, among its resource entries, when the route has a file (in
 * development, Vite serves a file at its own path, `/src/app/_routes/...`);
 * else the file; else the route identifier (configuration-based routing).
 */
export function moduleAddresses(
  sources: ReadonlyMap<string, string | undefined>,
  resources: readonly { readonly name: string }[]
): (routeId: string) => string {
  return (routeId) => {
    const source = sources.get(routeId);
    if (!source) return routeId;
    for (let i = resources.length - 1; i >= 0; i--) {
      let url: URL;
      try {
        url = new URL(resources[i]!.name);
      } catch {
        continue;
      }
      // Without the search Vite adds (`?t=` after an update)
      if (url.pathname === source) return url.pathname;
    }
    return source;
  };
}
