import { notFound } from '@rasenganjs/futon';
import type { Context, Middleware } from '@rasenganjs/futon';
import path from 'node:path';
import { resolvePath } from '../../core/config/utils/path.js';
import { BuildOptions } from '../build/index.js';
import { stripDataSuffix } from '../dev/utils.js';
import {
  compileRouter,
  createMatcher,
  type Matcher,
  type RouterComponent,
} from '@rasenganjs/router';

interface MatchRoutesGuardOptions {
  build: BuildOptions;
  /**
   * Pre-loaded router, bypassing the dynamic import() this middleware
   * would otherwise do — for runtimes with no filesystem and no
   * dynamic import-by-path support (Cloudflare Workers). Every other
   * caller omits this and keeps today's exact behavior
   * (RFC-0009 §Detailed Design 1).
   */
  modules?: { appRouter: RouterComponent };
}

// One matcher per router, compiled on its first request
const matchers = new WeakMap<RouterComponent, Matcher>();

function matcherOf(router: RouterComponent): Matcher {
  let matcher = matchers.get(router);
  if (!matcher) {
    matcher = createMatcher(compileRouter(router));
    matchers.set(router, matcher);
  }
  return matcher;
}

/**
 * Cheap structural-404 guard (RFC-0007 §3).
 *
 * A futon middleware — register it with `app.use(...)` ahead of the
 * SSR fallback (`app.fallback(ssrHandler)`). Matches the URL with the
 * router's matcher (RFC-0018, Decision 0026) against the app's compiled
 * route tree, and short-circuits with a `404` for any URL that doesn't
 * correspond to a page pattern at all: no loader, no render. The
 * matcher answers with the same route as React Router's, which still
 * renders the page (a test checks it on every playground).
 *
 * This only catches *structurally* unmatched URLs (bot scans,
 * malformed paths, typos in the path itself). A URL that matches a
 * route but whose content doesn't exist (e.g. a missing CMS slug) is
 * a content-level decision only that page's loader can make
 * (`throw new Response(..., { status: 404 })`) — this guard doesn't
 * (and can't) catch that case, by design.
 * @param options
 * @returns
 */
export function createMatchRoutesGuard(
  options: MatchRoutesGuardOptions
): Middleware {
  const { build: buildOptions, modules } = options;

  return async (ctx: Context, next) => {
    const AppRouter = modules
      ? modules.appRouter
      : await (
          await import(
            /* @vite-ignore */
            resolvePath(
              path.posix.join(
                buildOptions.buildDirectory,
                buildOptions.serverPathDirectory,
                'app.router.js'
              )
            )
          )
        ).default;

    const pathname = stripDataSuffix(new URL(ctx.request.url).pathname);

    if (!matcherOf(AppRouter).match(pathname)) {
      return notFound('Not found');
    }

    return next();
  };
}
