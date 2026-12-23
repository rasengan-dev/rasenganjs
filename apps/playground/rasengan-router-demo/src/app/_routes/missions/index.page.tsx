import {
  Link,
  defineLoader,
  href,
  useNavigation,
  useSearchParams,
  type PageProps,
} from 'rasengan';
import { RouteError } from '@/components/RouteError';
import { Seal } from '@/components/Seal';
import { Stamp } from '@/components/Stamp';
import { desk } from '@/server/desk';
import { trace } from '@/server/trace';

const ranks = ['S', 'A', 'B', 'C', 'D'];

export const loader = defineLoader(async (args) => {
  const { searchParams } = new URL(args.request.url);
  const rank = searchParams.get('rank');
  const text = searchParams.get('q')?.trim().toLowerCase() ?? '';

  return {
    props: {
      trace: await trace('missions/index', args, 500),
      missions: desk.missions.filter(
        (mission) =>
          (!rank || mission.rank === rank) &&
          mission.title.toLowerCase().includes(text)
      ),
    },
  };
});

// A page keeps its data when only the search changes. This one reads the
// search, so its loader has to run again.
export const shouldRevalidate = ({
  defaultShouldRevalidate,
}: {
  defaultShouldRevalidate: boolean;
}) => defaultShouldRevalidate;

export const ErrorBoundary = RouteError;

export default function Missions({
  missions,
  trace,
}: PageProps<typeof loader>) {
  const [search, setSearch] = useSearchParams();
  const navigation = useNavigation();
  const filtering =
    navigation.state === 'loading' &&
    navigation.location.pathname === '/missions';
  // While a filter loads, its button is already pressed
  const shown = filtering
    ? new URLSearchParams(navigation.location.search)
    : search;

  const filter = (name: string, value: string) =>
    void setSearch(
      (previous) => {
        if (value) previous.set(name, value);
        else previous.delete(name);
        return previous;
      },
      { replace: true, preventScrollReset: true }
    );

  return (
    <div className="page">
      <header className="page-head">
        <h1>Missions</h1>
        <Link to="/missions/new" className="button">
          Post a mission
        </Link>
      </header>

      <div className="filters">
        <input
          type="search"
          aria-label="Search the missions"
          placeholder="Search the titles"
          defaultValue={search.get('q') ?? ''}
          onChange={(event) => filter('q', event.target.value)}
        />
        <div role="group" aria-label="Rank" className="ranks">
          {['', ...ranks].map((rank) => (
            <button
              key={rank}
              type="button"
              aria-pressed={(shown.get('rank') ?? '') === rank}
              onClick={() => filter('rank', rank)}
            >
              {rank || 'All'}
            </button>
          ))}
        </div>
      </div>

      <ul className="missions" aria-busy={filtering}>
        {missions.map(({ id, title, rank, client, reward, accepted }) => (
          <li key={id}>
            <Link to={href('/missions/:id', { id })}>
              <Seal rank={rank} />
              <span>
                <strong>{title}</strong>
                <small>
                  {client}
                  {accepted
                    ? `, accepted ${accepted === 1 ? 'once' : `${accepted} times`}`
                    : ''}
                </small>
              </span>
              <span className="reward">{reward.toLocaleString('en')} ryo</span>
            </Link>
          </li>
        ))}
      </ul>
      {missions.length === 0 ? (
        <p className="empty">
          No mission matches. Clear the search, or choose another rank.
        </p>
      ) : null}
      <Stamp trace={trace} />
    </div>
  );
}

Missions.metadata = {
  title: 'Missions',
  description: 'The open missions, filtered on the server.',
};
