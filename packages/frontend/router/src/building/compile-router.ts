import type { FunctionComponent, ReactNode } from 'react';
import type { RouterComponent } from '../model/router-component.js';
import type {
  LayoutComponent,
  Metadata,
  MetadataWithoutTitleAndDescription,
  PageComponent,
  RouteLoaderFunction,
} from '../model/types.js';
import type { Module, RouteNode } from './flat-routes.js';
import type { RouteTreeNode } from '../matcher/matcher.js';
import { joinPaths } from '../matcher/paths.js';

/** The folder of file-based routes, as `import.meta.glob()` names their files. */
const routesFolder = '/src/app/_routes/';

/**
 * A route of the compiled route tree (RFC-0018, section 12): what
 * `compileRouter()` gives for each layout, page and not-found route of a
 * `RouterComponent`. The matcher reads it as it is.
 */
export interface CompiledRoute extends RouteTreeNode {
  /**
   * The stable identifier of the route ([Decision 0026]). File-based routing:
   * the file path under `_routes/` without its extension (`users/[id]`,
   * `users/layout`). Configuration-based routing: the full path of a page
   * (`/users/:id`) unless the page sets `id`, the folder of a layout followed
   * by `layout` (`users/layout`, `layout` at the root). A not-found route takes
   * the folder of its layout followed by `*` (`users/*`, `*` at the root).
   */
  id: string;
  /** What the route renders. */
  type: 'layout' | 'page' | 'not-found';
  /** The path, relative to the parent route or absolute. Absent on an index route. */
  path?: string;
  /** A page that answers its layout's path. */
  index?: boolean;
  /** The full path pattern from the root, such as `/users/:id`. */
  fullPath: string;
  children?: CompiledRoute[];
  /**
   * The component of the route, when it is known without loading a module:
   * configuration-based routing. Absent on a not-found route.
   */
  component?: LayoutComponent | PageComponent;
  /**
   * Loads the module whose default export is the component. Set for file-based
   * routes, and for every page (in configuration-based routing it resolves to
   * the page itself), so that pages are loaded the same way.
   */
  module?: () => Promise<Module>;
  /** The file of the route, in file-based routing. */
  source?: string;
  /**
   * The metadata of the component, when it is known at compilation:
   * configuration-based routing. In file-based routing, it is on the loaded
   * module.
   */
  metadata?: Metadata | MetadataWithoutTitleAndDescription;
  /** The loader of the component, when it is known at compilation, as `metadata`. */
  loader?: RouteLoaderFunction;
  /**
   * For a layout: its router is the root router, or does not render inside its
   * parent's layout (`useParentLayout: false`). It then owns the document's
   * metadata.
   */
  routerRoot?: boolean;
  /** For a layout: its router renders inside its parent's layout (`useParentLayout`). */
  nested?: boolean;
  /** For a not-found route: the element of the router's `notFoundComponent`, if it sets one. */
  notFoundElement?: ReactNode;
  /**
   * For a layout or a page: the `loaderComponent` of its router, the default
   * `Pending` of the route ([Decision 0029]).
   */
  pending?: FunctionComponent;
}

/** Options of `compileRouter()`. */
export interface CompileRouterOptions {
  /**
   * Compiles the router as a router imported by another one, whose layout path
   * is `parentLayoutPath`: no not-found route unless the router sets one, and
   * a layout path made relative to the parent's when the router uses its
   * parent's layout. Kept for `generateRoutes()` in `rasengan`, which accepts
   * the same two arguments.
   */
  imported?: { parentLayoutPath: string };
}

/** Whether a layout or a page comes from file-based routing. */
function isFileRoute(
  route: LayoutComponent | PageComponent | RouteNode
): route is RouteNode {
  // Layout components of file-based routing carry an empty source
  return Boolean(route.source);
}

/** `users/[id].page.tsx` gives `users/[id]`, `users/layout.tsx` gives `users/layout`. */
function idFromSource(source: string): string {
  const relative = source.startsWith(routesFolder)
    ? source.slice(routesFolder.length)
    : source.replace(/^\/+/, '');
  return relative.replace(/(\.page)?\.[^./]+$/, '');
}

/** The folder a full path stands for: `/users/:id/` gives `users/:id`, `/` gives ``. */
function folderOf(fullPath: string): string {
  return fullPath.replace(/^\/+|\/+$/g, '');
}

/** `users/layout` gives `users/*`; `layout` gives `*`. */
function notFoundIdOf(layoutId: string): string {
  const slash = layoutId.lastIndexOf('/');
  return slash === -1 ? '*' : `${layoutId.slice(0, slash)}/*`;
}

/** The full path of a route from its path and its parent's full path. */
function fullPathOf(path: string, parentFullPath: string): string {
  return path.startsWith('/') ? path : joinPaths([parentFullPath, path]);
}

/**
 * Gives each identifier once: the second route with an identifier already
 * taken gets `#2`, the third `#3`, in definition order. Two pages of a
 * configuration-based router can share a path, which matching allowed.
 */
function createIdentifiers() {
  const seen = new Map<string, number>();

  return (id: string) => {
    const count = (seen.get(id) ?? 0) + 1;
    seen.set(id, count);
    return count === 1 ? id : `${id}#${count}`;
  };
}

function compile(
  router: RouterComponent,
  isRoot: boolean,
  parentLayoutPath: string | undefined,
  parentFullPath: string,
  uniqueId: (id: string) => string
): CompiledRoute[] {
  // The routes of routers that do not use their parent's layout go to the top
  // of the tree, after the route of this router's layout
  const routes: CompiledRoute[] = [];

  const layout = router.layout;
  const layoutPath = layout.path as string;

  // A router imported by another, which uses its parent's layout, gets a path
  // relative to the parent's layout path
  const path =
    !isRoot && router.useParentLayout
      ? layoutPath.replace(parentLayoutPath + '/', '')
      : layoutPath;

  const fullPath =
    !isRoot && router.useParentLayout
      ? fullPathOf(path, parentFullPath)
      : fullPathOf(path, '/');

  const layoutId = uniqueId(
    isFileRoute(layout)
      ? idFromSource(layout.source!)
      : folderOf(fullPath)
        ? `${folderOf(fullPath)}/layout`
        : 'layout'
  );

  const route: CompiledRoute = {
    id: layoutId,
    type: 'layout',
    path,
    fullPath,
    children: [],
    routerRoot: isRoot || !router.useParentLayout,
    nested: router.useParentLayout,
  };
  if (router.loaderComponent) route.pending = router.loaderComponent;

  if (isFileRoute(layout)) {
    route.module = layout.module;
    route.source = layout.source;
  } else {
    const component = layout as LayoutComponent;
    route.component = component;
    route.metadata = component.metadata;
    route.loader = component.loader;
  }

  const children = route.children!;

  // The not-found route
  if (isRoot || router.notFoundComponent) {
    children.push({
      id: uniqueId(notFoundIdOf(layoutId)),
      type: 'not-found',
      path: '*',
      fullPath: joinPaths([fullPath, '*']),
      notFoundElement: router.notFoundComponent,
    });
  }

  // The pages
  for (const page of router.pages) {
    const pagePath = page.path as string;

    // /home => home, / => /
    const relativePagePath =
      pagePath.startsWith('/') && pagePath !== '/'
        ? pagePath.slice(1)
        : pagePath;

    const resolvedPath =
      pagePath === '/'
        ? layoutPath
        : layoutPath.length > 1
          ? relativePagePath
          : pagePath;

    const index = resolvedPath === layoutPath;
    const pageFullPath = index ? fullPath : fullPathOf(resolvedPath, fullPath);

    const compiled: CompiledRoute = {
      id: '',
      type: 'page',
      path: index ? undefined : resolvedPath,
      index,
      fullPath: pageFullPath,
    };
    if (router.loaderComponent) compiled.pending = router.loaderComponent;

    if (isFileRoute(page)) {
      compiled.id = uniqueId(idFromSource(page.source!));
      compiled.module = page.module;
      compiled.source = page.source;
    } else {
      const component = page as PageComponent;
      compiled.id = uniqueId(component.id ?? pageFullPath);
      compiled.component = component;
      compiled.module = () => Promise.resolve({ default: component });
      compiled.metadata = component.metadata;
      compiled.loader = component.loader;
    }

    children.push(compiled);
  }

  // The imported routers
  for (const importedRouter of router.routers) {
    const importedRoutes = compile(
      importedRouter,
      false,
      layoutPath,
      fullPath,
      uniqueId
    );

    for (const importedRoute of importedRoutes) {
      if (importedRoute.nested) {
        children.push(importedRoute);
      } else {
        routes.push(importedRoute);
      }
    }
  }

  routes.unshift(route);

  return routes;
}

/**
 * Compiles a `RouterComponent` into the route tree (RFC-0018, section 12): one
 * route per layout, page and not-found route, each with its stable identifier
 * ([Decision 0026]), the tree the matcher (`createMatcher()`) reads.
 *
 * Its shape is the one `rasengan` gave React Router: a router that uses its
 * parent's layout becomes a child of the parent's layout route, any other one
 * a route at the top of the tree; a page whose path is its layout's becomes an
 * index route; the root router, and every router that sets a
 * `notFoundComponent`, gets a not-found route (`*`) first among its children.
 *
 * @param router The application's router, from `defineRouter()` or `flatRoutes()`.
 */
export function compileRouter(
  router: RouterComponent,
  options: CompileRouterOptions = {}
): CompiledRoute[] {
  const { imported } = options;

  return compile(
    router,
    !imported,
    imported?.parentLayoutPath,
    '/',
    createIdentifiers()
  );
}
