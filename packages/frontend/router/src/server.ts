// The server side: `pages()`, the page request handler built on Futon
// (RFC-0018, section 5), the data protocol (section 6) and the hydration
// scripts (section 7).
export {
  pages,
  parseDataRequest,
  resolveRedirectLocation,
  DATA_CONTENT_TYPE,
  DATA_MARKER_HEADER,
  ROUTES_PARAMETER,
} from './server/pages.js';
export type {
  DataRequest,
  PagesBuild,
  PagesBuildSource,
  PageContext,
  PageMatch,
  PageRenderFunction,
  PagesHandler,
  PrerenderedPage,
  PagesOptions,
} from './server/pages.js';
export { createHydrationScripts } from './server/hydration.js';
export type {
  HydrationScriptsComponent,
  HydrationScriptsOptions,
  HydrationScriptsProps,
} from './server/hydration.js';
export type { HydrationData } from './hydration/global.js';
