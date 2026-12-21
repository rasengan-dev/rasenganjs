// The redirects of the application configuration (`redirects` in
// `rasengan.config.js`), as a Futon middleware placed before `pages()`
// (RFC-0018, ticket 06).
import { redirect, type Middleware } from '@rasenganjs/futon';
import type { Redirect } from '../../core/config/type.js';
import { logRedirection } from '../../core/utils/log.js';

/**
 * Answers a configured redirect when the path and the search of the request
 * are exactly a redirect's `source`: 301 when it is permanent, 302 otherwise.
 *
 * @param redirects The redirects, or a function that gives them on each
 * request (the development server reads the configuration again).
 */
export function createConfigRedirects(
  redirects: Redirect[] | (() => Redirect[] | Promise<Redirect[]>)
): Middleware {
  return async (ctx, next) => {
    const list =
      typeof redirects === 'function' ? await redirects() : redirects;
    if (!list || list.length === 0) return next();

    // Mirrors Express's `req.originalUrl` (path + query, no origin).
    const url = new URL(ctx.request.url);
    const originalUrl = url.pathname + url.search;

    const found = list.find((entry) => entry.source === originalUrl);
    if (!found) return next();

    logRedirection(found.source, found.destination);
    return redirect(found.destination, found.permanent ? 301 : 302);
  };
}
