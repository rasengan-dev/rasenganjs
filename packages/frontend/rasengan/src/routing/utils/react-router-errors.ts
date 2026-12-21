// Route errors handed to React Router, as long as it renders (RFC-0018,
// tickets 06 and 07): React Router recognizes its own class of route error
// responses only. Ticket 13 removes this file with React Router.
import { UNSAFE_ErrorResponseImpl as ErrorResponseImpl } from 'react-router';
import { RouteErrorResponse } from '@rasenganjs/router';

/**
 * The errors of a page by route identifier, with each route error response of
 * the router turned into React Router's.
 */
export function toReactRouterErrors(
  errors: Record<string, unknown> | null
): Record<string, unknown> | null {
  if (!errors) return null;

  return Object.fromEntries(
    Object.entries(errors).map(([id, error]) => [
      id,
      error instanceof RouteErrorResponse
        ? new ErrorResponseImpl(error.status, error.statusText, error.data)
        : error,
    ])
  );
}
