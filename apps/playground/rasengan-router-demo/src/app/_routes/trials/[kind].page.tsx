import { Suspense } from 'react';
import { Await, Link, defineLoader, notFound, type PageProps } from 'rasengan';
import { RouteError } from '@/components/RouteError';
import { Stamp } from '@/components/Stamp';
import { latency, trace } from '@/server/trace';

export const loader = defineLoader(async (args) => {
  const { kind } = args.params;
  const run = await trace('trials/[kind]', args, 200);

  if (kind === 'loader') throw new Error('The records room is on fire');
  if (kind !== 'render' && kind !== 'stream') {
    throw notFound(`There is no trial called "${kind}".`);
  }

  return {
    props: {
      trace: run,
      kind,
      late:
        kind === 'stream'
          ? latency(args.request, 1200).then((): string => {
              throw new Error('The messenger got lost');
            })
          : null,
    },
    meta: { title: `Trial: ${kind}` },
  };
});

export const ErrorBoundary = RouteError;

export default function Trial({ kind, late, trace }: PageProps<typeof loader>) {
  if (kind === 'render') throw new Error('The component dropped the scroll');

  return (
    <section className="file">
      <h2>The page is fine</h2>
      <p>Only the message below fails, inside its own Await.</p>
      {late ? (
        <Suspense fallback={<p className="arriving">Waiting for a message…</p>}>
          <Await
            resolve={late}
            errorElement={
              <p role="alert" className="form-error">
                The message never arrived. <Link to="/trials">Go back</Link>
              </p>
            }
          >
            {(text) => <p>{text}</p>}
          </Await>
        </Suspense>
      ) : null}
      <Stamp trace={trace} />
    </section>
  );
}
