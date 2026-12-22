import { Link, useLocation } from 'rasengan';

/** Paths that match no page. */
export function NotFound() {
  const { pathname } = useLocation();
  return (
    <section className="page narrow">
      <h1>No page here</h1>
      <p className="lead">
        No route matches <code>{pathname}</code>, so the server answered 404
        without running a page loader.
      </p>
      <Link to="/" className="button">
        Back to the desk
      </Link>
    </section>
  );
}
