import { join } from 'node:path';
import http from 'node:http';
import type * as Vite from 'vite';
import { createServer as createViteServer } from 'vite';
import chalk from 'chalk';
import inquirer from 'inquirer';
import {
  Futon,
  logger as futonLogger,
  html as htmlResponse,
  json as jsonResponse,
  type Context,
  type Router,
} from '@rasenganjs/futon';
import {
  incomingToRequest,
  writeNodeResponse,
  loadNodeEnvFiles,
  getLoadedEnvFiles,
} from '@rasenganjs/runtime/adapters/node';
import { isHttpErrorLike } from '../node/api-router-middleware.js';
import { getDevModuleRunner } from './module-runner.js';

// Load utilities functions
import { generateRandomPort, isDataRequest, logServerInfo } from './utils.js';
import {
  getDirname,
  loadModuleSSR,
} from '../../core/config/utils/load-modules.js';

import { RouterComponent, type AppConfig } from '../../index.js';
import { handleRouterDataRequest, handleSpaModeRequest } from './handlers.js';
import { pages, type PagesHandler } from '@rasenganjs/router/server';
import { renderWithReactRouter } from '../pages/react-router-render.js';
import { createConfigRedirects } from '../pages/config-redirects.js';
import { logRedirection } from '../../core/utils/log.js';
import { renderErrorPage } from '../../entries/server/error-template.js';

type ServerError = Error & { code: string };

/**
 * The page handler of the development server: `pages()` (RFC-0018, ticket
 * 06), with the router and the render entry imported through the dev
 * server's module runner on each request, so that edits are picked up. Errors
 * are not sanitized.
 * @param viteDevServer
 * @param options
 */
function createDevPagesHandler(
  viteDevServer: Vite.ViteDevServer,
  options: { rootPath: string; __dirname: string }
): PagesHandler {
  const runner = () => getDevModuleRunner(viteDevServer);

  return pages({
    build: async () => ({
      // File-based routing gives the router as a promise
      router: (await (
        await runner().import(join(`${options.rootPath}/src/app/app.router`))
      ).default) as RouterComponent,
    }),
    render: async (page) => {
      const { render } = await runner().import(
        join(`${options.__dirname}./../../entries/server/entry.server.js`)
      );
      return renderWithReactRouter(page, render);
    },
    sanitizeErrors: false,
    onError(error) {
      if (error instanceof Error) viteDevServer.ssrFixStacktrace(error);
      console.error(error);
    },
    onRedirect: (from, to) => logRedirection(from, to),
    // When the error boundary cannot render either: the development error page
    renderFallback: (error) =>
      htmlResponse(renderErrorPage(error as Error), { status: 500 }),
  });
}

/**
 * The SSR catch-all — registered as `app.fallback(...)`, so it
 * receives every request that doesn't match a route Futon itself
 * knows about (rasengan registers none, see RFC-0007 §3). Page
 * requests go to `pages()`; data requests of React Router's browser
 * router keep their own handler until RFC-0018, ticket 07.
 * @param ctx
 * @param viteDevServer
 * @param options
 */
async function ssrHandler(
  ctx: Context,
  viteDevServer: Vite.ViteDevServer,
  handlePages: PagesHandler,
  options: { rootPath: string; __dirname: string; config: AppConfig }
): Promise<Response> {
  const request = ctx.request;

  // Shared across requests, so user modules are evaluated once per dev
  // session (see getDevModuleRunner)
  const runner = getDevModuleRunner(viteDevServer);

  if (!options.config.ssr) {
    // handling spa mode here
    return await handleSpaModeRequest(runner, options);
  }

  if (isDataRequest(request)) {
    const AppRouter: RouterComponent = await (
      await runner.import(join(`${options.rootPath}/src/app/app.router`))
    ).default;

    return await handleRouterDataRequest(request, AppRouter);
  }

  return await handlePages(ctx);
}

/**
 * Dispatches requests under `_api/`'s configured prefix (RFC-0008) to
 * the live `virtual:rasengan/api-router` module, imported through the
 * dev server's shared SSR module runner (same as `ssrHandler` does for
 * `app.router`): `_api/` modules are evaluated once, so module-level
 * state survives between requests, and Vite's HMR invalidates them on
 * edit, so changes are picked up without a rebuild.
 *
 * Self-contained under the prefix: an unmatched path or an uncaught
 * handler error responds in JSON here, never falling through to
 * `ssrHandler`'s HTML error page.
 * @param ctx
 * @param next
 * @param viteDevServer
 * @param config
 */
async function apiRouterDevMiddleware(
  ctx: Context,
  next: () => Promise<Response>,
  viteDevServer: Vite.ViteDevServer,
  config: AppConfig
): Promise<Response> {
  const prefix = config.api?.prefix ?? '/api';
  const pathname = new URL(ctx.request.url).pathname;

  if (!pathname.startsWith(prefix)) {
    return next();
  }

  const runner = getDevModuleRunner(viteDevServer);

  try {
    const ApiRouter: Router = await (
      await runner.import('virtual:rasengan/api-router')
    ).default;

    const dispatch = ApiRouter.middleware();

    return await dispatch(ctx, async () =>
      jsonResponse(
        { error: { message: 'Not Found', status: 404 } },
        { status: 404 }
      )
    );
  } catch (error) {
    console.error(error);
    viteDevServer.ssrFixStacktrace(error as Error);

    const status = isHttpErrorLike(error) ? error.status : 500;
    const message = isHttpErrorLike(error)
      ? error.message
      : ((error as Error)?.message ?? 'Internal Server Error');

    return jsonResponse({ error: { message, status } }, { status });
  }
}

/**
 * Handle server errors
 * @param err
 * @param options
 * @returns
 */
async function errorHandler(
  err: ServerError,
  options: {
    port: number;
    base: string;
    enableSearchingPort: boolean;
    config: AppConfig;
  }
) {
  const { port, base, enableSearchingPort, config } = options;

  const multiplicationSymbol = '×';

  // Handle PORT in use error
  if (err.code === 'EADDRINUSE') {
    const newPort = port + 1;

    console.error(
      chalk.red(
        `${chalk.bold.red(
          multiplicationSymbol
        )} Port ${port} is already in use. \n\n`
      )
    );

    // Check if user wants to use a different port
    if (!enableSearchingPort) {
      // Ask user if they want to use a different port
      const { useDifferentPort } = await inquirer.prompt([
        {
          type: 'confirm',
          name: 'useDifferentPort',
          message: `Do you want to use a different port?`,
        },
      ]);

      if (!useDifferentPort) {
        console.log(chalk.blue('Closing server... \n\n'));
        process.exit(0);
      }

      console.log(chalk.blue(`Trying port ${newPort}... \n\n`));

      return await createDevNodeServer({
        port: newPort,
        base,
        enableSearchingPort: true,
        config,
      });
    } else {
      console.log(chalk.blue(`Trying port ${newPort}... \n\n`));

      return await createDevNodeServer({
        port: newPort,
        base,
        enableSearchingPort,
        config,
      });
    }
  }
}

/**
 * This function is responsible for creating a server for the development environment.
 */
async function createDevNodeServer({
  port,
  base = '/',
  enableSearchingPort = false,
  config,
}: {
  port: number;
  base?: string;
  enableSearchingPort?: boolean;
  open?: boolean;
  config: AppConfig;
}) {
  // Get app path
  const rootPath = process.cwd();

  // RFC-0010: which .env* files actually exist, for the startup
  // banner below — display-only, doesn't re-load or re-apply anything
  // (already done once at the top of launchDevNodeServer()).
  const envFiles = await getLoadedEnvFiles(rootPath, 'development');

  // Get directory full path
  const __dirname = await getDirname(import.meta.url);

  // Initialize a vite dev server as middleware
  const viteDevServer = await createViteServer({
    server: {
      middlewareMode: true,
      hmr: {
        // TODO: Find a way to use a random port
        port: generateRandomPort(),
        overlay: false,
      },
    },
    base,
    configFile: `${rootPath}/node_modules/rasengan/vite.config.ts`, // Path: [...]/node_modules/rasengan/vite.config.ts
  });

  // Futon app — owns the SSR pipeline (middleware + fallback + error
  // handling). Vite's own Connect-style dev middleware is handled
  // one layer up (see the raw http.createServer below): it needs
  // genuine Node req/res objects, which Futon's Web-API-only Context
  // can't provide, so it isn't wrapped as a Futon middleware.
  const app = new Futon();

  // Populates ctx.runtime.server for every request — the same
  // one-time call a RuntimeAdapter's serve() would make (see
  // RFC-0007 §9). Not routed through NodeDevAdapter itself: its
  // built-in HTTP listener has no hook for giving Vite's Connect
  // middleware first crack at a request with genuine Node req/res.
  app.configureServer({
    preset: 'node',
    mode: 'development',
    port,
    host: '0.0.0.0',
    rootDir: rootPath,
  });

  app.use(futonLogger());
  app.use((ctx, next) =>
    apiRouterDevMiddleware(ctx, next, viteDevServer, config)
  );

  // Redirects from the configuration, before pages (RFC-0018, ticket 06)
  app.use(
    createConfigRedirects(async () => (await config.redirects?.()) ?? [])
  );

  const handlePages = createDevPagesHandler(viteDevServer, {
    rootPath,
    __dirname,
  });

  app.fallback((ctx) =>
    ssrHandler(ctx, viteDevServer, handlePages, {
      rootPath,
      __dirname,
      config,
    })
  );

  app.onError(async (error) => {
    console.error(error);

    viteDevServer.ssrFixStacktrace(error);

    const html = renderErrorPage(error);

    return htmlResponse(html, { status: 500 });
  });

  // Raw Node HTTP server: give Vite's Connect middleware first crack
  // at every request with real req/res (asset transforms, source
  // maps, static files, ...); only requests it doesn't handle
  // (`next()` called with no response written) are converted to a
  // Web Request and handed to Futon.
  const server = http.createServer((req, res) => {
    viteDevServer.middlewares(req, res, async (err?: unknown) => {
      if (err) {
        console.error(err);
        if (!res.headersSent) res.writeHead(500);
        res.end('Internal Server Error');
        return;
      }

      try {
        const request = await incomingToRequest(req);
        const response = await app.fetch(request);
        await writeNodeResponse(res, response);
      } catch (error) {
        // Last-resort safety net — app.fetch() already catches
        // everything via app.onError() above.
        console.error(error);
        if (!res.headersSent) res.writeHead(500);
        res.end('Internal Server Error');
      }
    });
  });

  // Start http server
  server.listen(port, () => {
    setTimeout(() => {
      logServerInfo(port, config.server?.development?.open, envFiles);
    }, 100);
  });

  // Handle errors
  server.on('error', async (err: ServerError) => {
    await errorHandler(err, {
      port,
      base,
      enableSearchingPort,
      config,
    });
  });
}

// Launch server
(async function launchDevNodeServer() {
  const rootPath = process.cwd();

  // RFC-0010: load .env* into process.env before importing anything
  // user-authored — rasengan.config.js (loaded right below) and every
  // _routes/_api module (loaded lazily, on first request, by the dev
  // server's shared SSR module runner, see getDevModuleRunner) can
  // then read process.env.X like any other Node app, with no manual
  // dotenv usage required.
  await loadNodeEnvFiles(rootPath, 'development');

  // Format config path
  const configPath = join(`${rootPath}/rasengan.config.js`);

  // Get config
  const configHandler = await (await loadModuleSSR(configPath)).default;

  // console.log({ configHandler });

  const config = await configHandler();

  const port =
    (process.env.PORT && Number(process.env.PORT)) ||
    config.server?.development?.port ||
    5320;
  const base = process.env.BASE || '/';

  await createDevNodeServer({
    port,
    base,
    config,
  });
})();
