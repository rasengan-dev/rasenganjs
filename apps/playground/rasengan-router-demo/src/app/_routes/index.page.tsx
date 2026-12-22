import type { ComponentProps } from 'react';
import { Link, useNavigation } from 'rasengan';
import { Orb } from '@/components/Orb';

const experiments: {
  to: ComponentProps<typeof Link>['to'];
  title: string;
  shows: string;
  watch: string;
}[] = [
  {
    to: '/missions/glass-bridge',
    title: 'Open a mission',
    shows: 'Pending, then a streamed promise',
    watch:
      'The skeleton shows after 300 ms, the page after 900, the field reports later still.',
  },
  {
    to: '/missions',
    title: 'Filter the missions',
    shows: 'Search parameters and shouldRevalidate',
    watch: 'The list stays on screen and dims while the server answers.',
  },
  {
    to: '/squad',
    title: 'Read the squad files',
    shows: 'A nested layout, and prefetch on hover',
    watch:
      'Only the file on the right loads. Hover a name for a moment first, and it opens at once.',
  },
  {
    to: '/missions/new',
    title: 'Post a mission',
    shows: 'An API route, revalidation and useBlocker',
    watch: 'Type a title, then try to leave.',
  },
  {
    to: '/vault',
    title: 'Enter the vault',
    shows: 'A redirect thrown by a loader',
    watch: 'You land at the gate. Open it, and the vault lets you in.',
  },
  {
    to: '/cargo',
    title: 'Inspect the cargo',
    shows: 'Types that survive the trip',
    watch: 'A Date is still a Date in the browser, and a Map is still a Map.',
  },
  {
    to: '/trials',
    title: 'Break something',
    shows: 'Error boundaries and statuses',
    watch: 'The page fails. The layouts around it do not.',
  },
];

export default function Home() {
  const busy = useNavigation().state === 'loading';

  return (
    <div className="page">
      <section className="opening">
        <div>
          <h1>Every route loads its data on the server.</h1>
          <p className="lead">
            This desk runs on the router of Rasengan.js. Follow a link and read
            the recorder below: one request per navigation, whatever the number
            of loaders behind it.
          </p>
        </div>
        <Orb size={260} busy={busy} />
      </section>

      <ul className="experiments">
        {experiments.map(({ to, title, shows, watch }) => (
          <li key={title}>
            <Link to={to}>
              <strong>{title}</strong>
              <span>{shows}</span>
              <span className="watch">{watch}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

Home.metadata = {
  title: 'Mission desk',
  description: 'A playground for the router and the server loaders.',
};
