import { RouteObject as RRRouteObject } from 'react-router';
import type { LoaderFunction, Module } from '@rasenganjs/router';

// The route model lives in @rasenganjs/router (RFC-0018, ticket 02). These
// re-exports keep the imports of rasengan unchanged.
export type {
  MetadataLink,
  MetaTag,
  MetadataWithoutTitleAndDescription,
  Metadata,
  RouterProps,
  LoaderOptions,
  LoaderResponse,
  RouteLoaderFunction,
  LoaderFunction,
  GenerateStaticPathsFunction,
  RoutesGroupProps,
  RasenganPageComponentProps,
  ReactComponentProps,
  LayoutComponent,
  PageComponent,
  MDXPageComponent,
  MDXRendererProps,
  TemplateProps,
  RootComponentProps,
} from '@rasenganjs/router';

// Stays in rasengan until the cutover (RFC-0018, ticket 16): it extends React
// Router's route type.
export type RouteObject = RRRouteObject & {
  /**
   * Loader function that loads data for the page from the server
   */
  loader?: LoaderFunction;

  /**
   * Routes children
   */
  children?: Array<RouteObject>;

  /**
   * Determines if the route is nested
   */
  nested?: boolean;

  /**
   * Function that returns a Promise that resolves to a module object that represents the page component
   * This is used for static page generation only
   */
  module?: () => Promise<Module>;
};
