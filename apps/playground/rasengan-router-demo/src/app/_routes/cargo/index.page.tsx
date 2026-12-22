import { Suspense } from 'react';
import { Await, defineLoader, type PageProps } from 'rasengan';
import { Stamp } from '@/components/Stamp';
import { latency, trace } from '@/server/trace';

export const loader = defineLoader(async (args) => ({
  props: {
    trace: await trace('cargo/index', args, 120),
    date: new Date(Date.UTC(2026, 11, 22)),
    map: new Map([
      ['rice', 12],
      ['ink', 3],
    ]),
    set: new Set(['north', 'east']),
    bigint: 9007199254740993n,
    url: new URL('https://rasengan.dev/docs'),
    regexp: /rasen(gan|shuriken)/gi,
    nothing: undefined,
    nan: NaN,
    promise: latency(args.request, 1500).then(() => new Set(['late', 'crate'])),
  },
}));

const typeOf = (value: unknown) =>
  value !== null && typeof value === 'object'
    ? value.constructor.name
    : typeof value;

export default function Cargo(props: PageProps<typeof loader>) {
  const { date, map, set, bigint, url, regexp, nothing, nan, promise } = props;
  const rows: [string, unknown, string][] = [
    ['date', date, date.toISOString()],
    ['map', map, [...map].map(([k, v]) => `${k}: ${v}`).join(', ')],
    ['set', set, [...set].join(', ')],
    ['bigint', bigint, String(bigint)],
    ['url', url, url.hostname],
    ['regexp', regexp, String(regexp)],
    ['nothing', nothing, String(nothing)],
    ['nan', nan, String(nan)],
  ];

  return (
    <div className="page">
      <h1>Cargo</h1>
      <p className="lead">
        What the loader returns is what the component gets. JSON would have lost
        most of this on the way.
      </p>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Prop</th>
              <th>Type on arrival</th>
              <th>Value</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([name, value, text]) => (
              <tr key={name}>
                <td>{name}</td>
                <td>{typeOf(value)}</td>
                <td>{text}</td>
              </tr>
            ))}
            <tr>
              <td>promise</td>
              <td>{typeOf(promise)}</td>
              <td>
                <Suspense fallback={<span className="arriving">pending…</span>}>
                  <Await resolve={promise}>
                    {(late) => `${typeOf(late)}: ${[...late].join(', ')}`}
                  </Await>
                </Suspense>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <Stamp trace={props.trace} />
    </div>
  );
}

Cargo.metadata = {
  title: 'Cargo',
  description: 'The types that turbo-stream keeps.',
};
