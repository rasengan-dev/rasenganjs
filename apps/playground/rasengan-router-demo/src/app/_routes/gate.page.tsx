import { useState } from 'react';
import {
  Link,
  useNavigate,
  useRevalidator,
  useRouteLoaderData,
} from 'rasengan';

export default function Gate() {
  const navigate = useNavigate();
  const { revalidate } = useRevalidator();
  const signedIn = useRouteLoaderData('layout')?.props.signedIn;
  const [opening, setOpening] = useState(false);

  async function open() {
    setOpening(true);
    try {
      await fetch('/api/gate', { method: 'POST' });
      await revalidate({ routes: ['layout'] });
      await navigate('/vault');
    } finally {
      setOpening(false);
    }
  }

  return (
    <div className="page narrow">
      <h1>The gate</h1>
      {signedIn ? (
        <>
          <p className="lead">The gate is open.</p>
          <Link to="/vault" className="button">
            Go to the vault
          </Link>
        </>
      ) : (
        <>
          <p className="lead">
            The loader of the vault found no cookie and threw a redirect. Load{' '}
            <code>/vault</code> from the address bar, and the server answers 302
            before it renders anything.
          </p>
          <button
            type="button"
            className="button"
            disabled={opening}
            onClick={open}
          >
            {opening ? 'Opening…' : 'Open the gate'}
          </button>
        </>
      )}
    </div>
  );
}

Gate.metadata = {
  title: 'The gate',
  description: 'Where the vault sends visitors without a cookie.',
};
