import type { Middleware } from '@rasenganjs/futon';
import type { RouterComponent } from '@rasenganjs/router';
import { BuildOptions } from '../build/index.js';

interface MatchRoutesGuardOptions {
  build: BuildOptions;
  modules?: { appRouter: RouterComponent };
}

/**
 * The former structural-404 guard (RFC-0007 §3), now the first step of
 * `pages()`, which `createRequestHandler()` calls (RFC-0018, ticket 06): a path
 * that matches no page answers 404 there, before any loader runs.
 *
 * Kept so that adapters built against an earlier `rasengan` keep working: the
 * middleware only calls `next()`.
 *
 * @deprecated `createRequestHandler()` already answers 404 for a path that
 * matches no page. Install it alone: `app.fallback(createRequestHandler(...))`.
 * @param _options Ignored.
 */
export function createMatchRoutesGuard(
  _options: MatchRoutesGuardOptions
): Middleware {
  return (_ctx, next) => next();
}
