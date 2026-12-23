import {
  defineClientLoader,
  defineLoader,
  notFound,
  type ClientLoaderArgs,
  type PageProps,
} from 'rasengan';
import { RouteError } from '@/components/RouteError';
import { Skeleton } from '@/components/Skeleton';
import { Stamp } from '@/components/Stamp';
import { findMember } from '@/server/desk';
import { trace } from '@/server/trace';

export const loader = defineLoader(async (args) => {
  console.log('run on server');
  const run = await trace('squad/[name]', args, 700);
  const member = findMember(args.params.name);
  if (!member) throw notFound(`Nobody here is called "${args.params.name}".`);
  return {
    props: { trace: run, member },
    meta: { title: member.name, description: member.bio },
  };
});

// A client loader (RFC-0020): a member file read once comes from this cache,
// without a data request, until the page reloads. With `hydrate`, the file the
// server rendered goes into the cache too, from the hydration data
type MemberFile = Awaited<
  ReturnType<ClientLoaderArgs<typeof loader>['serverLoader']>
>;
const files = new Map<string, MemberFile>();

export const clientLoader = defineClientLoader<typeof loader>(
  async ({ params, serverLoader }) => {
    console.log('run on client');
    const cached = files.get(params.name!);
    console.log({ cached });
    if (cached) return cached;
    const file = await serverLoader();
    files.set(params.name!, file);
    console.log({ file });
    return file;
  }
);
clientLoader.hydrate = true;

export const ErrorBoundary = RouteError;

// Shorter than the default: the panel answers the click sooner
export const pendingDelay = 120;

export function Pending() {
  return (
    <section className="file" aria-busy="true">
      <p className="sr-only" role="status">
        Loading the file
      </p>
      <h2>
        <Skeleton widths={[7]} />
      </h2>
      <Skeleton widths={[44, 30, 52, 52, 52]} />
    </section>
  );
}

export default function MemberPage({
  member,
  trace,
}: PageProps<typeof clientLoader>) {
  return (
    <section className="file">
      <h2>{member.name}</h2>
      <p>
        {member.title}, {member.nature.toLowerCase()} nature
      </p>
      <p className="lead">{member.bio}</p>
      <dl className="stats">
        {Object.entries(member.stats).map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>
              <i style={{ width: `${value}%` }} />
              <span>{value}</span>
            </dd>
          </div>
        ))}
      </dl>
      <Stamp trace={trace} />
    </section>
  );
}
