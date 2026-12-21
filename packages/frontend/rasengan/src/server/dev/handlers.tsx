import { createStaticHandler, StaticHandler } from 'react-router';
import {
  html as htmlResponse,
  notFound as notFoundResponse,
} from '@rasenganjs/futon';
import {
  compileRouter,
  createMatcher,
  type Matcher,
  type RouterComponent,
} from '@rasenganjs/router';
import { AppConfig } from '../../core/config/type.js';
import { stripDataSuffix } from './utils.js';
import { ModuleRunner } from 'vite/module-runner';
import { renderToString } from '../node/rendering.js';
import { TemplateLayout } from '../../entries/server/index.js';
import { generateRoutes, preloadMatches } from '../../routing/utils/index.js';

// One matcher per router, compiled on its first data request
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
 * Answers a data request (`.data` suffix or `Accept: application/json`) of
 * React Router's browser router, in development and in production, until the
 * data protocol of `pages()` replaces it (RFC-0018, ticket 07): a path that
 * matches no page answers 404; otherwise React Router's static handler runs
 * the loader of the matched route.
 *
 * @param request The data request.
 * @param router The application's router.
 */
export async function handleRouterDataRequest(
  request: Request,
  router: RouterComponent
): Promise<Response> {
  const pathname = stripDataSuffix(new URL(request.url).pathname);

  if (!matcherOf(router).match(pathname)) {
    return notFoundResponse('Not found');
  }

  const routes = generateRoutes(router);
  await preloadMatches(pathname, routes);

  return handleDataRequest(request, createStaticHandler(routes));
}

/**
 * Handle a React Router data request (`.data` / `Accept: application/json`)
 * by dispatching straight to the matched route's action/loader.
 * @param request
 * @param handler
 * @returns
 */
export async function handleDataRequest(
  request: Request,
  handler: StaticHandler
): Promise<Response> {
  const url = new URL(request.url);
  url.pathname = stripDataSuffix(url.pathname);

  // 1. we don't want to proxy the browser request directly to our router, so we
  // make a new one.
  let newRequest =
    request.method === 'POST'
      ? new Request(url, {
          method: request.method,
          headers: request.headers,
          // @ts-expect-error this is valid, types are wrong
          body: new URLSearchParams(await request.formData()),
        })
      : new Request(url, {
          headers: request.headers,
        });

  // 2. get data from our router, queryRoute knows to call the action or loader
  // of the leaf route that matches
  let data: unknown;

  try {
    data = await handler.queryRoute(newRequest);
  } catch (result) {
    // React Router's queryRoute() throws (not returns) whenever the
    // matched loader/action result carries its own Response — a raw
    // `Response`/`redirect()`, or a `data(value, init)` with a non-default
    // status/headers (e.g. the catch-all route's 404) — regardless of
    // whether it's a success or an error. That thrown Response already
    // has the right status/headers/body; anything else is a genuine
    // error and should keep bubbling up to the caller's error handling.
    if (result instanceof Response) {
      return result;
    }

    throw result;
  }

  // 3. send the response
  return new Response(JSON.stringify(data), {
    headers: { 'Content-Type': 'application/json' },
  });
}

/**
 * Render the SPA shell (no SSR — `config.ssr === false`).
 * @param runner
 * @param options
 * @returns
 */
export async function handleSpaModeRequest(
  runner: ModuleRunner,
  options: { rootPath: string; __dirname: string; config: AppConfig }
): Promise<Response> {
  // Import Template
  const Template = (await runner.import(`${options.rootPath}/src/template`))
    .default;

  // Convert TemplateLayout to string
  const html = renderToString(
    <TemplateLayout Template={Template} isSpaMode={true} />
  );

  return htmlResponse(html, { status: 200 });
}
