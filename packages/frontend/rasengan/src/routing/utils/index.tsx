// Route building lives in @rasenganjs/router (RFC-0018, ticket 02).
export {
  defineRouter,
  convertMDXPageToPageComponent,
  isMDXPage,
  defineRoutesGroup,
  defineStaticPaths,
  flatRoutes,
  normalizeSegment,
  getPathSegments,
  generateMetadata,
  preloadMatches,
  // The former name of the router's `listPaths()`
  listPaths as getAllRoutesPath,
} from '@rasenganjs/router';
export type { RouteNode, Module } from '@rasenganjs/router';
