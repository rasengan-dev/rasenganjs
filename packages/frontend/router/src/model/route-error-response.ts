// A route error response: an HTTP error that a loader throws on purpose
// (RFC-0018, section 7). It travels in the data protocol with its status, its
// status text and its data, and comes back as the same class in the browser.

// The mark of the class, shared by every copy of the router: the application
// may load its own copy next to the one of `rasengan` (the development server
// loads route modules through Vite, `pages()` through Node), and `instanceof`
// must still recognize a route error response of the other copy.
const ROUTE_ERROR_RESPONSE = Symbol.for('rasengan.RouteErrorResponse');

export class RouteErrorResponse<Data = unknown> {
  readonly status: number;
  readonly statusText: string;
  readonly data: Data;

  constructor(status: number, statusText?: string, data?: Data) {
    this.status = status;
    this.statusText = statusText ?? '';
    this.data = data as Data;
  }

  static [Symbol.hasInstance](value: unknown): boolean {
    return (
      typeof value === 'object' &&
      value !== null &&
      (value as Record<symbol, unknown>)[ROUTE_ERROR_RESPONSE] === true
    );
  }
}

Object.defineProperty(RouteErrorResponse.prototype, ROUTE_ERROR_RESPONSE, {
  value: true,
});

/** Whether a value is a route error response, thrown by a loader on purpose. */
export function isRouteErrorResponse(
  value: unknown
): value is RouteErrorResponse {
  return value instanceof RouteErrorResponse;
}
