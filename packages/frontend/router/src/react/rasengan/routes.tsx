// The compiled route tree as routes of the React bindings (RFC-0018, ticket
// 15): what `rasengan` renders, on the server and in the browser.
import type { ComponentType } from 'react';
import type { CompiledRoute } from '../../building/compile-router.js';
import {
  convertMDXPageToPageComponent,
  isMDXPage,
} from '../../building/define-router.js';
import { markServerLoader } from '../../client/data-strategy.js';
import type {
  ClientLoaderFunction,
  ShouldRevalidateFunction,
} from '../../client/router.js';
import {
  loadRouteData,
  notFoundMetadata,
  type RouteDataSource,
} from '../../loading/route-data.js';
import {
  readRouteModule,
  type RouteModule,
} from '../../loading/route-module.js';
import { isDefaultLayout } from '../../model/default-layout.js';
import type {
  LayoutComponent,
  LoaderResponse,
  Metadata,
  PageComponent,
} from '../../model/types.js';
import { Outlet } from '../components.js';
import { useLoaderData, useParams } from '../hooks.js';
import type { ReactRoute } from '../route.js';
import { ErrorBoundary } from './error-boundary.js';
import { MetadataProvider } from './metadata-provider.js';
import { NotFoundPageComponent, RasenganPageComponent } from './pages.js';

/** A layout, with the props of its loader and the parameters of its route. */
function layoutView(Layout: LayoutComponent, routerRoot: boolean) {
  // `DefaultLayout` is only a marker: the child route renders in its place
  const View = (
    isDefaultLayout(Layout) ? () => <Outlet /> : Layout
  ) as ComponentType<Record<string, unknown>>;

  return function LayoutRoute() {
    const data = useLoaderData<LoaderResponse | undefined>();
    const params = useParams();
    const layout = <View {...data?.props} params={params} />;

    // The layout of a router of its own writes the document's metadata
    return routerRoot ? <MetadataProvider>{layout}</MetadataProvider> : layout;
  };
}

/** A page, with the data of its loader. */
function pageView(Page: PageComponent) {
  return function PageRoute() {
    const data = useLoaderData<LoaderResponse | undefined>();
    return <RasenganPageComponent page={Page} data={data ?? { props: {} }} />;
  };
}

/**
 * The loader of a layout or a page in the browser: the same function as
 * `pages()` runs on the server. When the module declares a server loader, it
 * is only a mark: the data strategy asks the server.
 */
function loaderOf(
  source: RouteDataSource,
  serverLoader = false
): ClientLoaderFunction {
  const loader: ClientLoaderFunction = ({ params, request }) =>
    loadRouteData(source, { params, request });
  return serverLoader ? markServerLoader(loader) : loader;
}

/**
 * A page keeps its data while only the search or the hash changes. Anything
 * else is the engine's choice: another path, the same URL again, or a
 * revalidation the application asked for (`revalidate()`).
 */
const shouldRevalidatePage: ShouldRevalidateFunction = ({
  currentUrl,
  nextUrl,
  defaultShouldRevalidate,
}) =>
  currentUrl.pathname === nextUrl.pathname &&
  currentUrl.search !== nextUrl.search
    ? false
    : defaultShouldRevalidate;

/** The parts of a route module that the bindings read ([Decision 0029]). */
function bindingsOf(module: RouteModule): Partial<ReactRoute> {
  const parts: Partial<ReactRoute> = {};
  if (module.ErrorBoundary) {
    parts.ErrorBoundary = module.ErrorBoundary as ComponentType;
  }
  if (module.Pending) parts.Pending = module.Pending as ComponentType;
  if (typeof module.pendingDelay === 'number') {
    parts.pendingDelay = module.pendingDelay;
  }
  if (module.shouldRevalidate) {
    parts.shouldRevalidate =
      module.shouldRevalidate as ShouldRevalidateFunction;
  }
  return parts;
}

/** Loads the module of a file-based route: the rest of the route. */
async function loadRoute(node: CompiledRoute): Promise<Partial<ReactRoute>> {
  const isLayout = node.type === 'layout';
  const module = (await node.module!()) as RouteModule;
  const parts = readRouteModule(module, node.source);
  let { component } = parts;

  if (!component) {
    console.warn(
      `${isLayout ? 'Layout' : 'Page'} component is not exported by default from: ${node.source}`
    );
    return { Component: isLayout ? () => <Outlet /> : () => null };
  }

  // An MDX page carries type "MDXPageComponent", set by the @rasenganjs/mdx plugin
  if (!isLayout && isMDXPage(component)) {
    component = await convertMDXPageToPageComponent(
      component as unknown as { type: string; [key: string]: any }
    );
  }

  return {
    ...bindingsOf(module),
    Component: isLayout
      ? layoutView(component as LayoutComponent, node.routerRoot === true)
      : pageView(component as PageComponent),
    loader: loaderOf(
      {
        loader: parts.loader,
        metadata: { ...component.metadata } as Metadata,
        isLayout,
        source: node.source,
      },
      parts.serverLoader
    ),
  };
}

function createReactRoute(node: CompiledRoute): ReactRoute {
  if (node.type === 'not-found') {
    const element = node.notFoundElement ?? <NotFoundPageComponent />;
    return {
      id: node.id,
      path: node.path,
      Component: () => <>{element}</>,
      loader: () => ({ props: {}, meta: notFoundMetadata }),
    };
  }

  const isLayout = node.type === 'layout';
  const route: ReactRoute = {
    id: node.id,
    path: node.path,
    index: node.index,
    ErrorBoundary,
  };
  // The `loaderComponent` of the router, until the module gives its own
  if (node.pending) route.Pending = node.pending;
  if (isLayout) route.children = (node.children ?? []).map(createReactRoute);
  else route.shouldRevalidate = shouldRevalidatePage;

  // File-based routing: the component comes with its module
  if (!node.component) {
    route.lazy = () => loadRoute(node);
    return route;
  }

  const component = node.component;
  route.Component = isLayout
    ? layoutView(component as LayoutComponent, node.routerRoot === true)
    : pageView(component as PageComponent);
  route.loader = loaderOf({
    loader: component.loader,
    metadata: { ...component.metadata } as Metadata,
    isLayout,
  });
  return route;
}

/**
 * Turns a compiled route tree (`compileRouter()`) into routes of the React
 * bindings, with the same identifiers. Every layout and every page has an
 * error boundary, its own or the default one, as `pages()` expects.
 */
export function createReactRoutes(tree: CompiledRoute[]): ReactRoute[] {
  return tree.map(createReactRoute);
}
