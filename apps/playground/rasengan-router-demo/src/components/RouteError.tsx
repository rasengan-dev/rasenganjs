import {
  Link,
  isRouteErrorResponse,
  useRevalidator,
  useRouteError,
} from 'rasengan';

/** The error boundary the pages export: the layouts above stay on screen. */
export function RouteError() {
  const error = useRouteError();
  const { revalidate, state } = useRevalidator();
  const response = isRouteErrorResponse(error);

  return (
    <section className="route-error" role="alert">
      <p className="route-error-code">{response ? error.status : 'Error'}</p>
      <h2>{response ? error.statusText : 'This route failed'}</h2>
      <p>
        {response
          ? String(error.data ?? 'The loader found nothing for this path.')
          : error instanceof Error
            ? error.message
            : 'Unknown error'}
      </p>
      <div className="actions">
        <button
          type="button"
          className="button"
          disabled={state === 'loading'}
          onClick={() => void revalidate()}
        >
          {state === 'loading' ? 'Trying again…' : 'Try again'}
        </button>
        <Link to="/" className="button quiet">
          Back to the desk
        </Link>
      </div>
    </section>
  );
}
