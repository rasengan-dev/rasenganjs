// The main entry point: the route model, route building and the matcher (RFC-0018, section 1).

// Route model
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
} from './model/types.js';
export { RouterComponent } from './model/router-component.js';
export { DefaultLayout, isDefaultLayout } from './model/default-layout.js';

// Route building
export {
  defineRouter,
  convertMDXPageToPageComponent,
  isMDXPage,
} from './building/define-router.js';
export { defineRoutesGroup } from './building/define-routes-group.js';
export { defineStaticPaths } from './building/define-static-paths.js';
export {
  flatRoutes,
  normalizeSegment,
  getPathSegments,
} from './building/flat-routes.js';
export type { RouteNode, Module } from './building/flat-routes.js';
export { generateMetadata } from './building/generate-metadata.js';

// Matcher
export {
  createMatcher,
  matchRoutes,
  getPathContributingMatches,
  getResolveToMatches,
  matchPath,
  generatePath,
  resolvePath,
  resolveTo,
  parsePath,
  joinPaths,
  stripBasename,
  decodePath,
  encodePathParam,
} from './matcher/index.js';
export type {
  RouteTreeNode,
  RouteMatch,
  Matcher,
  Params,
  Path,
  To,
  PathPattern,
  PathMatch,
  GeneratePathParams,
} from './matcher/index.js';
