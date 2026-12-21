import { ManifestManager } from '../build/manifest.js';
import fs from 'node:fs';
import path from 'node:path';
import { render } from '../../entries/server/entry.server.js';
import {
  compileRouter,
  listPaths,
  type RouterComponent,
} from '@rasenganjs/router';
import { pages } from '@rasenganjs/router/server';
import {
  concretePaths,
  convertSecondsToMinutes,
  dataFiles,
  filterRoutesForPrerender,
  logRenderedPagesGrouped,
} from './utils.js';
import { isStaticRedirectFromConfig } from '../dev/utils.js';
import { renderWithReactRouter } from '../pages/react-router-render.js';
import { OptimizedAppConfig } from '../../core/config/type.js';
import { BuildOptions } from '../build/index.js';
import ora from 'ora';
import { loadModuleSSR } from '../../core/config/utils/load-modules.js';
import { logRedirection } from '../../core/utils/log.js';
import chalk from 'chalk';

// Spinner
const spinner = (text: string) =>
  ora({
    text,
    spinner: 'dots',
    color: 'blue',
  });

interface PreRenderAppOptions {
  build: BuildOptions;
  outDir?: string;
  routes?: string[];
}

/**
 * This function prerenders all Rasengan routes into static HTML files.
 * It replaces the need for a runtime server and allows deployment to a CDN.
 */
export async function preRenderApp(options: PreRenderAppOptions) {
  try {
    const { build: buildOptions, outDir = 'static' } = options;

    // Start timer
    const start = Date.now();
    const createSpinner = spinner('Starting static pre-rendering...');

    // Ensure .rasengan directory exists
    const logDir = '.rasengan';
    if (!fs.existsSync(logDir)) {
      fs.mkdirSync(logDir, { recursive: true });
    }

    // Redirect console.log to a file
    const logStream = fs.createWriteStream(`${logDir}/prerender.log`, {
      flags: 'a',
    });

    const originalLog = console.log;
    console.log = (...args: any[]) => {
      logStream.write(args.join(' ') + '\n');
    };

    createSpinner.start();

    // Locate the assets directory
    const clientDir = path.posix.join(
      buildOptions.buildDirectory,
      buildOptions.clientPathDirectory
    );

    if (!fs.existsSync(clientDir)) {
      throw new Error(
        'No "dist/client" directory found. Please make sure to run "rasengan build".'
      );
    }

    // Prepare the static directory
    fs.mkdirSync(outDir, { recursive: true });

    // Read the content of dist/client
    const items = fs.readdirSync(clientDir, { recursive: true });
    const files: string[] = [];

    items.forEach((item) => {
      const fullPath = path.posix.join(path.resolve(clientDir), item as string);
      const stat = fs.statSync(fullPath);

      if (stat.isFile()) {
        files.push(item);
      } else {
        // Create this folder
        fs.mkdirSync(path.posix.join(path.resolve(outDir), item as string), {
          recursive: true,
        });
      }
    });

    for (const file of files) {
      const src = path.posix.join(clientDir, file as string);
      const dest = path.posix.join(outDir, file as string);

      fs.copyFileSync(src, dest);
    }

    // 1. Load build manifest
    const manifest = new ManifestManager(
      path.posix.join(
        clientDir,
        buildOptions.manifestPathDirectory,
        'manifest.json'
      )
    );

    // 2. Load app-router
    const AppRouter: RouterComponent = await (
      await loadModuleSSR(
        path.posix.join(
          buildOptions.buildDirectory,
          buildOptions.serverPathDirectory,
          'app.router.js'
        )
      )
    ).default;

    // 3. Load App Config
    const configPath = path.posix.join(
      clientDir, // dist or dist/client
      buildOptions.assetPathDirectory,
      'config.json'
    );
    const configData = fs.readFileSync(configPath, 'utf-8').toString();
    const config = JSON.parse(configData) as OptimizedAppConfig;

    // 4. The page handler of the router, as in production (RFC-0018, ticket
    // 10): each page is rendered with its data file
    const handlePages = pages({
      build: { router: AppRouter },
      render: (page) =>
        renderWithReactRouter(page, render, {
          // No route source reaches the manifest yet: the entry's assets only
          assets: manifest.generateMetaTags(undefined as unknown as string),
          buildOptions,
        }),
      sanitizeErrors: true,
      onRedirect: (from, to) => logRedirection(from, to),
    });

    // Every concrete path of the router, dynamic pages through generatePaths()
    const { paths: listed, error: staticError } = await listPaths(
      compileRouter(AppRouter)
    );
    const routes = concretePaths(listed, staticError);

    let routesToPrerender = routes;

    if (options.routes.length > 0) {
      routesToPrerender = filterRoutesForPrerender(options.routes, routes);
    }

    // The not-found page is written once, as 404.html: the one of the root
    const notFoundPath = routesToPrerender
      .filter((route) => route.endsWith('*'))
      .sort((a, b) => a.length - b.length)[0];

    const generatedFiles: string[] = [];
    const write = (file: string, content: string | Uint8Array) => {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, content);
      generatedFiles.push(path.relative(process.cwd(), file));
    };

    // 5. Render each path: its HTML file and its data files
    for (const route of routesToPrerender) {
      const isNotFound = route.endsWith('*');
      if (isNotFound && route !== notFoundPath) continue;

      createSpinner.text = `Rendering ${route}`;

      const redirectFound = await isStaticRedirectFromConfig(
        new Request(`http://localhost${route}`),
        config.redirects
      );
      if (redirectFound) {
        createSpinner.text = `Skipping redirect route: ${route}`;
        continue;
      }

      const { document, data } = await handlePages.prerender(route);

      if (isNotFound) {
        write(path.join(outDir, '404.html'), await document.text());
        continue;
      }

      // The data the browser fetches on client navigation: `<path>.data`,
      // and `<path>/_.data` for a URL that ends in "/"
      const dataBytes = new Uint8Array(await data.arrayBuffer());
      for (const file of dataFiles(route)) {
        write(path.join(outDir, file), dataBytes);
      }

      // A redirecting loader: a static server cannot answer a redirect, the
      // data file lets client navigation follow it
      if (document.status >= 300 && document.status < 400) {
        await document.body?.cancel();
        createSpinner.text = `Skipping redirect route: ${route}`;
        continue;
      }

      write(
        path.join(outDir, route === '/' ? '' : route, 'index.html'),
        await document.text()
      );
    }

    // End timer
    const end = Date.now();
    createSpinner.succeed(
      `${chalk.green(`${generatedFiles.length} page(s) successfully rendered in ${convertSecondsToMinutes((end - start) / 1000)}`)}`
    );
    createSpinner.stop();

    console.log = originalLog;

    // Log SSG outputs
    logRenderedPagesGrouped(generatedFiles);

    if (staticError.size > 0) {
      console.log(
        `❌  Some error(s) found: \n${Array.from(staticError).join('\n')}`
      );
    }

    return {
      // Check if the index page is prerendered
      isIndexPrerendered: routesToPrerender.some((route) => route === '/'),
    };
  } catch (error) {
    console.error(error);
    throw error;
  }
}
