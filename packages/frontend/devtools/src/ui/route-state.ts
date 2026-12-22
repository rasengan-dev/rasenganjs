// What the Route tab says of the page (RFC-0019, section 5): how the page was
// reached, and for each route of the matched branch, where its loader ran,
// how long it took, or that its data was kept. Pure: the tab gives it the
// state of the router, the events of the bridge and the data requests.
import type {
  DevtoolsApp,
  DevtoolsEvent,
  LoaderEvent,
  NavigationEvent,
} from '../bridge.js';
import type { DataRequest } from './timings.js';

/** How the page shown was reached. */
export interface PageVisit {
  readonly kind: 'first' | 'navigation' | 'revalidation';
  /** The navigation or the revalidation, absent for the first page. */
  readonly navigation?: NavigationEvent;
  /** The data request of the navigation, when its loaders ran on the server. */
  readonly request?: DataRequest;
  /** The data of the navigation was read from a prefetch. */
  readonly prefetched: boolean;
}

/** One route of the matched branch. */
export interface BranchRoute {
  readonly routeId: string;
  /** The parameters this route adds to its parents', in the order of its path. */
  readonly params: readonly (readonly [string, string])[];
  /** It has a loader, which ran or whose data was kept. */
  readonly hasLoader: boolean;
  readonly place?: 'server' | 'browser';
  readonly outcome?: LoaderEvent['outcome'];
  /** In milliseconds, when it is known. */
  readonly duration?: number;
  /** Its data was read from a prefetch: the time it took is not this navigation's. */
  readonly prefetched: boolean;
  /** What happened, said in words. */
  readonly summary: string;
}

/** A match of the router, as the tab reads it. */
interface MatchLike {
  readonly route: { readonly id: string };
  readonly params: Readonly<Record<string, string | undefined>>;
}

export interface PageInput {
  readonly mode: DevtoolsApp['mode'];
  readonly matches: readonly MatchLike[];
  readonly loaderData: Readonly<Record<string, unknown>>;
  readonly errors: Readonly<Record<string, unknown>> | null;
  readonly events: readonly DevtoolsEvent[];
  readonly requests: readonly DataRequest[];
  /** The durations of `Server-Timing` on the document. */
  readonly documentTimings: ReadonlyMap<string, number>;
  /** The path of a route, relative to its parent, as the route tree gives it. */
  readonly pathOf: (routeId: string) => string | undefined;
  /** The path of the data request of a page: `dataRequestUrl()` of the router. */
  readonly dataPath: (to: string) => string | null;
}

/** Room around the times of a navigation, for clocks that round. */
const SLACK = 50;

/**
 * The last navigation that showed a page, and the loader events it sent,
 * which come before it in the log. Without one, the first page and the
 * loaders it ran in the browser.
 */
export function lastVisit(events: readonly DevtoolsEvent[]): {
  navigation?: NavigationEvent;
  loaders: LoaderEvent[];
} {
  let last = -1;
  for (let index = events.length - 1; index >= 0; index -= 1) {
    const event = events[index]!;
    if (event.type === 'navigation' && event.outcome === 'committed') {
      last = index;
      break;
    }
  }

  if (last === -1) {
    // The first page: the loader events before any navigation
    const loaders: LoaderEvent[] = [];
    for (const event of events) {
      if (event.type === 'navigation') break;
      if (event.type === 'loader') loaders.push(event);
    }
    return { loaders };
  }

  const navigation = events[last] as NavigationEvent;
  const loaders: LoaderEvent[] = [];
  for (let index = last - 1; index >= 0; index -= 1) {
    const event = events[index]!;
    if (event.type === 'navigation') break;
    // The first page sends its loader events before any navigation
    if (event.type === 'loader' && event.time >= navigation.time - SLACK) {
      loaders.unshift(event);
    }
  }
  return { navigation, loaders };
}

/** The data request of a navigation, among those the browser made. */
function findRequest(
  navigation: NavigationEvent,
  requests: readonly DataRequest[],
  dataPath: PageInput['dataPath']
): { request?: DataRequest; prefetched: boolean } {
  const pathname = dataPath(navigation.to);
  if (!pathname) return { prefetched: false };
  const end = navigation.time + navigation.duration + SLACK;
  let request: DataRequest | undefined;
  let prefetch: DataRequest | undefined;
  for (const candidate of requests) {
    if (candidate.pathname !== pathname) continue;
    if (candidate.initiator === 'link' && candidate.start <= end) {
      prefetch = candidate;
    } else if (
      candidate.start >= navigation.time - SLACK &&
      candidate.start <= end
    ) {
      request = candidate;
    }
  }
  // Read from the cache, or not even listed: the prefetch answered
  const prefetched = request ? request.fromCache : prefetch !== undefined;
  return { request, prefetched };
}

/**
 * The names of the parameters in the path of a route, in their order:
 * `:name`, `:name?` and the catch-all `*`.
 */
export function paramNames(path: string | undefined): string[] {
  if (!path) return [];
  const names: string[] = [];
  for (const segment of path.split('/')) {
    if (segment === '*') names.push('*');
    else if (segment.startsWith(':'))
      names.push(segment.slice(1).replace(/\?$/, ''));
  }
  return names;
}

/**
 * The parameters a route adds to its parents'. Every match of a branch shares
 * one parameters object: the path of the route says which are its own.
 */
function ownParams(
  match: MatchLike,
  path: string | undefined
): (readonly [string, string])[] {
  const own: (readonly [string, string])[] = [];
  for (const name of paramNames(path)) {
    const value = match.params[name];
    if (value !== undefined) own.push([name, value]);
  }
  return own;
}

const OUTCOMES: Record<'error' | 'redirect', string> = {
  error: 'The loader threw',
  redirect: 'The loader asked for a redirect',
};

/** What the Route tab shows of the page. */
export function describePage(input: PageInput): {
  visit: PageVisit;
  routes: BranchRoute[];
} {
  const { navigation, loaders } = lastVisit(input.events);
  const { request, prefetched } = navigation
    ? findRequest(navigation, input.requests, input.dataPath)
    : { request: undefined, prefetched: false };

  const visit: PageVisit = {
    kind: !navigation
      ? 'first'
      : navigation.trigger === 'revalidate'
        ? 'revalidation'
        : 'navigation',
    navigation,
    request,
    prefetched,
  };

  const routes = input.matches.map((match): BranchRoute => {
    const routeId = match.route.id;
    const params = ownParams(match, input.pathOf(routeId));
    const event = loaders.find((loader) => loader.routeId === routeId);

    if (event) {
      const base = {
        routeId,
        params,
        hasLoader: true,
        place: event.runsOn,
        outcome: event.outcome,
      };
      if (event.outcome === 'kept') {
        return {
          ...base,
          prefetched: false,
          summary:
            navigation?.trigger === 'revalidate'
              ? 'Not reloaded by this revalidation'
              : 'Data kept from the previous page',
        };
      }
      const failed =
        event.outcome === 'error' || event.outcome === 'redirect'
          ? OUTCOMES[event.outcome]
          : undefined;
      if (event.runsOn === 'browser') {
        return {
          ...base,
          duration: event.duration,
          prefetched: false,
          summary: failed ?? 'Ran in the browser',
        };
      }
      return {
        ...base,
        duration: prefetched ? undefined : request?.loaders.get(routeId),
        prefetched,
        summary:
          failed ??
          (prefetched
            ? 'Read from a prefetch, which ran it on the server earlier'
            : 'Ran on the server'),
      };
    }

    // The first page: the server ran the loaders, or the build did
    const ranFirst =
      !navigation &&
      (routeId in input.loaderData ||
        input.errors?.[routeId] !== undefined ||
        input.documentTimings.has(routeId));
    if (ranFirst) {
      const built = input.mode === 'static';
      return {
        routeId,
        params,
        hasLoader: true,
        place: 'server',
        outcome: input.errors?.[routeId] !== undefined ? 'error' : 'data',
        duration: built ? undefined : input.documentTimings.get(routeId),
        prefetched: false,
        summary:
          input.errors?.[routeId] !== undefined
            ? OUTCOMES.error
            : built
              ? 'Ran when the site was built'
              : // Without a duration, the server sent data it did not time:
                // a route whose loader rasengan gives by default
                input.documentTimings.has(routeId)
                ? 'Ran on the server for this page'
                : 'Data from the server for this page',
      };
    }

    return {
      routeId,
      params,
      hasLoader: false,
      prefetched: false,
      summary: 'No loader',
    };
  });

  return { visit, routes };
}

/** A duration for display: `250 ms`, `1.2 s`. */
export function formatDuration(duration: number): string {
  if (duration >= 1000) return `${(duration / 1000).toFixed(1)} s`;
  return `${Math.round(duration)} ms`;
}

/** The line under the branch: how the page was reached. */
export function describeVisit(
  visit: PageVisit,
  mode: DevtoolsApp['mode'],
  serverLoaders: number
): string {
  if (visit.kind === 'first') {
    if (mode === 'static') return 'First page, built ahead of time';
    if (mode === 'single-page') return 'First page, rendered in the browser';
    return 'First page, rendered by the server';
  }

  const navigation = visit.navigation!;
  const head =
    visit.kind === 'revalidation'
      ? `Revalidation, ${formatDuration(navigation.duration)}`
      : `Navigation from ${navigation.from}, ${formatDuration(navigation.duration)}`;
  if (visit.prefetched) return `${head}. Its data was read from a prefetch.`;
  if (visit.request && serverLoaders > 0) {
    const loaders =
      serverLoaders === 1
        ? 'one loader'
        : `${serverLoaders} loaders in parallel`;
    return `${head}. One data request, ${loaders} on the server.`;
  }
  return `${head}.`;
}
