import { useEffect, useState } from 'react';
import {
  useLocation,
  useMatches,
  useNavigation,
  useRevalidator,
} from 'rasengan';

interface RequestEntry {
  id: number;
  path: string;
  routes: string;
  ms: number;
}

const KEPT = 5;
const speeds = ['fast', 'normal', 'slow'] as const;
type Speed = (typeof speeds)[number];

/** The data requests and API calls of the page, read from the browser's own timings. */
function useRequests() {
  const [requests, setRequests] = useState<RequestEntry[]>([]);

  useEffect(() => {
    let id = 0;
    const observer = new PerformanceObserver((list) => {
      const seen: RequestEntry[] = [];
      for (const entry of list.getEntries()) {
        const url = new URL(entry.name);
        if (url.origin !== window.location.origin) continue;
        const isData = url.pathname.endsWith('.data');
        if (!isData && !url.pathname.startsWith('/api/')) continue;
        const routes = url.searchParams.get('_routes');
        url.searchParams.delete('_routes');
        seen.push({
          id: id++,
          path: decodeURIComponent(url.pathname + url.search),
          // Without `_routes`, every loader of the page runs
          routes: !isData
            ? ''
            : (routes?.split(',').join(' + ') ?? 'every route'),
          ms: Math.round(entry.duration),
        });
      }
      if (seen.length) {
        setRequests((all) => [...seen.reverse(), ...all].slice(0, KEPT));
      }
    });
    observer.observe({ type: 'resource', buffered: true });
    return () => {
      observer.disconnect();
      setRequests([]);
    };
  }, []);

  return requests;
}

/** The speed of the loaders, kept in a cookie that each loader reads. */
function useSpeed() {
  const [speed, setSpeed] = useState<Speed>('normal');

  useEffect(() => {
    const saved = /(?:^|; )latency=(\w+)/.exec(document.cookie)?.[1];
    if (speeds.includes(saved as Speed)) setSpeed(saved as Speed);
  }, []);

  return [
    speed,
    (next: Speed) => {
      document.cookie = `latency=${next}; Path=/; SameSite=Lax`;
      setSpeed(next);
    },
  ] as const;
}

/** The flight recorder: what the router does, as it does it. */
export function Recorder() {
  const [open, setOpen] = useState(true);
  const [speed, setSpeed] = useSpeed();
  const requests = useRequests();
  const matches = useMatches();
  const location = useLocation();
  const navigation = useNavigation();
  const { revalidate, state: revalidation } = useRevalidator();

  const busy = navigation.state === 'loading' || revalidation === 'loading';
  const status =
    navigation.state === 'loading'
      ? `loading ${navigation.location.pathname}${navigation.location.search}`
      : revalidation === 'loading'
        ? 'revalidating'
        : `idle on ${location.pathname}${location.search}`;
  const longest = Math.max(1, ...requests.map(({ ms }) => ms));

  return (
    <aside className="recorder" data-open={open} aria-label="Flight recorder">
      <div className="recorder-bar">
        <p className="recorder-status" data-busy={busy} role="status">
          {status}
        </p>
        <fieldset className="speeds">
          <legend>Loaders</legend>
          {speeds.map((name) => (
            <label key={name}>
              <input
                type="radio"
                name="speed"
                checked={speed === name}
                onChange={() => setSpeed(name)}
              />
              {name}
            </label>
          ))}
        </fieldset>
        <button type="button" onClick={() => void revalidate()}>
          Revalidate
        </button>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? 'Hide' : 'Show'}
        </button>
      </div>

      {open ? (
        <div className="recorder-body">
          <div>
            <h2>Matched routes</h2>
            <ol className="branch">
              {matches.map((match) => (
                <li key={match.id}>{match.id}</li>
              ))}
            </ol>
          </div>
          <div>
            <h2>Requests from the browser</h2>
            {requests.length ? (
              <ol className="requests">
                {requests.map(({ id, path, routes, ms }) => (
                  <li key={id}>
                    <span className="request-path" title={path}>
                      {path}
                    </span>
                    <span className="request-routes">{routes}</span>
                    <span className="request-bar">
                      <i style={{ width: `${(ms / longest) * 100}%` }} />
                    </span>
                    <span className="request-ms">{ms} ms</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="none">
                None yet: the server rendered this page with its data. Follow a
                link to see one.
              </p>
            )}
          </div>
        </div>
      ) : null}
    </aside>
  );
}
