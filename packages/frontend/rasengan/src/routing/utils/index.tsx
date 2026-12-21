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
} from '@rasenganjs/router';
export type { RouteNode, Module } from '@rasenganjs/router';
export * from './generate-routes.js';
