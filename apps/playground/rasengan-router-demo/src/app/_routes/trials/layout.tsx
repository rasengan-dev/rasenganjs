import { NavLink, Outlet, href } from 'rasengan';

const trials = [
  { kind: 'missing', title: 'Throw notFound()' },
  { kind: 'loader', title: 'Throw in the loader' },
  { kind: 'render', title: 'Throw while rendering' },
  { kind: 'stream', title: 'Reject a streamed promise' },
];

export default function TrialsLayout() {
  return (
    <div className="page">
      <h1>Trials</h1>
      <div className="split">
        <nav aria-label="Trials" className="members">
          {trials.map(({ kind, title }) => (
            <NavLink key={kind} to={href('/trials/:kind', { kind })}>
              {title}
            </NavLink>
          ))}
        </nav>
        <Outlet />
      </div>
    </div>
  );
}
