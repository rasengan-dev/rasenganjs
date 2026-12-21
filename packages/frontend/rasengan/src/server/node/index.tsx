import type { Context } from '@rasenganjs/futon';
import type { FunctionComponent } from 'react';
import { ManifestManager, ManifestEntry } from '../build/manifest.js';
import fs from 'node:fs';
import path from 'node:path';
import { RenderStreamFunction } from '../../entries/server/entry.server.js';
import { isDataRequest } from '../dev/utils.js';
import { handleRouterDataRequest } from '../dev/handlers.js';
import { pages } from '@rasenganjs/router/server';
import { renderWithReactRouter } from '../pages/react-router-render.js';
import { createConfigRedirects } from '../pages/config-redirects.js';
import { logRedirection } from '../../core/utils/log.js';
import { OptimizedAppConfig } from '../../core/config/type.js';
import { resolvePath } from '../../core/config/utils/path.js';
import { BuildOptions } from '../build/index.js';
import type { RouterComponent } from '@rasenganjs/router';
import type { AppProps } from '../../core/types.js';
import type { TemplateProps } from '../../routing/types.js';

interface CreateRequestHandlerOptions {
  build: BuildOptions;
  /**
   * Pre-loaded build artifacts, bypassing every dynamic import() and
   * filesystem read this function (and, transitively, entry.server's
   * render()) would otherwise do. Required on runtimes with no
   * filesystem and no dynamic import-by-path support (Cloudflare
   * Workers) — every other caller (Vercel, Netlify, @rasenganjs/serve,
   * the dev server) omits this and keeps today's exact behavior
   * (RFC-0009 §Detailed Design 1).
   */
  modules?: {
    entryServer: { render: RenderStreamFunction };
    appRouter: RouterComponent;
    config: OptimizedAppConfig;
    manifest: Record<string, ManifestEntry>;
    app: FunctionComponent<AppProps>;
    template: FunctionComponent<TemplateProps>;
  };
}

/**
 * This function is responsible for creating a request handler for the server.
 *
 * Returns a plain WinterCG-style handler — `(ctx) => Promise<Response>` —
 * with its own top-level try/catch producing a sanitized 500 `Response`.
 * That safety net is independent of whichever futon `app.onError` (if
 * any) the caller happens to register above it, since this function
 * may be called directly without being wrapped in a Futon app at all
 * (e.g. from `@rasenganjs/serve`, or a bare script).
 * @param options
 * @returns
 */
export function createRequestHandler(options: CreateRequestHandlerOptions) {
  const { build: buildOptions, modules } = options;

  const manifest = new ManifestManager(
    modules
      ? modules.manifest
      : path.posix.join(
          buildOptions.buildDirectory,
          buildOptions.clientPathDirectory,
          buildOptions.manifestPathDirectory,
          'manifest.json'
        )
  );

  // The server entry and the application router: pre-loaded, or imported
  // from the build (imports are cached after the first request)
  const loadRender = async (): Promise<RenderStreamFunction> =>
    modules
      ? modules.entryServer.render
      : (
          await import(
            /* @vite-ignore */
            resolvePath(
              path.posix.join(
                buildOptions.buildDirectory,
                buildOptions.serverPathDirectory,
                buildOptions.entryServerPath
              )
            )
          )
        ).render;

  const loadAppRouter = async (): Promise<RouterComponent> =>
    modules
      ? modules.appRouter
      : (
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

  const loadConfig = (): OptimizedAppConfig => {
    if (modules) return modules.config;

    const configPath = path.posix.join(
      buildOptions.buildDirectory,
      buildOptions.clientPathDirectory,
      buildOptions.assetPathDirectory,
      'config.json'
    );

    if (!fs.existsSync(configPath)) {
      throw new Error(
        'No config.json file found in dist/client/assets, please make a build again by running "npm run build"'
      );
    }

    return JSON.parse(
      fs.readFileSync(configPath, 'utf-8').toString()
    ) as OptimizedAppConfig;
  };

  // Every page request goes through pages() (RFC-0018, ticket 06)
  const handlePages = pages({
    build: async () => ({ router: await loadAppRouter() }),
    render: async (page) =>
      renderWithReactRouter(page, await loadRender(), {
        // No route source reaches the manifest yet: the entry's assets only
        assets: manifest.generateMetaTags(undefined as unknown as string),
        buildOptions,
        modules: modules
          ? { App: modules.app, Template: modules.template }
          : undefined,
      }),
    sanitizeErrors: true,
    onRedirect: (from, to) => logRedirection(from, to),
  });

  return async function requestHandler(ctx: Context): Promise<Response> {
    const request = ctx.request;

    try {
      const config = loadConfig();

      // Redirects from the configuration, then data requests of React
      // Router's browser router (until RFC-0018, ticket 07), then pages
      return await createConfigRedirects(config.redirects)(ctx, async () => {
        if (isDataRequest(request)) {
          return handleRouterDataRequest(request, await loadAppRouter());
        }

        return handlePages(ctx);
      });
    } catch (error) {
      console.error(error);
      return new Response('Internal Server Error', { status: 500 });
    }
  };
}
