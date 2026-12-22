import { NavLink, Outlet, defineLoader, href, type PageProps } from 'rasengan';
import { Stamp } from '@/components/Stamp';
import { desk } from '@/server/desk';
import { trace } from '@/server/trace';

export const loader = defineLoader(async (args) => ({
  props: {
    trace: await trace('squad/layout', args, 250),
    members: desk.members.map(({ name, title }) => ({ name, title })),
  },
  // The picture of a shared link, for every member page under this layout
  meta: { openGraph: { url: '', image: '/og-squad.png' } },
}));

export default function SquadLayout({
  members,
  trace,
}: PageProps<typeof loader>) {
  return (
    <div className="page">
      <h1>Squad</h1>
      <div className="split">
        <div>
          <nav aria-label="Members" className="members">
            {members.map(({ name, title }) => (
              <NavLink
                key={name}
                to={href('/squad/:name', { name })}
                prefetch="intent"
              >
                {name}
                <small>{title}</small>
              </NavLink>
            ))}
          </nav>
          <Stamp trace={trace} />
        </div>
        <Outlet context={{ size: members.length }} />
      </div>
    </div>
  );
}
