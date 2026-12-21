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
  RouterComponent,
  type CompiledRoute,
} from '@rasenganjs/router';
import {
  LoaderFunction,
  RouteLoaderFunction,
  RouteObject,
  LayoutComponent,
  LoaderResponse,
  Metadata,
  MetadataWithoutTitleAndDescription,
  type PageComponent,
} from '../types.js';
import MetadataProvider from '../providers/metadata.js';
import { OutletLayout } from '../components/template.js';

const defaultMetadata: Metadata = {
  title: 'Not Found',
  description: 'Page not found',
};

/**
 * This function merge the metadata, giving priority to the ones comming from loader
 */
const mergeMetaData = (
  responseMeta: Metadata | MetadataWithoutTitleAndDescription,
  meta: Metadata | MetadataWithoutTitleAndDescription,
  isLayout = false
) => {
  let mergedMetaData: Metadata | MetadataWithoutTitleAndDescription = {
    metaTags: [],
    links: [],
    openGraph: {
      url: '',
      image: '',
    },
    twitter: {
      card: 'summary_large_image',
      image: '',
      title: '',
    },
  };

  if (!isLayout) {
    // merge title and description
    mergedMetaData['title'] =
      (responseMeta as Metadata).title ?? (meta as Metadata).title;
    mergedMetaData['description'] =
      (responseMeta as Metadata).description ?? (meta as Metadata).description;
  }

  // merge openGraph datas
  mergedMetaData['openGraph'] = {
    ...meta.openGraph,
    ...responseMeta.openGraph,
  };

  // merge twitter data
  mergedMetaData['twitter'] = {
    ...meta.twitter,
    ...responseMeta.twitter,
  };

  // merge elements of type <array> eg. metaTags and links
  const metaSet = new Set<string>();
  const linkSet = new Set<string>();

  if (meta['metaTags'] && Array.isArray(meta.metaTags)) {
    // Loop through the metaTags and add every key to the set
    for (const element of meta.metaTags) {
      metaSet.add(element.name ?? element.property);
    }

    if (responseMeta['metaTags'] && Array.isArray(responseMeta.metaTags)) {
      // Loop through the responseMeta and check if the key is already in the set
      for (const element of responseMeta.metaTags) {
        if (metaSet.has(element.name ?? element.property)) {
          // remove the element from the set
          metaSet.delete(element.name ?? element.property);
        }

        mergedMetaData.metaTags.push(element);
      }
    }

    // Loop through the remaining elements in the set
    for (const element of metaSet) {
      const metaElement = meta.metaTags.find((el) => el.name === element);

      if (metaElement) {
        mergedMetaData.metaTags.push(metaElement);
      }
    }
  } else {
    mergedMetaData.metaTags = responseMeta.metaTags ?? [];
  }

  if (meta['links'] && Array.isArray(meta.links)) {
    // Loop through the links and add every key to the set
    for (const element of meta.links) {
      linkSet.add(element.rel);
    }

    if (responseMeta['links'] && Array.isArray(responseMeta.links)) {
      // Loop through the responseMeta and check if the key is already in the set
      for (const element of responseMeta.links) {
        if (linkSet.has(element.rel)) {
          // remove the element from the set
          linkSet.delete(element.rel);
        }

        mergedMetaData.links.push(element);
      }
    }

    // Loop through the remaining elements in the set
    for (const element of linkSet) {
      const linkElement = meta.links.find((el) => el.rel === element);

      if (linkElement) {
        mergedMetaData.links.push(linkElement);
      }
    }
  } else {
    mergedMetaData.links = responseMeta.links ?? [];
  }

  return mergedMetaData;
};

/**
 * This function create a loader function
 */
const createLoaderFunction = ({
  loader,
  metadata,
  isLayout = false,
  source,
}: {
  loader?: RouteLoaderFunction;
  metadata?: Metadata | MetadataWithoutTitleAndDescription;
  isLayout?: boolean;
  source?: string;
}): LoaderFunction => {
  return async ({ params, request }) => {
    try {
      // Check if the loader is defined
      if (!loader) {
        return {
          props: {},
          meta: metadata,
          source,
        };
      }

      // Get the response from the loader
      const response = await loader({ params, request });

      // Handle redirection
      if (response.redirect) {
        const formData = new FormData();

        formData.append('redirect', response.redirect);

        return new Response(formData, {
          status: 302,
          headers: {
            Location: response.redirect,
          },
        });
      }

      return {
        props: response.props,
        meta: mergeMetaData(response.meta ?? {}, metadata, isLayout),
        source,
      };
    } catch (error) {
      console.error(error);

      return {
        props: {},
        meta: {
          openGraph: {
            url: '',
            image: '',
          },
          twitter: {
            card: 'summary_large_image',
            image: '',
            title: '',
          },
          metaTags: [],
          links: [],
        },
        source,
      };
    }
  };
};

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
      const Layout = (await load()).default as LayoutComponent;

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

      return {
        Component: layoutView(Layout, routerRoot),

        async loader({ params, request }) {
          // Extract metadata from the layout
          const metadata: MetadataWithoutTitleAndDescription = {
            ...Layout.metadata,
          };

          return createLoaderFunction({
            loader: Layout.loader,
            metadata,
            isLayout: true,
            source,
          })({
            params,
            request,
          });
        },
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
      let Page = (await load()).default as PageComponent;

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

      return {
        Component: pageView(Page),

        async loader({ params, request }) {
          // Extracting metadata from the page
          const metadata: Metadata = {
            ...Page.metadata,
          };

          return createLoaderFunction({
            loader: Page.loader,
            metadata,
            source,
          })({
            params,
            request,
          });
        },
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
          meta: defaultMetadata,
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
