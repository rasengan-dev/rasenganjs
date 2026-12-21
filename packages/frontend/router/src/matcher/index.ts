// The page matcher (RFC-0018, section 4; Decision 0026): one matcher for the
// server and the browser, pure (no React, no Node.js).
export {
  createMatcher,
  matchRoutes,
  explodeOptionalSegments,
  computeScore,
  getPathContributingMatches,
  getResolveToMatches,
} from './matcher.js';
export type { RouteTreeNode, RouteMatch, Matcher } from './matcher.js';
export {
  matchPath,
  generatePath,
  resolvePath,
  resolveTo,
  parsePath,
  joinPaths,
  stripBasename,
  decodePath,
  encodePathParam,
  MAX_OPTIONAL_PATH_SEGMENTS,
} from './paths.js';
export type {
  Params,
  Path,
  To,
  PathPattern,
  PathMatch,
  GeneratePathParams,
} from './paths.js';
