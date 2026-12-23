// The identifiers of our turbo-stream plugins, shared by encode.ts and decode.ts.
// They are part of the wire format: changing one breaks pages already loaded
// in a browser against a newer server.
export const PLUGIN = {
  error: 'SanitizedError',
  routeErrorResponse: 'RouteErrorResponse',
  classInstance: 'ClassInstance',
  unsupported: 'Unsupported',
} as const;
