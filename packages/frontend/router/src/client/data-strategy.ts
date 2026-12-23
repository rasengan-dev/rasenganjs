// Data requests from the browser (RFC-0018, section 6, Decision 0027, ticket
// 09): the data strategy of the browser engine. Among the routes to load, those
// whose loader runs on the server share one data request,
// `<path>.data?_routes=...`; the other routes (a client loader, an isomorphic
// `Page.loader`, a route without a loader) keep running their loader in the
// browser. A client loader gets the data of its route's server loader through
// `serverLoader()` (RFC-0020, ticket 03, Decision 0035).
// Adapted from React Router 8.5.5
// (packages/react-router/lib/dom/ssr/single-fetch.tsx,
// singleFetchLoaderNavigationStrategy, fetchAndDecodeViaTurboStream and
// unwrapSingleFetchResult), published under the MIT license; the notice is in
// THIRD_PARTY_NOTICES.md.

import {
  DATA_MARKER_HEADER,
  dataRequestUrl,
  isDataRedirect,
  type DataRedirect,
} from '../model/data-protocol.js';
import { RouteErrorResponse } from '../model/route-error-response.js';
import { decode } from '../turbo-stream/decode.js';
import type { RouterDataRequestEvent } from './router.js';

/** The result of one route, as the engine expects it. */
export interface DataStrategyResult {
  type: 'data' | 'error';
  result: unknown;
}

/** A matched route, as the engine hands it to the data strategy. */
export interface DataStrategyMatch {
  route: { id: string; loader?: unknown };
  /** Whether the loader of this route must run in this pass. */
  shouldCallHandler(defaultShouldRevalidate?: boolean): boolean;
  /**
   * Loads the lazy parts of the route, then calls `handlerOverride` with its
   * loader, or the loader itself when no override is given.
   */
  resolve(
    handlerOverride?: (handler: (ctx?: unknown) => unknown) => unknown
  ): Promise<DataStrategyResult>;
}

/** What the engine passes to the data strategy. */
export interface DataStrategyArgs {
  request: Request;
  matches: DataStrategyMatch[];
}

/** A data strategy: the results of the routes that loaded, by identifier. */
export type DataStrategy = (
  args: DataStrategyArgs
) => Promise<Record<string, DataStrategyResult>>;

export interface DataStrategyOptions {
  /** The `fetch` to send data requests with: the global one by default. */
  fetch?: typeof fetch;
  /**
   * Turns a route error read from the server into what the engine renders: a
   * `RouteErrorResponse` of the router becomes the engine's own class.
   */
  toError?: (error: unknown) => unknown;
  /**
   * Turns a redirect answered by the server into what the engine follows. By
   * default a `Response` with the status and a `Location` header.
   */
  toRedirect?: (redirect: DataRedirect) => unknown;
  /**
   * The site is static (RFC-0018, ticket 10): pages and their `.data` files
   * were written at build time, and a static file server may answer instead
   * of the router. The data request then asks for the whole file, without
   * `_routes`, and a file served without `X-Rasengan-Data` is read as the data
   * of the page; a missing one (an error status, or the HTML of a fallback
   * page) becomes a route error response.
   */
  static?: boolean;
  /**
   * Called with each data request once its first line is decoded (RFC-0019,
   * ticket 13): `hydrate()` gives the `observe` of the engine. What it throws
   * stays here.
   */
  observe?: (event: RouterDataRequestEvent) => void;
}

// A loader marked as running on the server. `Symbol.for`: the application
// bundle may hold its own copy of the router
const SERVER_LOADER = Symbol.for('rasengan.serverLoader');

/**
 * Marks the loader of a route whose data comes from the server: the data
 * strategy asks the server instead of calling it. Gives the loader back.
 */
export function markServerLoader<T extends (...args: any[]) => unknown>(
  loader: T
): T {
  (loader as unknown as Record<symbol, boolean>)[SERVER_LOADER] = true;
  return loader;
}

/** Whether a loader was marked with `markServerLoader()`. */
export function isServerLoader(loader: unknown): boolean {
  return (
    typeof loader === 'function' &&
    (loader as unknown as Record<symbol, unknown>)[SERVER_LOADER] === true
  );
}

/** What the data request of a navigation answered. */
type ServerAnswer =
  | { type: 'redirect'; redirect: DataRedirect }
  | { type: 'error'; error: unknown }
  | {
      type: 'routes';
      status: number;
      statusText: string;
      routes: Record<string, { data?: unknown; error?: unknown }>;
    };

interface Deferred {
  promise: Promise<void>;
  resolve: () => void;
}

function deferred(): Deferred {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => (resolve = r));
  return { promise, resolve };
}

/**
 * Creates the data strategy of the browser engine. On each
 * navigation, the routes to load whose loader is marked with
 * `markServerLoader()` share one `GET <path>.data`: `_routes` names them,
 * unless every route of the branch loads from the server. The turbo-stream it
 * answers gives each route its data or its error. A redirect (202) becomes the
 * redirect of each of these routes; a response without `X-Rasengan-Data` (a
 * proxy, a content delivery network) becomes a route error response with its
 * status. The other routes run their loader in the browser, with
 * `serverLoader()` among its arguments.
 */
export function createDataStrategy(
  options: DataStrategyOptions = {}
): DataStrategy {
  const {
    fetch: fetchData = (input, init) => globalThis.fetch(input, init),
    toError = (error) => error,
    toRedirect = defaultRedirect,
    static: staticBuild = false,
    observe,
  } = options;

  return async function dataStrategy({ request, matches }) {
    const loading = matches.filter((match) => match.shouldCallHandler());

    // A route knows whether its loader runs on the server once its lazy parts
    // are loaded: the data request waits until every route to load knows
    const serverRoutes: string[] = [];
    const decided = loading.map(deferred);
    const allDecided = Promise.all(decided.map((d) => d.promise));

    let answer: Promise<ServerAnswer> | undefined;
    const ask = () => {
      // A static file holds the data of every route of the page
      const everyRoute =
        staticBuild ||
        (serverRoutes.length === matches.length &&
          matches.every((match) => serverRoutes.includes(match.route.id)));
      answer ??= askServer(
        fetchData,
        request,
        everyRoute ? null : orderedIds(matches, serverRoutes),
        staticBuild,
        observe
      );
      return answer;
    };

    // The data of one route's server loader, for its client loader. A server
    // answers a request of its own (`_routes=<id>`): the shared request was
    // decided before the client loaders ran. A static site has one file for
    // the page, fetched once for the navigation.
    const fromServerFor = async (id: string): Promise<unknown> => {
      const answer = await (staticBuild
        ? ask()
        : askServer(fetchData, request, [id], false, observe));
      const value = unwrap(answer, id, toError, toRedirect);
      // A redirect is thrown, like a `redirect()` a loader throws
      if (answer.type === 'redirect') throw value;
      return value;
    };

    const results: Record<string, DataStrategyResult> = {};

    await Promise.all(
      loading.map(async (match, index) => {
        const id = match.route.id;
        try {
          results[id] = await match.resolve(async (handler) => {
            const fromServer = isServerLoader(match.route.loader);
            if (fromServer) serverRoutes.push(id);
            decided[index].resolve();
            await allDecided;

            if (!fromServer) {
              return handler({ serverLoader: () => fromServerFor(id) });
            }
            return unwrap(await ask(), id, toError, toRedirect);
          });
        } finally {
          // A route whose lazy parts failed to load never calls the override
          decided[index].resolve();
        }
      })
    );

    return results;
  };
}

/** The identifiers, in the order of the branch. */
function orderedIds(matches: DataStrategyMatch[], ids: string[]): string[] {
  return matches
    .map((match) => match.route.id)
    .filter((id) => ids.includes(id));
}

async function askServer(
  fetchData: typeof fetch,
  request: Request,
  routes: string[] | null,
  staticBuild: boolean,
  observe?: (event: RouterDataRequestEvent) => void
): Promise<ServerAnswer> {
  const url = dataRequestUrl(request.url, routes);
  const time = Date.now();
  const start = observe ? performance.now() : 0;
  const response = await fetchData(url, { signal: request.signal });

  // What was read, for the observer: never a second request
  const reportAnswer = (
    outcome: RouterDataRequestEvent['outcome'],
    value: unknown
  ) => {
    if (!observe) return;
    try {
      observe({
        type: 'data-request',
        time,
        duration: performance.now() - start,
        url: url.toString(),
        status: response.status,
        statusText: response.statusText,
        headers: [...response.headers],
        outcome,
        value,
      });
    } catch (error) {
      console.error('[rasengan] The observer of the router threw:', error);
    }
  };

  // Not an answer of the router: an error of something in between, or, on a
  // static site, the file written at build time
  const fromRouter = response.headers.has(DATA_MARKER_HEADER);
  const staticFile =
    staticBuild &&
    !fromRouter &&
    response.ok &&
    !(response.headers.get('Content-Type') ?? '').includes('text/html');

  if ((!fromRouter && !staticFile) || !response.body) {
    let text: string | undefined;
    try {
      text = await response.text();
    } catch {
      text = undefined;
    }
    reportAnswer('error', text);
    return {
      type: 'error',
      error: new RouteErrorResponse(response.status, response.statusText, text),
    };
  }

  const { value, done } = await decode(response.body);
  // A stream that breaks after its first line rejects the promises it holds
  done.catch(() => {});

  // A static file of a redirecting page is served with status 200
  if ((response.status === 202 || staticFile) && isDataRedirect(value)) {
    reportAnswer('redirect', value);
    return { type: 'redirect', redirect: value };
  }

  reportAnswer('data', value);

  return {
    type: 'routes',
    status: response.status,
    statusText: response.statusText,
    routes: (value ?? {}) as Record<
      string,
      { data?: unknown; error?: unknown }
    >,
  };
}

/** The result of one route: its data, or a throw that the engine catches. */
function unwrap(
  answer: ServerAnswer,
  id: string,
  toError: (error: unknown) => unknown,
  toRedirect: (redirect: DataRedirect) => unknown
): unknown {
  switch (answer.type) {
    case 'redirect':
      return toRedirect(answer.redirect);
    case 'error':
      throw toError(answer.error);
    case 'routes': {
      const entry = answer.routes[id];
      if (entry && 'error' in entry) throw toError(entry.error);
      if (entry && 'data' in entry) return entry.data;
      // The server ran no loader for this route: an error of the page as a
      // whole (no route matched), or a route without data
      if (answer.status >= 400) {
        throw toError(new RouteErrorResponse(answer.status, answer.statusText));
      }
      return null;
    }
  }
}

/** Set on a redirect `Response` when the target must load as a new document. */
export const REDIRECT_RELOAD_HEADER = 'X-Rasengan-Reload';
/** Set on a redirect `Response` when the redirect replaces the current entry. */
export const REDIRECT_REPLACE_HEADER = 'X-Rasengan-Replace';

function defaultRedirect(redirect: DataRedirect): Response {
  const headers = new Headers({ Location: redirect.redirect });
  // Read by the browser engine (ticket 12); React Router ignores them
  if (redirect.reload) headers.set(REDIRECT_RELOAD_HEADER, '1');
  if (redirect.replace) headers.set(REDIRECT_REPLACE_HEADER, '1');
  return new Response(null, { status: redirect.status, headers });
}
