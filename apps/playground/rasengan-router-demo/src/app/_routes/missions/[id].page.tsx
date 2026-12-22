import { Suspense, useState } from 'react';
import {
  Await,
  Link,
  defineLoader,
  href,
  notFound,
  useRevalidator,
  type PageProps,
} from 'rasengan';
import { RouteError } from '@/components/RouteError';
import { Seal } from '@/components/Seal';
import { Skeleton } from '@/components/Skeleton';
import { Stamp } from '@/components/Stamp';
import { findMission, reportsOf } from '@/server/desk';
import { latency, trace } from '@/server/trace';

export const loader = defineLoader(async (args) => {
  const run = await trace('missions/[id]', args, 900);
  const mission = findMission(args.params.id);
  if (!mission) throw notFound(`There is no mission "${args.params.id}".`);

  return {
    props: {
      trace: run,
      mission,
      // Not awaited: the page renders without them, and they are streamed
      reports: latency(args.request, 1600).then(() => reportsOf(mission)),
    },
    meta: { title: mission.title, description: mission.brief },
  };
});

export const ErrorBoundary = RouteError;

// Shows when the loader takes more than 300 ms
export function Pending() {
  return (
    <article className="page narrow" aria-busy="true">
      <p className="sr-only" role="status">
        Loading the mission
      </p>
      <header className="mission-head">
        <span className="seal blank" data-large="true" />
        <div>
          <h1>
            <Skeleton widths={[16]} />
          </h1>
          <Skeleton widths={[24]} />
        </div>
      </header>
      <Skeleton widths={[62, 58, 31]} />
    </article>
  );
}

const day = (date: Date) =>
  date.toLocaleDateString('en', {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });

export default function MissionPage({
  mission,
  reports,
  trace,
}: PageProps<typeof loader>) {
  const { revalidate } = useRevalidator();
  const [accepting, setAccepting] = useState(false);
  const [failed, setFailed] = useState(false);

  async function accept() {
    setAccepting(true);
    setFailed(false);
    try {
      const path = `/api/missions/${encodeURIComponent(mission.id)}/accept`;
      const response = await fetch(path, { method: 'POST' });
      if (response.ok) await revalidate({ routes: ['missions/[id]'] });
      else setFailed(true);
    } catch {
      setFailed(true);
    } finally {
      setAccepting(false);
    }
  }

  return (
    <article className="page narrow">
      <Link to="/missions" className="back">
        All missions
      </Link>
      <header className="mission-head">
        <Seal rank={mission.rank} large />
        <div>
          <h1>{mission.title}</h1>
          <p>
            {mission.client}, posted on {day(mission.postedAt)}
          </p>
        </div>
      </header>
      <p className="lead">{mission.brief}</p>
      <p>
        Crew:{' '}
        {mission.crew.map((name, index) => (
          <span key={name}>
            {index ? ', ' : ''}
            <Link to={href('/squad/:name', { name })} prefetch="intent">
              {name}
            </Link>
          </span>
        ))}
      </p>

      <div className="actions">
        <button
          type="button"
          className="button"
          disabled={accepting}
          onClick={accept}
        >
          {accepting ? 'Accepting…' : 'Accept the mission'}
        </button>
        <span className="accepted">
          Accepted <b>{mission.accepted}</b>{' '}
          {mission.accepted === 1 ? 'time' : 'times'}
        </span>
      </div>
      {failed ? (
        <p role="alert" className="form-error">
          The server did not record it. Try again.
        </p>
      ) : null}

      <section className="reports">
        <h2>Field reports</h2>
        {/* A new boundary for each run of the loader. Without the key, React
            keeps the whole page as it was until the new reports arrive, the
            number of times accepted included. */}
        <Suspense
          key={trace.run}
          fallback={
            <div className="arriving" role="status">
              Reports are on their way
              <Skeleton widths={[48, 40]} />
            </div>
          }
        >
          <Await resolve={reports}>
            {(items) => (
              <ol>
                {items.map(({ at, from, text }) => (
                  <li key={from}>
                    <b>{from}</b>
                    <time dateTime={at.toISOString()}>
                      {at.toISOString().slice(11, 16)}
                    </time>
                    <p>{text}</p>
                  </li>
                ))}
              </ol>
            )}
          </Await>
        </Suspense>
      </section>
      <Stamp trace={trace} />
    </article>
  );
}
