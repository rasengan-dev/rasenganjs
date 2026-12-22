// The durations of the loaders on the server, read from the `Server-Timing`
// header (RFC-0019, section 4, [Decision 0033]): on the document for the first
// page, on the data request (`.data`) for a navigation.
//
// The browser keeps a few hundred resource entries, and the modules of Vite
// fill them before the first navigation: an observer keeps the data requests
// as they come, whatever the buffer holds.

/** A data request the browser made, or read from its cache. */
export interface DataRequest {
  /** The whole address, search included. */
  readonly url: string;
  /** The path of the request, `/squad/Kaede.data`. */
  readonly pathname: string;
  /** When it started and ended, in milliseconds since 1970. */
  readonly start: number;
  readonly end: number;
  /** `link`: a prefetch (`<link rel="prefetch">`); `fetch`: the router. */
  readonly initiator: string;
  /**
   * Read from the cache of the browser, where a prefetch left it: its
   * durations are the prefetch's, not this navigation's.
   */
  readonly fromCache: boolean;
  /** The duration of each loader, in milliseconds, by route identifier. */
  readonly loaders: ReadonlyMap<string, number>;
  /** The size of the body as sent, and once decompressed, in bytes. */
  readonly size: number;
  readonly decodedSize: number;
}

/** What `Server-Timing` gives for one entry, as the browser exposes it. */
interface ServerTimingEntry {
  readonly name: string;
  readonly duration: number;
  readonly description: string;
}

/** The data requests kept: enough for the navigations of a session. */
const MAX_REQUESTS = 100;

/**
 * The durations of the loaders among the entries of `Server-Timing`:
 * `loader;desc="squad%2Flayout";dur=250.1`. The identifier is
 * percent-encoded, a header only carrying Latin characters.
 */
export function loaderTimings(
  entries: readonly ServerTimingEntry[] | undefined
): Map<string, number> {
  const timings = new Map<string, number>();
  for (const entry of entries ?? []) {
    if (entry.name !== 'loader' || !entry.description) continue;
    let routeId: string;
    try {
      routeId = decodeURIComponent(entry.description);
    } catch {
      // A description the router did not write
      continue;
    }
    timings.set(routeId, entry.duration);
  }
  return timings;
}

/** A data request from a resource entry, or `null` for another resource. */
export function toDataRequest(
  entry: PerformanceResourceTiming,
  timeOrigin: number
): DataRequest | null {
  let url: URL;
  try {
    url = new URL(entry.name);
  } catch {
    return null;
  }
  if (!url.pathname.endsWith('.data')) return null;
  const deliveryType = (entry as { deliveryType?: string }).deliveryType;
  return {
    url: url.href,
    pathname: url.pathname,
    start: timeOrigin + entry.startTime,
    end: timeOrigin + entry.responseEnd,
    initiator: entry.initiatorType,
    // Nothing went over the network, and a body came: the cache answered
    fromCache:
      deliveryType === 'cache' ||
      (entry.transferSize === 0 && entry.decodedBodySize > 0),
    loaders: loaderTimings(entry.serverTiming),
    size: entry.encodedBodySize ?? 0,
    decodedSize: entry.decodedBodySize ?? 0,
  };
}

let requests: readonly DataRequest[] = [];
const listeners = new Set<() => void>();
let observer: PerformanceObserver | undefined;
let watchers = 0;

function add(list: PerformanceEntryList) {
  const added: DataRequest[] = [];
  for (const entry of list) {
    const request = toDataRequest(
      entry as PerformanceResourceTiming,
      performance.timeOrigin
    );
    if (request) added.push(request);
  }
  if (added.length === 0) return;
  requests = [...requests, ...added].slice(-MAX_REQUESTS);
  listeners.forEach((listener) => listener());
}

/**
 * Starts keeping the data requests, once for every caller. Returns the
 * function that stops. Does nothing where the browser has no observer.
 */
export function watchDataRequests(): () => void {
  if (typeof PerformanceObserver === 'undefined') return () => {};
  watchers += 1;
  if (!observer) {
    try {
      observer = new PerformanceObserver((list) => add(list.getEntries()));
      // `buffered`: the requests made before the devtools started
      observer.observe({ type: 'resource', buffered: true });
    } catch {
      observer = undefined;
    }
  }
  return () => {
    watchers -= 1;
    if (watchers === 0) {
      observer?.disconnect();
      observer = undefined;
      requests = [];
    }
  };
}

/** The data requests, from the oldest to the latest. A new array on each change. */
export function getDataRequests(): readonly DataRequest[] {
  return requests;
}

/** Calls `listener` when a data request is added. Returns the function that unsubscribes. */
export function subscribeDataRequests(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The durations of the loaders that rendered the document, on the server. */
export function documentTimings(): Map<string, number> {
  if (typeof performance === 'undefined') return new Map();
  const [entry] = performance.getEntriesByType(
    'navigation'
  ) as PerformanceNavigationTiming[];
  return loaderTimings(entry?.serverTiming);
}
