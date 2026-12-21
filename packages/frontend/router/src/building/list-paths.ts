import type { Module } from './flat-routes.js';
import { readRouteModule, type RouteModule } from '../loading/route-module.js';
import type { CompiledRoute } from './compile-router.js';

/**
 * A route as `listPaths()` reads it: a route of the compiled tree, or a route
 * of the same shape (the React Router routes `generateRoutes()` builds in
 * `rasengan`, which still passes them to `getAllRoutesPath()`).
 */
export interface ListedRoute {
  path?: string;
  index?: boolean;
  /** Set on compiled routes. Without it, a route with a `module` is a page. */
  type?: CompiledRoute['type'];
  module?: () => Promise<Module>;
  /** The file of the route, for messages. */
  source?: string;
  children?: ListedRoute[];
}

export interface ListedPaths {
  /** Every concrete path, each once. The not-found route gives a path ending with `*`. */
  paths: string[];
  /** A message for each dynamic page whose `generatePaths()` is missing or gives an unknown parameter. */
  error: Set<string>;
}

function isPage(route: ListedRoute): boolean {
  return route.type !== undefined
    ? route.type === 'page'
    : typeof route.module === 'function';
}

/** Joins two paths without a double slash: `('/admin', 'users')` gives `/admin/users`. */
function pathJoin(parent: string, child: string): string {
  if (!parent) return child.startsWith('/') ? child : `/${child}`;
  return `${parent.replace(/\/+$/, '')}/${child.replace(/^\/+/, '')}`;
}

/**
 * Fills the dynamic segments of a path with params, all at once: `:name` and
 * `:name?` take their value; an optional segment without a value is left out.
 * Gives `null` with the reasons when a param names no segment.
 */
export function fillPath(
  path: string,
  params: Record<string, string>
): { path: string | null; errors: string[] } {
  const names = new Set(
    path
      .split('/')
      .map((segment) => /^:([^?]+)\??$/.exec(segment)?.[1])
      .filter((name): name is string => name !== undefined)
  );

  const errors = Object.keys(params)
    .filter((key) => !names.has(key))
    .map(
      (key) =>
        `[rasengan:router]: Path '${path}' does not have a dynamic segment '${key}'`
    );
  if (errors.length > 0) return { path: null, errors };

  // A segment without a value stays as it is: a layout above the page may
  // resolve it (`listPaths()` has always left it so)
  const filled = path
    .split('/')
    .flatMap((segment) => {
      const dynamic = /^:([^?]+)(\?)?$/.exec(segment);
      if (!dynamic) return [segment];
      const [, name, optional] = dynamic;
      const value = params[name];
      if (value !== undefined && value !== '') return [value];
      return optional ? [] : [segment];
    })
    .join('/');

  return { path: filled || '/', errors: [] };
}

/** Whether a path has a dynamic segment that needs a value (`:name`, not `:name?`). */
function hasRequiredSegment(path: string): boolean {
  return path.split('/').some((segment) => /^:[^?]+$/.test(segment));
}

async function listStaticPaths(
  path: string,
  route: ListedRoute
): Promise<ListedPaths> {
  const paths: string[] = [];
  const error = new Set<string>();

  const { generatePaths } = readRouteModule(
    (await route.module!()) as RouteModule,
    route.source
  );

  if (generatePaths) {
    const { paths: generated } = await generatePaths();

    for (const { params } of generated) {
      const filled = fillPath(path, params);
      filled.errors.forEach((message) => error.add(message));
      if (filled.path !== null) paths.push(filled.path);
    }
  } else if (hasRequiredSegment(path)) {
    error.add(
      `[rasengan:router]: Path '${path}' does not have a generatePaths function`
    );
  } else {
    // Only optional segments: the page exists without a value for them
    paths.push(fillPath(path, {}).path!);
  }

  return { paths, error };
}

/**
 * Lists every concrete path of a route tree, index routes included: static
 * paths as they are, dynamic pages through their `generatePaths()`. The list of
 * pages to prerender and of the sitemap.
 *
 * A layout with a dynamic segment is not listed on its own: its pages resolve
 * the segment with their own `generatePaths()`.
 *
 * @param routes The tree from `compileRouter()`.
 */
export async function listPaths(
  routes: ListedRoute[],
  parentPath = ''
): Promise<ListedPaths> {
  const allPaths: string[] = [];
  const error = new Set<string>();

  for (const route of routes) {
    const fullPath = route.path
      ? pathJoin(parentPath, route.path)
      : parentPath || '/';

    // An index route stands for its parent's path
    if (route.index) {
      if (parentPath.includes(':')) {
        const listed = await listStaticPaths(parentPath, route);
        allPaths.push(...listed.paths);
        listed.error.forEach((message) => error.add(message));
      } else {
        allPaths.push(parentPath || '/');
      }
    } else if (route.path) {
      if (route.path.includes(':')) {
        if (isPage(route)) {
          const listed = await listStaticPaths(fullPath, route);
          allPaths.push(...listed.paths);
          listed.error.forEach((message) => error.add(message));
        }
      } else {
        allPaths.push(fullPath);
      }
    }

    if (route.children?.length) {
      const listed = await listPaths(route.children, fullPath);
      allPaths.push(...listed.paths);
      listed.error.forEach((message) => error.add(message));
    }
  }

  return { paths: Array.from(new Set(allPaths)), error };
}
