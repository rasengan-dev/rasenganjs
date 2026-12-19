'use client';

import { isRouteErrorResponse, useRouteError } from 'react-router';

// Error boundaries need hooks, so they are client components.
export function ErrorBoundary() {
  const error = useRouteError();
  return (
    <main id="error">
      <h1>Erreur</h1>
      <p>
        {isRouteErrorResponse(error)
          ? `${error.status} ${error.statusText}`
          : String(error)}
      </p>
    </main>
  );
}
