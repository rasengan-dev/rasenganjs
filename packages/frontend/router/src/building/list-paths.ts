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
      for (const [key, value] of Object.entries(params)) {
        if (!path.includes(`:${key}`)) {
          error.add(
            `[rasengan:router]: Path '${path}' does not have a dynamic segment '${key}'`
          );
          continue;
        }

        // Replace the dynamic segment with the static value
        paths.push(path.replace(`:${key}`, value));
      }
    }
  } else {
    error.add(
      `[rasengan:router]: Path '${path}' does not have a generatePaths function`
    );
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
