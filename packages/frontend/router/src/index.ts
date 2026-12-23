// The main entry point: the route model, route building, the compiled route tree
// and the matcher (RFC-0018, section 1).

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
  HeadersFunction,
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
export {
  RouteErrorResponse,
  isRouteErrorResponse,
} from './model/route-error-response.js';
export { redirect, notFound, isRedirectResponse } from './model/responses.js';
export type { RedirectStatus } from './model/responses.js';

// Server loaders, and client loaders (RFC-0020)
export { defineLoader, defineClientLoader } from './model/loader.js';
export type {
  ClientLoader,
  ClientLoaderArgs,
  Loader,
  LoaderArgs,
  LoaderResult,
  PageProps,
} from './model/loader.js';

// Route data
export {
  loadRouteData,
  mergeLoaderMetadata,
  notFoundMetadata,
} from './loading/route-data.js';
export type { RouteData, RouteDataSource } from './loading/route-data.js';
export {
  readRouteModule,
  duplicateLoaderMessage,
  SERVER_LOADER_EXPORT,
} from './loading/route-module.js';
export type { RouteModule, RouteModuleParts } from './loading/route-module.js';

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
export {
  resolveMetadata,
  type BranchMetadata,
  type ResolvedMetadata,
  type ResolvedTag,
} from './building/resolve-metadata.js';
export { compileRouter } from './building/compile-router.js';
export type {
  CompiledRoute,
  CompileRouterOptions,
} from './building/compile-router.js';
export { listPaths } from './building/list-paths.js';
export type { ListedRoute, ListedPaths } from './building/list-paths.js';
export { preloadMatches } from './building/preload-matches.js';
export type { LazyRoute } from './building/preload-matches.js';

// Types of the application (`Register`)
export { href } from './types/href.js';
export type {
  Register,
  PagePattern,
  PagePath,
  PageParams,
  PathOf,
  RouteId,
  RouteLoaderData,
  LoaderData,
  NavigateTo,
  LinkTo,
  HrefArgs,
} from './types/register.js';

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
