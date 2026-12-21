// `pages()`: one Futon handler for page requests (RFC-0018, section 5). It
// matches the path, runs the loaders of the branch, answers redirects and
// errors, merges the headers and hands the result to a render function it
// receives, since rendering belongs to `rasengan` ([Decision 0011]).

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
} from '../model/types.js';
import { loadRouteData, notFoundMetadata } from '../loading/route-data.js';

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
}

/** The handler `pages()` returns: a Futon handler, which only reads the request. */
export type PagesHandler = (ctx: { request: Request }) => Promise<Response>;

/** The message that replaces errors when they are sanitized. */
const SANITIZED_MESSAGE = 'Unexpected Server Error';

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

/** What a loaded route gives: its component and the module it came from. */
interface LoadedRoute {
  component?: LayoutComponent | PageComponent;
  headers?: HeadersFunction;
}

async function loadRoute(route: CompiledRoute): Promise<LoadedRoute> {
  if (route.component) {
    return { component: route.component, headers: route.component.headers };
  }
  if (!route.module) return {};

  const module = (await route.module()) as Record<string, any>;
  let component = module.default as PageComponent | undefined;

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
    headers:
      component.headers ?? (module.headers as HeadersFunction | undefined),
  };
}

/** The outcome of one route's loader. */
type LoaderOutcome =
  | { type: 'data'; data: unknown }
  | { type: 'none' }
  | { type: 'redirect'; response: Response }
  | { type: 'error'; error: unknown };

async function runLoader(
  match: PageMatch,
  loaded: LoadedRoute,
  request: Request
): Promise<LoaderOutcome> {
  const { route } = match;

  if (route.type === 'not-found') {
    return { type: 'data', data: { props: {}, meta: notFoundMetadata } };
  }

  const component = loaded.component;
  if (!component) return { type: 'none' };

  try {
    const result = await loadRouteData(
      {
        loader: component.loader,
        metadata: { ...component.metadata } as Metadata,
        isLayout: route.type === 'layout',
        source: route.source,
      },
      { params: match.params, request }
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

/**
 * The handler of page requests (RFC-0018, section 5), to install as the
 * fallback of a Futon application: `app.fallback(pages({ build, render }))`.
 *
 * For each request: match the path (no route: a plain 404); run the loaders
 * of the branch in parallel; answer a redirect (thrown `redirect()` or a
 * `redirect` key); put an error at the nearest error boundary, with its status
 * (`notFound()` gives 404, any other error 500); merge the `headers` of the
 * routes from the root to the leaf; render. When rendering throws, the page is
 * rendered once more with the error at the deepest error boundary; when that
 * throws too, the answer is a plain 500.
 */
export function pages(options: PagesOptions): PagesHandler {
  const {
    build,
    render,
    sanitizeErrors = true,
    onError = (error) => console.error(error),
    onRedirect,
    renderFallback = () => plainResponse(500, SANITIZED_MESSAGE),
  } = options;

  return async function handlePage(ctx): Promise<Response> {
    const original = ctx.request;
    const isHead = original.method === 'HEAD';
    const request = isHead
      ? new Request(original.url, {
          method: 'GET',
          headers: original.headers,
          signal: original.signal,
        })
      : original;

    const response = await answer(request);
    return isHead ? withoutBody(response) : response;
  };

  async function answer(request: Request): Promise<Response> {
    const { router } = typeof build === 'function' ? await build() : build;
    const { matcher } = compiledOf(router);
    const url = new URL(request.url);

    const matches = matcher.match(url.pathname);
    if (!matches) return plainResponse(404, 'Not found');

    // Load the routes, then run their loaders, all in parallel
    const outcomes = await Promise.all(
      matches.map(async (match): Promise<[LoadedRoute, LoaderOutcome]> => {
        let loaded: LoadedRoute;
        try {
          loaded = await loadRoute(match.route);
        } catch (error) {
          return [{}, { type: 'error', error }];
        }
        return [loaded, await runLoader(match, loaded, request)];
      })
    );

    // The first redirect of the branch wins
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
        const headers = new Headers(outcome.response.headers);
        headers.set('Location', location);
        return new Response(null, { status, headers });
      } catch (error) {
        outcomes[i][1] = { type: 'error', error };
      }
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

    // Headers, from the root to the leaf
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
    headers.set('Content-Type', 'text/html; charset=utf-8');

    const page: PageContext = {
      request,
      url,
      router,
      matches,
      loaderData,
      errors,
      status,
      headers,
    };

    try {
      return await render(page);
    } catch (error) {
      onError(error, request);

      // A second render, with the error at the deepest error boundary
      const boundary =
        matches[boundaryIndex(matches, matches.length - 1)].route.id;
      try {
        return await render({
          ...page,
          errors: {
            ...page.errors,
            [boundary]: sanitizeErrors ? sanitize(error) : error,
          },
          status: 500,
        });
      } catch (secondError) {
        onError(secondError, request);
        return renderFallback(secondError, request);
      }
    }
  }
}
