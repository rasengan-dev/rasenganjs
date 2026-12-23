// The constants of the data protocol (RFC-0018, section 6, Decision 0027),
// shared by `pages()` on the server and the data strategy in the browser. They
// are part of the wire format: changing one breaks pages already loaded in a
// browser against a newer server.

/**
 * The header every response of `pages()` carries, so that the browser tells
 * them apart from the errors of a content delivery network or a proxy.
 */
export const DATA_MARKER_HEADER = 'X-Rasengan-Data';

/** The content type of data responses: a turbo-stream. */
export const DATA_CONTENT_TYPE = 'text/x-script';

/** The query parameter that names the routes whose loaders must run. */
export const ROUTES_PARAMETER = '_routes';

/** The body of a data response that redirects, answered with status 202. */
export interface DataRedirect {
  /** Where to go: a path of the application, or an absolute URL. */
  redirect: string;
  /** The status the loader chose for the redirect. */
  status: number;
  /** Whether the redirect replaces the current entry of the history. */
  replace: boolean;
  /** Whether the browser must load the target as a new document. */
  reload: boolean;
}

/** Whether a decoded data response body is a redirect. */
export function isDataRedirect(value: unknown): value is DataRedirect {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as DataRedirect).redirect === 'string' &&
    typeof (value as DataRedirect).status === 'number'
  );
}

/**
 * The URL of the data request of a page: `<path>.data`, or `<path>/_.data`
 * for a path that ends in `/`, with its search parameters and, when given,
 * `_routes`: the routes whose loaders must run.
 */
export function dataRequestUrl(
  pageUrl: URL | string,
  routes: readonly string[] | null = null
): URL {
  const url = new URL(pageUrl);
  url.pathname = url.pathname.endsWith('/')
    ? `${url.pathname}_.data`
    : `${url.pathname}.data`;
  url.hash = '';
  url.searchParams.delete(ROUTES_PARAMETER);
  if (routes) url.searchParams.set(ROUTES_PARAMETER, routes.join(','));
  return url;
}
