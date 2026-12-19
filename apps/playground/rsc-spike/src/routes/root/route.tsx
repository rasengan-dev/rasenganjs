import { Link, Links, Meta, Outlet } from 'react-router';
import '../styles.css';

// Server component: renders the whole document, like rasengan's
// template.tsx would if it became a server component.
export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <head>
        <meta charSet="utf-8" />
        {/* Renders the meta/links exports of the matched routes. */}
        <Meta />
        <Links />
      </head>
      <body>
        <nav>
          <Link to="/">Accueil</Link>
          <Link to="/about">À propos (page client)</Link>
          <Link to="/users/1">User 1</Link>
          <Link to="/users/0">User 0 (redirect)</Link>
          <Link to="/users/404">User 404</Link>
        </nav>
        <small id="layout-rendered">
          Layout rendu à {new Date().toISOString()}
        </small>
        {children}
      </body>
    </html>
  );
}

export default function Root() {
  return <Outlet />;
}

export { ErrorBoundary } from './error-boundary';
