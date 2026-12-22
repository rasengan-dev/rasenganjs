import type { LoaderArgs } from 'rasengan';
import { desk } from './desk';

/** What a loader says of its own run. `<Stamp>` shows it. */
export interface Trace {
  route: string;
  run: number;
  at: Date;
  ms: number;
  /** Where the loader ran: always "server" with `export const loader`. */
  where: 'server' | 'browser';
}

export function readCookie(request: Request, name: string) {
  const cookies = request.headers.get('cookie')?.split(/;\s*/) ?? [];
  return cookies
    .find((cookie) => cookie.startsWith(`${name}=`))
    ?.slice(name.length + 1);
}

const factors: Record<string, number> = { fast: 0.1, normal: 1, slow: 3 };

/** Waits as a database would, times the speed chosen in the flight recorder. */
export function latency(request: Request, ms: number) {
  const factor = factors[readCookie(request, 'latency') ?? 'normal'] ?? 1;
  return new Promise<void>((resolve) => setTimeout(resolve, ms * factor));
}

/** Waits, then counts the run of a loader. */
export async function trace(
  route: string,
  { request }: Pick<LoaderArgs, 'request'>,
  ms: number
): Promise<Trace> {
  const start = performance.now();
  await latency(request, ms);
  desk.runs[route] = (desk.runs[route] ?? 0) + 1;
  return {
    route,
    run: desk.runs[route],
    at: new Date(),
    ms: Math.round(performance.now() - start),
    where: typeof window === 'undefined' ? 'server' : 'browser',
  };
}
