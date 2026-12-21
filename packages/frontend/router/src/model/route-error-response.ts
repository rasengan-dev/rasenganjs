// A route error response: an HTTP error that a loader throws on purpose
// (RFC-0018, section 7). It travels in the data protocol with its status, its
// status text and its data, and comes back as the same class in the browser.

export class RouteErrorResponse<Data = unknown> {
  readonly status: number;
  readonly statusText: string;
  readonly data: Data;

  constructor(status: number, statusText?: string, data?: Data) {
    this.status = status;
    this.statusText = statusText ?? '';
    this.data = data as Data;
  }
}

/** Whether a value is a route error response, thrown by a loader on purpose. */
export function isRouteErrorResponse(
  value: unknown
): value is RouteErrorResponse {
  return value instanceof RouteErrorResponse;
}
