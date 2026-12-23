// The Vite side of the router (RFC-0018, section 1): the transform that removes
// server-only exports from route modules in the client build.
export {
  removeServerExports,
  isRouteModule,
  SERVER_EXPORTS,
} from './vite/remove-server-exports.js';
