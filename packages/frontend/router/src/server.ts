// The server side: `pages()`, the page request handler built on Futon
// (RFC-0018, section 5).
export { pages, resolveRedirectLocation } from './server/pages.js';
export type {
  PagesBuild,
  PagesBuildSource,
  PageContext,
  PageMatch,
  PageRenderFunction,
  PagesHandler,
  PagesOptions,
} from './server/pages.js';
