// `pages()`: one Futon handler for page requests (RFC-0018, section 5). It
// matches the path, runs the loaders of the branch, answers redirects and
// errors, merges the headers and hands the result to a render function it
// receives, since rendering belongs to `rasengan` ([Decision 0011]). It also
// answers data requests, `<path>.data`, in turbo-stream (RFC-0018, section 6,
// Decision 0027).

import {
  compileRouter,
  type CompiledRoute,
} from '../building/compile-router.js';
import {
  convertMDXPageToPageComponent,
  isMDXPage,
} from '../building/define-router.js';
import {
  createMatcher,
  getResolveToMatches,
  type Matcher,
  type RouteMatch,
} from '../matcher/matcher.js';
import { resolveTo } from '../matcher/paths.js';
import { RouteErrorResponse } from '../model/route-error-response.js';
import { isRedirectResponse } from '../model/responses.js';
import type { RouterComponent } from '../model/router-component.js';
import type {
  HeadersFunction,
  LayoutComponent,
  Metadata,
  PageComponent,
  RouteLoaderFunction,
} from '../model/types.js';
import { loadRouteData, notFoundMetadata } from '../loading/route-data.js';
import { readRouteModule, type RouteModule } from '../loading/route-module.js';
import type { Context } from '@rasenganjs/futon';
import { encode } from '../turbo-stream/encode.js';
import {
  DATA_CONTENT_TYPE,
  DATA_MARKER_HEADER,
  ROUTES_PARAMETER,
  type DataRedirect,
} from '../model/data-protocol.js';

export { DATA_CONTENT_TYPE, DATA_MARKER_HEADER, ROUTES_PARAMETER };
import {
  createHydrationScripts,
  type HydrationScriptsComponent,
} from './hydration.js';

/** What `pages()` serves: the application's router. */
export interface PagesBuild {
  router: RouterComponent;
}

/**
 * The build, or a function that gives it on each request: the development
 * server reloads the router as its modules change.
 */
export type PagesBuildSource =
  PagesBuild | (() => PagesBuild | Promise<PagesBuild>);

/** A route of the matched branch, with what it matched. */
export type PageMatch = RouteMatch<CompiledRoute>;

/** What the render function receives: the page to render, ready. */
export interface PageContext {
  /** The request, made a GET for a HEAD request. */
  request: Request;
  url: URL;
  router: RouterComponent;
  /** The matched branch, from the root to the leaf. */
  matches: PageMatch[];
  /**
   * The data of each route whose loader ran without throwing, by route
   * identifier.
   */
  loaderData: Record<string, unknown>;
  /**
   * The error each error boundary renders, by the identifier of the route that
   * holds the boundary; `null` when nothing failed. Sanitized when
   * `sanitizeErrors` is on.
   */
  errors: Record<string, unknown> | null;
  /** The status of the response: 200, 404 for the not-found route, or the error's. */
  status: number;
  /** The headers of the response, `Content-Type` included. */
  headers: Headers;
  /**
   * The hydration data of the page in inline scripts, in turbo-stream: render
   * it once in the document, outside the element the browser hydrates.
   */
  HydrationScripts: HydrationScriptsComponent;
}

/** Turns a page into a response. `rasengan` gives it: the router does not render. */
export type PageRenderFunction = (page: PageContext) => Promise<Response>;

export interface PagesOptions {
  build: PagesBuildSource;
  render: PageRenderFunction;
  /**
   * Replaces errors by "Unexpected Server Error", without a stack, before they
   * reach the render function. On by default; the development server turns it
   * off.
   */
  sanitizeErrors?: boolean;
  /** Called with every error a loader or the render throws. Logs it by default. */
  onError?: (error: unknown, request: Request) => void;
  /** Called with every redirect a loader answers. */
  onRedirect?: (from: string, to: string, status: number) => void;
  /**
   * The answer when the second render throws too. A plain 500 "Unexpected
   * Server Error" by default; the development server shows its error page.
   */
  renderFallback?: (
    error: unknown,
    request: Request
  ) => Response | Promise<Response>;
  /**
   * Measures each loader and writes its duration in the `Server-Timing`
   * header of documents and data responses, as
   * `loader;desc="<route identifier>";dur=<milliseconds>` (RFC-0019,
   * section 4). Off by default; the development server turns it on.
   */
  timing?: boolean;
}

/**
 * The handler `pages()` returns: a Futon handler. Loaders receive its context
 * as `context`.
 */
export interface PagesHandler {
  (ctx: Pick<Context, 'request'> & Partial<Context>): Promise<Response>;
  /**
   * Renders one page for static generation (RFC-0018, section 6, ticket 10):
   * the loaders run once, and give both the document and the data response
   * the browser asks for on client navigation. The document marks the page as
   * static, so that the browser fetches the `.data` file without `_routes`.
   *
   * @param path The path of the page, with its search when it has one.
   * @param origin The origin of the URL loaders see.
   */
  prerender(path: string, origin?: string): Promise<PrerenderedPage>;
}

/** A page rendered for static generation. */
export interface PrerenderedPage {
  /**
   * The document: the rendered page, a redirect (3xx) or a plain 404 when no
   * route matches.
   */
  document: Response;
  /** The data response of the page, to write as its `.data` file. */
  data: Response;
}

/** The message that replaces errors when they are sanitized. */
const SANITIZED_MESSAGE = 'Unexpected Server Error';

/** What a data request asks for. */
export interface DataRequest {
  /** The URL of the page: without `.data` and without `_routes`. */
  url: URL;
  /** The routes whose loaders must run; `null` for every route of the branch. */
  routes: Set<string> | null;
}

/**
 * Reads a data request: `<path>.data`, or `<path>/_.data` for a path that ends
 * in `/`, with an optional `_routes` parameter that lists route identifiers
 * separated by commas. `null` for any other request.
 */
export function parseDataRequest(url: URL): DataRequest | null {
  const { pathname } = url;
  if (!pathname.endsWith('.data')) return null;

  const pageUrl = new URL(url);
  pageUrl.pathname = pathname.endsWith('/_.data')
    ? pathname.slice(0, -'_.data'.length)
    : pathname.slice(0, -'.data'.length) || '/';

  const listed = pageUrl.searchParams.get(ROUTES_PARAMETER);
  pageUrl.searchParams.delete(ROUTES_PARAMETER);

  return {
    url: pageUrl,
    routes:
      listed === null
        ? null
        : new Set(listed.split(',').filter((id) => id !== '')),
  };
}

// One route tree and one matcher per router, compiled on its first request
const compiled = new WeakMap<
  RouterComponent,
  { routes: CompiledRoute[]; matcher: Matcher<CompiledRoute> }
>();

function compiledOf(router: RouterComponent) {
  let entry = compiled.get(router);
  if (!entry) {
    const routes = compileRouter(router);
    entry = { routes, matcher: createMatcher(routes) };
    compiled.set(router, entry);
  }
  return entry;
}

/** A route that renders an error boundary: every layout and every page. */
function hasErrorBoundary(route: CompiledRoute): boolean {
  return route.type !== 'not-found';
}

/** The index of the nearest match, at `index` or above it, that holds an error boundary. */
function boundaryIndex(matches: PageMatch[], index: number): number {
  for (let i = index; i >= 0; i--) {
    if (hasErrorBoundary(matches[i].route)) return i;
  }
  return 0;
}

/** What a loaded route gives: its component, its loader and its headers. */
interface LoadedRoute {
  component?: LayoutComponent | PageComponent;
  loader?: RouteLoaderFunction;
  headers?: HeadersFunction;
  /**
   * A client loader and no loader (RFC-0020, ticket 04): the route has no data
   * from the server. Its client loader runs after hydration, and the document
   * shows its `Pending` meanwhile.
   */
  clientOnly?: boolean;
}

async function loadRoute(route: CompiledRoute): Promise<LoadedRoute> {
  // Configuration-based routing: `Page.loader`, isomorphic (RFC-0018, section 3)
  if (route.component) {
    return {
      component: route.component,
      loader: route.component.loader,
      headers: route.component.headers,
    };
  }
  if (!route.module) return {};

  // File-based routing: `export const loader` first, then `Page.loader`
  const parts = readRouteModule(
    (await route.module()) as RouteModule,
    route.source
  );
  let component = parts.component;

  if (!component) {
    console.warn(
      `${route.type === 'layout' ? 'Layout' : 'Page'} component is not exported by default from: ${route.source}`
    );
    return {};
  }

  // An MDX page carries type "MDXPageComponent", set by the @rasenganjs/mdx plugin
  if (route.type === 'page' && isMDXPage(component)) {
    component = await convertMDXPageToPageComponent(
      component as unknown as { type: string; [key: string]: any }
    );
  }

  return {
    component,
    loader: parts.loader,
    headers: parts.headers,
    clientOnly: Boolean(parts.clientLoader) && !parts.loader,
  };
}

/**
 * One route of the branch: what its module gives, the outcome of its loader,
 * and how long the loader ran, in milliseconds, when it is measured.
 */
type RouteRun = [LoadedRoute, LoaderOutcome, number?];

/** The outcome of one route's loader. */
type LoaderOutcome =
  | { type: 'data'; data: unknown }
  | { type: 'none' }
  | { type: 'skipped' }
  | { type: 'redirect'; response: Response }
  | { type: 'error'; error: unknown };

async function runLoader(
  match: PageMatch,
  loaded: LoadedRoute,
  request: Request,
  context: Context | undefined
): Promise<LoaderOutcome> {
  const { route } = match;

  if (route.type === 'not-found') {
    return { type: 'data', data: { props: {}, meta: notFoundMetadata } };
  }

  const component = loaded.component;
  if (!component) return { type: 'none' };
  // No data: the browser runs the client loader
  if (loaded.clientOnly) return { type: 'skipped' };

  try {
    const result = await loadRouteData(
      {
        loader: loaded.loader,
        metadata: { ...component.metadata } as Metadata,
        isLayout: route.type === 'layout',
        source: route.source,
      },
      { params: match.params, request, context }
    );

    if (result instanceof Response)
      return { type: 'redirect', response: result };
    return { type: 'data', data: result };
  } catch (thrown) {
    if (isRedirectResponse(thrown))
      return { type: 'redirect', response: thrown };
    if (thrown instanceof Response) {
      return { type: 'error', error: await toRouteErrorResponse(thrown) };
    }
    return { type: 'error', error: thrown };
  }
}

/** A thrown `Response` that is not a redirect becomes a route error response. */
async function toRouteErrorResponse(
  response: Response
): Promise<RouteErrorResponse> {
  let data: unknown;
  try {
    const type = response.headers.get('Content-Type') ?? '';
    data = type.includes('application/json')
      ? await response.json()
      : await response.text();
  } catch {
    data = undefined;
  }
  return new RouteErrorResponse(response.status, response.statusText, data);
}

const schemePattern = /^[a-zA-Z][a-zA-Z\d+\-.]*:/;

/**
 * The location a loader redirects to, checked: a relative location resolves
 * against the route that redirected, an external one must carry its scheme
 * (`http:` or `https:`), and every other scheme is refused.
 */
export function resolveRedirectLocation(
  location: string,
  matches: PageMatch[],
  index: number,
  url: URL
): string {
  const trimmed = location.trim();

  // `//host` and `/\host` reach another origin without saying so
  if (/^[/\\]{2}/.test(trimmed)) {
    throw new Error(
      `Refused redirect to "${location}": write the scheme of an external location`
    );
  }

  if (schemePattern.test(trimmed)) {
    const target = new URL(trimmed);
    if (target.protocol !== 'http:' && target.protocol !== 'https:') {
      throw new Error(
        `Refused redirect to "${location}": the scheme ${target.protocol} is not allowed`
      );
    }
    return trimmed;
  }

  if (trimmed.startsWith('/')) return trimmed;

  const path = resolveTo(
    trimmed,
    getResolveToMatches(matches.slice(0, index + 1)),
    url.pathname
  );
  return path.pathname + path.search + path.hash;
}

function sanitize(error: unknown): unknown {
  if (error instanceof Error) {
    const sanitized = new Error(SANITIZED_MESSAGE);
    sanitized.stack = undefined;
    return sanitized;
  }
  return error;
}

function statusOf(error: unknown): number {
  return error instanceof RouteErrorResponse ? error.status : 500;
}

/** How long the browser keeps the data of a prefetch without `Cache-Control`. */
const PREFETCH_CACHE_CONTROL = 'private, max-age=5';

/** Whether the browser asks ahead of a navigation (`<link rel="prefetch">`). */
function isPrefetch(request: Request): boolean {
  const purpose =
    request.headers.get('Sec-Purpose') ??
    request.headers.get('Purpose') ??
    request.headers.get('X-Moz');
  return purpose?.includes('prefetch') ?? false;
}

function plainResponse(status: number, body: string): Response {
  return new Response(body, {
    status,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}

/** A HEAD request keeps the status and the headers, without a body. */
function withoutBody(response: Response): Response {
  response.body?.cancel().catch(() => {});
  return new Response(null, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });
}

/** Adds the marker header, on a copy when the headers cannot change. */
function withMarker(response: Response): Response {
  try {
    response.headers.set(DATA_MARKER_HEADER, 'yes');
    return response;
  } catch {
    const headers = new Headers(response.headers);
    headers.set(DATA_MARKER_HEADER, 'yes');
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  }
}

/** The loaders of a branch, run: what a document and a data response are made of. */
interface Evaluated {
  url: URL;
  matches: PageMatch[];
  outcomes: RouteRun[];
  redirect: CheckedRedirect | null;
}

/** A redirect answered by a loader, checked. */
interface CheckedRedirect {
  location: string;
  status: number;
  headers: Headers;
}

/**
 * The handler of page requests (RFC-0018, section 5), to install as the
 * fallback of a Futon application: `app.fallback(pages({ build, render }))`.
 *
 * For each request: match the path (no route: a plain 404); run the loaders
 * of the branch in parallel; answer a redirect (thrown `redirect()` or a
 * `redirect` key); put an error at the nearest error boundary, with its status
 * (`notFound()` gives 404, any other error 500); merge the `headers` of the
 * routes from the root to the leaf; render, with the hydration data in
 * turbo-stream. When rendering throws, the page is rendered once more with the
 * error at the deepest error boundary; when that throws too, the answer is a
 * plain 500.
 *
 * A data request (`<path>.data`, RFC-0018, section 6) runs the loaders the
 * same way, only those named by `_routes` when it is given, and answers a
 * turbo-stream that maps each route identifier to `{ data }` or `{ error }`; a
 * redirect answers 202 with `{ redirect, status, replace, reload }`. Every
 * response carries `X-Rasengan-Data: yes`.
 */
/**
 * One entry of `Server-Timing` for a loader. The identifier of the route is
 * percent-encoded: `desc` is a quoted string, which brackets, quotes and
 * characters outside Latin would break.
 */
export function loaderTiming(routeId: string, duration: number): string {
  return `loader;desc="${encodeURIComponent(routeId)}";dur=${duration.toFixed(1)}`;
}

export function pages(options: PagesOptions): PagesHandler {
  const {
    build,
    render,
    sanitizeErrors = true,
    onError = (error) => console.error(error),
    onRedirect,
    renderFallback = () => plainResponse(500, SANITIZED_MESSAGE),
    timing = false,
  } = options;

  const handlePage = async function handlePage(
    ctx: Pick<Context, 'request'> & Partial<Context>
  ): Promise<Response> {
    const original = ctx.request;
    const isHead = original.method === 'HEAD';
    const request = isHead
      ? new Request(original.url, {
          method: 'GET',
          headers: original.headers,
          signal: original.signal,
        })
      : original;

    const response = withMarker(await answer(request, ctx as Context));
    return isHead ? withoutBody(response) : response;
  } as PagesHandler;

  handlePage.prerender = async (path, origin = 'http://localhost') => {
    const { router } = typeof build === 'function' ? await build() : build;
    const { matcher } = compiledOf(router);
    const request = new Request(new URL(path, origin), { method: 'GET' });
    const context = undefined as unknown as Context;

    const evaluated = await evaluate(request, context, matcher, null);
    if (!evaluated) {
      return {
        document: withMarker(plainResponse(404, 'Not found')),
        data: withMarker(dataResponse({}, 404, new Headers(), request)),
      };
    }

    return {
      data: withMarker(dataFrom(evaluated, request, false)),
      document: withMarker(
        await documentFrom(evaluated, request, router, true)
      ),
    };
  };

  return handlePage;

  async function answer(request: Request, context: Context): Promise<Response> {
    const { router } = typeof build === 'function' ? await build() : build;
    const { matcher } = compiledOf(router);
    const requestUrl = new URL(request.url);

    const dataRequest = parseDataRequest(requestUrl);
    if (dataRequest) {
      // Loaders see the URL of the page, without `.data` and `_routes`
      const pageRequest = new Request(dataRequest.url, {
        method: 'GET',
        headers: request.headers,
        signal: request.signal,
      });
      return answerData(pageRequest, context, matcher, dataRequest.routes);
    }

    return answerDocument(request, context, router, matcher);
  }

  /** Loads the routes, then runs their loaders, all in parallel. */
  function runBranch(
    matches: PageMatch[],
    request: Request,
    context: Context,
    routes: Set<string> | null = null
  ): Promise<RouteRun[]> {
    return Promise.all(
      matches.map(async (match): Promise<RouteRun> => {
        if (routes && !routes.has(match.route.id)) {
          return [{}, { type: 'skipped' }];
        }
        let loaded: LoadedRoute;
        try {
          loaded = await loadRoute(match.route);
        } catch (error) {
          return [{}, { type: 'error', error }];
        }
        // Only the loader: the time to load the module of the route is left
        // out, as are the not-found route and routes without a loader
        if (!timing || !loaded.loader || match.route.type === 'not-found') {
          return [loaded, await runLoader(match, loaded, request, context)];
        }
        const start = performance.now();
        const outcome = await runLoader(match, loaded, request, context);
        return [loaded, outcome, performance.now() - start];
      })
    );
  }

  /**
   * The first redirect of the branch, checked. A refused location becomes the
   * error of its route.
   */
  function firstRedirect(
    outcomes: RouteRun[],
    matches: PageMatch[],
    url: URL
  ): CheckedRedirect | null {
    for (let i = 0; i < outcomes.length; i++) {
      const outcome = outcomes[i][1];
      if (outcome.type !== 'redirect') continue;

      const status = outcome.response.status;
      try {
        const location = resolveRedirectLocation(
          outcome.response.headers.get('Location')!,
          matches,
          i,
          url
        );
        onRedirect?.(url.pathname + url.search, location, status);
        return {
          location,
          status,
          headers: new Headers(outcome.response.headers),
        };
      } catch (error) {
        outcomes[i][1] = { type: 'error', error };
      }
    }
    return null;
  }

  /** The `headers` of the routes, merged from the root to the leaf. */
  function mergeHeaders(
    outcomes: RouteRun[],
    matches: PageMatch[],
    loaderData: Record<string, unknown>,
    request: Request
  ): Headers {
    const headers = new Headers();
    for (let i = 0; i < matches.length; i++) {
      const headersOf = outcomes[i][0].headers;
      if (!headersOf) continue;
      const routeId = matches[i].route.id;
      try {
        const routeHeaders = new Headers(
          headersOf({
            params: matches[i].params,
            request,
            loaderData: loaderData[routeId],
          })
        );
        routeHeaders.forEach((value, key) => headers.set(key, value));
      } catch (error) {
        onError(error, request);
      }
    }
    return headers;
  }

  /**
   * Adds the duration of each measured loader to `Server-Timing`, after what
   * the routes or the redirect already put there.
   */
  function addTiming(
    headers: Headers,
    outcomes: RouteRun[],
    matches: PageMatch[]
  ): Headers {
    for (let i = 0; i < matches.length; i++) {
      const duration = outcomes[i][2];
      if (duration === undefined) continue;
      headers.append(
        'Server-Timing',
        loaderTiming(matches[i].route.id, duration)
      );
    }
    return headers;
  }

  /** A data response: the turbo-stream of `value`. */
  function dataResponse(
    value: unknown,
    status: number,
    headers: Headers,
    request: Request
  ): Response {
    headers.set('Content-Type', DATA_CONTENT_TYPE);
    return new Response(
      encode(value, { signal: request.signal, sanitizeErrors }),
      { status, headers }
    );
  }

  /**
   * Matches the path of the request and runs the loaders of the branch (only
   * those of `routes` when it is given), then picks the first redirect.
   * `null` when no route matches.
   */
  async function evaluate(
    request: Request,
    context: Context,
    matcher: Matcher<CompiledRoute>,
    routes: Set<string> | null
  ): Promise<Evaluated | null> {
    const url = new URL(request.url);
    const matches = matcher.match(url.pathname);
    if (!matches) return null;

    const outcomes = await runBranch(matches, request, context, routes);
    const redirect = firstRedirect(outcomes, matches, url);
    return { url, matches, outcomes, redirect };
  }

  async function answerData(
    request: Request,
    context: Context,
    matcher: Matcher<CompiledRoute>,
    routes: Set<string> | null
  ): Promise<Response> {
    const evaluated = await evaluate(request, context, matcher, routes);
    if (!evaluated) return dataResponse({}, 404, new Headers(), request);
    const response = dataFrom(evaluated, request, true);
    // Asked by `<Link prefetch>`: kept long enough for the click that follows,
    // unless the route decides otherwise with its `headers`
    if (
      response.ok &&
      isPrefetch(request) &&
      !response.headers.has('Cache-Control')
    ) {
      response.headers.set('Cache-Control', PREFETCH_CACHE_CONTROL);
    }
    return response;
  }

  /**
   * The data response of evaluated loaders.
   *
   * @param report Whether loader errors go to `onError`: not when the
   *   document of the same evaluation reports them.
   */
  function dataFrom(
    { url, matches, outcomes, redirect }: Evaluated,
    request: Request,
    report: boolean
  ): Response {
    // A redirect is never a 3xx: `fetch` would follow it by itself
    if (redirect) {
      const headers = addTiming(
        new Headers(redirect.headers),
        outcomes,
        matches
      );
      headers.delete('Location');
      const reload =
        schemePattern.test(redirect.location) &&
        new URL(redirect.location).origin !== url.origin;
      const body: DataRedirect = {
        redirect: redirect.location,
        status: redirect.status,
        replace: false,
        reload,
      };
      return dataResponse(body, 202, headers, request);
    }

    // Each route that ran: its data or its error, where it was thrown
    const body: Record<string, { data: unknown } | { error: unknown }> = {};
    const loaderData: Record<string, unknown> = {};
    let status = 200;
    let failed = false;

    for (let i = 0; i < matches.length; i++) {
      const outcome = outcomes[i][1];
      const route = matches[i].route;

      if (outcome.type === 'data') {
        body[route.id] = { data: outcome.data };
        loaderData[route.id] = outcome.data;
        if (!failed && route.type === 'not-found') status = 404;
      } else if (outcome.type === 'error') {
        if (report && !(outcome.error instanceof RouteErrorResponse)) {
          onError(outcome.error, request);
        }
        body[route.id] = { error: outcome.error };
        if (!failed) {
          failed = true;
          status = statusOf(outcome.error);
        }
      }
    }

    const headers = addTiming(
      mergeHeaders(outcomes, matches, loaderData, request),
      outcomes,
      matches
    );
    return dataResponse(body, status, headers, request);
  }

  async function answerDocument(
    request: Request,
    context: Context,
    router: RouterComponent,
    matcher: Matcher<CompiledRoute>
  ): Promise<Response> {
    const evaluated = await evaluate(request, context, matcher, null);
    if (!evaluated) return plainResponse(404, 'Not found');
    return documentFrom(evaluated, request, router, false);
  }

  /**
   * The document of evaluated loaders.
   *
   * @param staticBuild Whether the page is generated at build time: its
   *   hydration data says so to the browser.
   */
  async function documentFrom(
    { url, matches, outcomes, redirect }: Evaluated,
    request: Request,
    router: RouterComponent,
    staticBuild: boolean
  ): Promise<Response> {
    if (redirect) {
      const headers = addTiming(
        new Headers(redirect.headers),
        outcomes,
        matches
      );
      headers.set('Location', redirect.location);
      return new Response(null, { status: redirect.status, headers });
    }

    // Data and errors
    const loaderData: Record<string, unknown> = {};
    let errors: Record<string, unknown> | null = null;
    let status = 200;
    let failed = false;

    for (let i = 0; i < matches.length; i++) {
      const outcome = outcomes[i][1];
      const route = matches[i].route;

      if (outcome.type === 'data') {
        loaderData[route.id] = outcome.data;
        if (!failed && route.type === 'not-found') status = 404;
      } else if (outcome.type === 'error') {
        if (!(outcome.error instanceof RouteErrorResponse)) {
          onError(outcome.error, request);
        }
        const boundary = matches[boundaryIndex(matches, i)].route.id;
        errors ??= {};
        if (!(boundary in errors)) {
          errors[boundary] = sanitizeErrors
            ? sanitize(outcome.error)
            : outcome.error;
        }
        if (!failed) {
          failed = true;
          status = statusOf(outcome.error);
        }
      }
    }

    const headers = addTiming(
      mergeHeaders(outcomes, matches, loaderData, request),
      outcomes,
      matches
    );
    headers.set('Content-Type', 'text/html; charset=utf-8');

    // The hydration data follows the data and errors of each render
    const renderPage = (
      errors: Record<string, unknown> | null,
      status: number
    ) =>
      render({
        request,
        url,
        router,
        matches,
        loaderData,
        errors,
        status,
        headers,
        HydrationScripts: createHydrationScripts(
          { loaderData, errors },
          { sanitizeErrors, signal: request.signal, staticBuild }
        ),
      });

    try {
      return await renderPage(errors, status);
    } catch (error) {
      onError(error, request);

      // A second render, with the error at the deepest error boundary
      const boundary =
        matches[boundaryIndex(matches, matches.length - 1)].route.id;
      try {
        return await renderPage(
          {
            ...errors,
            [boundary]: sanitizeErrors ? sanitize(error) : error,
          },
          500
        );
      } catch (secondError) {
        onError(secondError, request);
        return renderFallback(secondError, request);
      }
    }
  }
}
