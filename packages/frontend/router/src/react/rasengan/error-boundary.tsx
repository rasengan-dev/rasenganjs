// Moved from `rasengan` (routing/components/index.tsx) by RFC-0018, ticket 13.
import { useContext } from 'react';
import { isRouteErrorResponse } from '../../model/route-error-response.js';
import { RouterContext } from '../context.js';
import { useRouteError } from '../hooks.js';

/** Whether the application runs in development: Vite's `import.meta.env`, or `NODE_ENV` on the server. */
export function isDevelopment(): boolean {
  try {
    const env = import.meta.env;
    if (env) return Boolean(env.DEV);
    return process.env.NODE_ENV === 'development';
  } catch {
    return false;
  }
}

/**
 * The message of a route error response: its status, its status text, then
 * its data, written as JSON when it is not text.
 */
export function routeErrorMessage(error: {
  status: number;
  statusText: string;
  data?: unknown;
}): string {
  const title = `${error.status} ${error.statusText}`.trim();
  const { data } = error;
  if (data === undefined || data === null || data === '') return title;
  if (typeof data === 'string') return `${title}: ${data}`;

  let text: string;
  try {
    text = JSON.stringify(data) ?? String(data);
  } catch {
    text = String(data);
  }
  return `${title}: ${text}`;
}

/** The error a route rendered, as an `Error`. */
export function toError(error: unknown): Error {
  return error instanceof Error
    ? error
    : isRouteErrorResponse(error)
      ? new Error(routeErrorMessage(error))
      : new Error(String(error));
}

/**
 * The error boundary of the root route, for routes without one of their own.
 * In production it shows "Application Error". In development it shows
 * nothing when the router reports errors (`onError`, which `rasengan` gives
 * its error overlay), and the error itself otherwise.
 */
export function ErrorBoundary() {
  const error = useRouteError();
  const reported = Boolean(useContext(RouterContext)?.onError);

  if (!isDevelopment()) {
    return (
      <section
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 100,
          display: 'flex',
          flexDirection: 'row',
          justifyContent: 'center',
          alignItems: 'center',
          height: '100vh',
          width: '100vw',
          gap: 10,
          backgroundColor: '#fff',
        }}
      >
        <p style={{ fontSize: '18px' }}>Application Error</p>
      </section>
    );
  }

  if (reported) return null;

  const { message, stack } = toError(error);
  return (
    <section role="alert" style={{ padding: 16, fontFamily: 'monospace' }}>
      <p style={{ fontSize: '18px' }}>{message}</p>
      {stack ? <pre style={{ whiteSpace: 'pre-wrap' }}>{stack}</pre> : null}
    </section>
  );
}
