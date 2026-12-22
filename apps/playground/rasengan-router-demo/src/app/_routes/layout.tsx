import {
  Link,
  NavLink,
  Outlet,
  ScrollRestoration,
  defineLoader,
  useNavigation,
  useRevalidator,
  type PageProps,
} from 'rasengan';
import { Orb } from '@/components/Orb';
import { Recorder } from '@/components/Recorder';
import { Stamp } from '@/components/Stamp';
import { desk } from '@/server/desk';
import { readCookie, trace } from '@/server/trace';

// The root layout keeps its data from page to page: this loader runs again
// when the search changes, or when it is asked to (`revalidate()`).
export const loader = defineLoader(async (args) => ({
  props: {
    trace: await trace('layout', args, 40),
    missionCount: desk.missions.length,
    signedIn: readCookie(args.request, 'gate') === 'open',
  },
}));

export default function RootLayout({
  trace,
  missionCount,
  signedIn,
}: PageProps<typeof loader>) {
  const navigation = useNavigation();
  const { state } = useRevalidator();
  const busy = navigation.state === 'loading' || state === 'loading';

  return (
    <div className="shell">
      <header className="masthead">
        <Link to="/" className="brand">
          <Orb size={34} busy={busy} />
          Mission desk
        </Link>
        <nav aria-label="Main">
          <NavLink to="/missions">
            Missions <small>{missionCount}</small>
          </NavLink>
          <NavLink to="/squad">Squad</NavLink>
          <NavLink to="/cargo">Cargo</NavLink>
          <NavLink to="/vault">
            Vault <small>{signedIn ? 'open' : 'locked'}</small>
          </NavLink>
          <NavLink to="/trials">Trials</NavLink>
        </nav>
      </header>
      <main>
        <Outlet />
      </main>
      <footer>
        <Stamp trace={trace} />
      </footer>
      <Recorder />
      <ScrollRestoration />
    </div>
  );
}
