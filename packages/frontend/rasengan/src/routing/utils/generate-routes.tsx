// The React Router adapter of the compiled route tree (RFC-0018, ticket 04).
// The router compiles a `RouterComponent` into its route tree; this file turns
// that tree into React Router routes, as long as React Router renders.
import { Outlet, data, useLoaderData, useParams } from 'react-router';
import {
  ErrorBoundary,
  NotFoundPageComponent,
  RasenganPageComponent,
} from '../components/index.js';
import {
  compileRouter,
  convertMDXPageToPageComponent,
  isDefaultLayout,
  isMDXPage,
  loadRouteData,
  notFoundMetadata,
  readRouteModule,
  RouterComponent,
  type RouteModule,
  type CompiledRoute,
  type RouteDataSource,
} from '@rasenganjs/router';
import {
  LoaderFunction,
  RouteObject,
  LayoutComponent,
  LoaderResponse,
  Metadata,
  MetadataWithoutTitleAndDescription,
  type PageComponent,
} from '../types.js';
import { markServerLoader } from '@rasenganjs/router/client';
import MetadataProvider from '../providers/metadata.js';
import { OutletLayout } from '../components/outlet-layout.js';

/**
 * The loader of a layout or a page on React Router's side: the router's
 * `loadRouteData()`, so that the data is the same as `pages()` gives on the
 * server (RFC-0018, ticket 06). What the loader throws reaches React Router's
 * error boundaries.
 */
const createLoaderFunction =
  (source: RouteDataSource): LoaderFunction =>
  ({ params, request }) =>
    loadRouteData(source, { params, request }) as ReturnType<LoaderFunction>;

/**
 * Loads the lazy routes matched by a location before the first render. Moved
 * to the router (RFC-0018, ticket 04), which matches with its own matcher.
 */
export { preloadMatches } from '@rasenganjs/router';

/**
 * Lists every concrete path of a route tree. The former name of the router's
 * `listPaths()`, which also accepts the routes of `generateRoutes()`.
 */
export { listPaths as getAllRoutesPath } from '@rasenganjs/router';

const shouldRevalidatePage: RouteObject['shouldRevalidate'] = ({
  currentUrl,
  nextUrl,
}) => {
  // Only revalidate if navigating to a different route
  return currentUrl.pathname !== nextUrl.pathname;
};

/**
 * The component of a layout route: the layout, with the loader's props and the
 * params; wrapped in the metadata provider when its router owns the metadata.
 */
function layoutView(Layout: LayoutComponent, routerRoot: boolean) {
  return function LayoutRoute() {
    // Default data
    const defaultData = {
      props: {},
    };

    // Get SSR data
    const { props } = (useLoaderData() as LoaderResponse) || defaultData;

    // get params
    const params = useParams();

    const layoutProps = {
      ...props,
      params,
    };

    if (routerRoot) {
      return (
        <MetadataProvider>
          <Layout {...layoutProps} />
        </MetadataProvider>
      );
    }

    return <Layout {...layoutProps} />;
  };
}

/** The component of a page route: the page, with the loader's data. */
function pageView(Page: PageComponent) {
  return function PageRoute() {
    // Default data
    const defaultData = {
      props: {
        params: {},
      },
    };

    const loaderData = (useLoaderData() as LoaderResponse) || defaultData;

    return <RasenganPageComponent page={Page} data={loaderData} />;
  };
}

function toLayoutRoute(node: CompiledRoute): RouteObject {
  const routerRoot = node.routerRoot === true;

  const route: RouteObject = {
    id: node.id,
    path: node.path,
    errorElement: <ErrorBoundary />,
    children: (node.children ?? []).map(toRouteObject),
    nested: node.nested,
    hydrateFallbackElement: <></>,
  };

  // File-based routing: the layout is loaded with its module
  if (!node.component) {
    const source = node.source;
    const load = node.module!;

    route.lazy = async () => {
      // `export const loader` first, then `Layout.loader`. In the browser the
      // loader export is gone: the client build removes it (RFC-0018, ticket 08)
      const parts = readRouteModule((await load()) as RouteModule, source);
      const Layout = parts.component as LayoutComponent;

      if (!Layout) {
        console.warn(
          `Layout component is not exported by default from: ${source}}`
        );

        return {
          Component() {
            return <Outlet />;
          },
        };
      }

      const loader: LoaderFunction = async ({ params, request }) => {
        // Extract metadata from the layout
        const metadata: MetadataWithoutTitleAndDescription = {
          ...Layout.metadata,
        };

        return createLoaderFunction({
          loader: parts.loader,
          metadata,
          isLayout: true,
          source,
        })({
          params,
          request,
        });
      };

      return {
        Component: layoutView(Layout, routerRoot),
        // A server loader: the data strategy asks the server (RFC-0018, ticket 09)
        loader: parts.serverLoader ? markServerLoader(loader) : loader,
      };
    };

    return route;
  }

  const Layout = node.component as LayoutComponent;

  // The router's DefaultLayout is only a marker: render the child route
  // through React Router's Outlet instead (until RFC-0018, ticket 13).
  // Not `===`: the application bundle may hold its own copy of the router.
  const LayoutView = isDefaultLayout(Layout) ? OutletLayout : Layout;

  route.Component = layoutView(LayoutView, routerRoot);
  route.loader = async ({ params, request }) => {
    // Extract metadata from the layout
    const metadata: MetadataWithoutTitleAndDescription = {
      ...Layout.metadata,
    };

    return createLoaderFunction({
      loader: Layout.loader,
      metadata,
      isLayout: true,
    })({
      params,
      request,
    });
  };

  return route;
}

function toPageRoute(node: CompiledRoute): RouteObject {
  const route = {
    id: node.id,
    path: node.path,
    index: node.index,
    errorElement: <ErrorBoundary />,
    hydrateFallbackElement: <></>,
    shouldRevalidate: shouldRevalidatePage,
    module: node.module,
  } as RouteObject;

  // File-based routing: the page is loaded with its module
  if (!node.component) {
    const source = node.source;
    const load = node.module!;

    route.lazy = async () => {
      const parts = readRouteModule((await load()) as RouteModule, source);
      let Page = parts.component as PageComponent;

      if (!Page) {
        console.warn(
          `Page component is not exported by default from: ${source}}`
        );

        return {
          Component() {
            return null;
          },
        };
      }

      // An MDX page carries type "MDXPageComponent", set by the
      // @rasenganjs/mdx plugin
      if (isMDXPage(Page)) {
        const mdxPage = Page as unknown as {
          type: string;
          [key: string]: any;
        };

        Page = await convertMDXPageToPageComponent(mdxPage);
      }

      const loader: LoaderFunction = async ({ params, request }) => {
        // Extracting metadata from the page
        const metadata: Metadata = {
          ...Page.metadata,
        };

        return createLoaderFunction({
          loader: parts.loader,
          metadata,
          source,
        })({
          params,
          request,
        });
      };

      return {
        Component: pageView(Page),
        // A server loader: the data strategy asks the server (RFC-0018, ticket 09)
        loader: parts.serverLoader ? markServerLoader(loader) : loader,
      };
    };

    return route;
  }

  const Page = node.component as PageComponent;

  route.Component = pageView(Page);
  route.loader = async ({ params, request }) => {
    // Extracting metadata from the page
    const metadata: Metadata = {
      ...Page.metadata,
    };

    return createLoaderFunction({
      loader: Page.loader,
      metadata,
    })({
      params,
      request,
    });
  };

  return route;
}

function toNotFoundRoute(node: CompiledRoute): RouteObject {
  return {
    id: node.id,
    path: node.path,
    element: node.notFoundElement ?? <NotFoundPageComponent />,
    loader: async () => {
      // `data(...)` (not a plain return) so react-router elevates the
      // 404 into `context.statusCode`: a plain object always leaves
      // it at the default 200, even though the page itself renders
      // the "not found" UI.
      return data(
        {
          props: {},
          meta: notFoundMetadata,
        },
        { status: 404 }
      );
    },
  };
}

/** The React Router route of a route of the compiled tree, with its children. */
function toRouteObject(node: CompiledRoute): RouteObject {
  switch (node.type) {
    case 'layout':
      return toLayoutRoute(node);
    case 'page':
      return toPageRoute(node);
    case 'not-found':
      return toNotFoundRoute(node);
  }
}

/**
 * Builds the React Router routes of a router, as long as React Router renders
 * (RFC-0018, ticket 16 removes it). The router compiles the route tree
 * (`compileRouter()`); each of its routes becomes one React Router route, with
 * the same identifier.
 *
 * @param router Represents the router component
 * @param isRoot Kept for compatibility: `false` builds the router as one
 * imported by another.
 * @param parentLayoutPath With `isRoot` set to `false`, the layout path of the
 * importing router.
 */
export const generateRoutes = (
  router: RouterComponent,
  isRoot = true,
  parentLayoutPath: string | undefined = undefined
): RouteObject[] => {
  try {
    const tree = compileRouter(
      router,
      isRoot
        ? {}
        : { imported: { parentLayoutPath: parentLayoutPath as string } }
    );

    return tree.map(toRouteObject);
  } catch (error) {
    // As before: an invalid router is reported, not thrown
    console.error(error);
    return [];
  }
};
