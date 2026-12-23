// What a page or layout module of file-based routing gives the router
// (RFC-0018, section 2, Decision 0029): its component, its loader (the
// `loader` export first, then the deprecated `Page.loader`), its headers, its
// `generatePaths`, whether its loader runs on the server, and its client loader
// (RFC-0020, Decision 0035).

import type {
  GenerateStaticPathsFunction,
  HeadersFunction,
  LayoutComponent,
  PageComponent,
  RouteLoaderFunction,
} from '../model/types.js';
import type { AnyClientLoader } from '../model/loader.js';

/** A page or layout module, as `import()` gives it. */
export type RouteModule = Record<string, unknown> & {
  default?: LayoutComponent | PageComponent;
};

/** What the router reads from a route module. */
export interface RouteModuleParts {
  component?: LayoutComponent | PageComponent;
  loader?: RouteLoaderFunction;
  headers?: HeadersFunction;
  generatePaths?: GenerateStaticPathsFunction;
  /**
   * Whether the module declares a server loader (`export const loader`). In
   * the browser the export is gone, and the marker the client build leaves in
   * its place says so (RFC-0018, ticket 09).
   */
  serverLoader: boolean;
  /**
   * The client loader: the `clientLoader` export, or `<Component>.clientLoader`.
   * It runs in the browser.
   */
  clientLoader?: AnyClientLoader;
}

/**
 * The export the client build adds to a page or layout module whose `loader`
 * export it removed: the browser asks the server for the data of that route.
 */
export const SERVER_LOADER_EXPORT = '__rasenganServerLoader';

// Each deprecated `Page.loader` is reported once, by file
const warned = new Set<string>();

function isDevelopment(): boolean {
  return (
    typeof process !== 'undefined' && process.env?.NODE_ENV === 'development'
  );
}

/** The message of a module that declares its loader twice. */
export function duplicateLoaderMessage(source: string): string {
  return (
    `[rasengan] ${source} declares its loader twice: as "export const loader" and as "<Component>.loader". ` +
    `Keep "export const loader" only.`
  );
}

/**
 * Reads a route module. A module that exports `loader` and sets
 * `<Component>.loader` too throws, with a message that names the file. A
 * `<Component>.loader` alone still works, isomorphic, with a deprecation
 * warning once per file in development.
 *
 * @param module The module.
 * @param source The file of the module, for messages.
 */
export function readRouteModule(
  module: RouteModule,
  source = 'A route module'
): RouteModuleParts {
  const component = module.default;
  const exported = module.loader as RouteLoaderFunction | undefined;
  const legacy = component?.loader;

  if (exported && legacy) {
    throw new Error(duplicateLoaderMessage(source));
  }

  if (legacy && isDevelopment() && !warned.has(source)) {
    warned.add(source);
    console.warn(
      `[rasengan] ${source}: "<Component>.loader" is deprecated and runs in the browser too. ` +
        `Use "export const loader = defineLoader(...)", which runs on the server only.`
    );
  }

  return {
    component,
    loader: exported ?? legacy,
    headers:
      component?.headers ?? (module.headers as HeadersFunction | undefined),
    generatePaths:
      (module.generatePaths as GenerateStaticPathsFunction | undefined) ??
      (component as PageComponent | undefined)?.generatePaths,
    serverLoader: Boolean(exported) || module[SERVER_LOADER_EXPORT] === true,
    clientLoader:
      (module.clientLoader as AnyClientLoader | undefined) ??
      component?.clientLoader,
  };
}
