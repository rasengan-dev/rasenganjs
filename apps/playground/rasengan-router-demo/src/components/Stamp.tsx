import type { Trace } from '@/server/trace';

/** 14:02:11.120: the same text on the server and in the browser. */
export const time = (date: Date) => date.toISOString().slice(11, 23);

/** The run of the loader behind a panel. It flashes when the loader runs again. */
export function Stamp({ trace }: { trace: Trace }) {
  return (
    <p className="stamp" key={trace.run}>
      <b>{trace.route}</b>
      <span>run {trace.run}</span>
      <span>on the {trace.where}</span>
      <span>{trace.ms} ms</span>
      <span>{time(trace.at)} UTC</span>
    </p>
  );
}
