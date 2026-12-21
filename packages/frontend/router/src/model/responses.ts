// What a loader throws or returns to leave the normal path (RFC-0018, section 5):
// a redirect, or a "not found" answered by the nearest error boundary.

import { RouteErrorResponse } from './route-error-response.js';

/** The statuses `redirect()` accepts. */
export type RedirectStatus = 301 | 302 | 303 | 307 | 308;

const redirectStatuses = new Set<number>([301, 302, 303, 307, 308]);

/**
 * A redirect, for a loader to throw or return. A relative location resolves
 * against the route whose loader redirected; an external location must carry
 * its scheme (`https://example.com`).
 *
 * @param location Where to go.
 * @param status The status of the redirect, 302 by default.
 */
export function redirect(
  location: string,
  status: RedirectStatus = 302
): Response {
  return new Response(null, { status, headers: { Location: location } });
}

/**
 * A "not found" error, for a loader to throw when the path matches a page but
 * its content does not exist (a missing slug). The nearest error boundary
 * renders it, with status 404.
 *
 * @param data What the error boundary receives as `data`.
 */
export function notFound<Data = unknown>(
  data?: Data
): RouteErrorResponse<Data | undefined> {
  return new RouteErrorResponse(404, 'Not Found', data);
}

/** Whether a value is a redirect: a `Response` with a redirect status and a `Location`. */
export function isRedirectResponse(value: unknown): value is Response {
  return (
    value instanceof Response &&
    redirectStatuses.has(value.status) &&
    value.headers.has('Location')
  );
}
