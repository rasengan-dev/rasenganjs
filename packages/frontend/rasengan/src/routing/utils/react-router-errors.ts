// Route errors and redirects handed to React Router, as long as it renders
// (RFC-0018, tickets 06, 07 and 09): React Router recognizes its own class of route error
// responses only. Ticket 13 removes this file with React Router.
import { UNSAFE_ErrorResponseImpl as ErrorResponseImpl } from 'react-router';
import { RouteErrorResponse } from '@rasenganjs/router';
import type { DataRedirect } from '@rasenganjs/router/client';

/** A route error of the router, turned into React Router's when it is a route error response. */
export function toReactRouterError(error: unknown): unknown {
  return error instanceof RouteErrorResponse
    ? new ErrorResponseImpl(error.status, error.statusText, error.data)
    : error;
}

/**
 * A redirect answered by a data request (RFC-0018, ticket 09), as React Router
 * follows it: a redirect `Response`, with React Router's headers for a
 * document reload and for a replacement of the history entry.
 */
export function toReactRouterRedirect(redirect: DataRedirect): Response {
  const headers = new Headers({ Location: redirect.redirect });
  if (redirect.reload) headers.set('X-Remix-Reload-Document', 'true');
  if (redirect.replace) headers.set('X-Remix-Replace', 'true');
  return new Response(null, { status: redirect.status, headers });
}

/**
 * The errors of a page by route identifier, with each route error response of
 * the router turned into React Router's.
 */
export function toReactRouterErrors(
  errors: Record<string, unknown> | null
): Record<string, unknown> | null {
  if (!errors) return null;

  return Object.fromEntries(
    Object.entries(errors).map(([id, error]) => [id, toReactRouterError(error)])
  );
}
