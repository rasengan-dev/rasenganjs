// The pneumatic station's model: one pure function from time to pose.
//
// The figure loops through two kinds of trip, alternating, and moves to the
// next runtime after each pair:
//
// - an HTTP request: a capsule leaves the Rasengan console, drops into Futon,
//   goes out through the outlet of the selected runtime to the Rasengan
//   Server, waits while a controller handles it, and comes back the same way
//   (a single-tube pneumatic post reverses the air for the return). When it
//   lands, the page renders on the console's screen;
// - a WebSocket: the same round trip carries the upgrade, then Futon's clutch
//   presses the belt and messages ride it both ways until it closes.
//
// Everything the live component draws (capsule position, lamps, screen,
// clutch, belt speed, readout) comes from `poseAt`, so the motion, the
// lamps and the words always agree.

/** Which tube the capsule is in, and where along it (0 = start, 1 = end). */
export type CapsulePose = {
  route: 'send' | 'lane';
  at: number;
  /** What it carries: the request on the way out, the response on the way back. */
  carrying: 'request' | 'response';
};

/** Everything the figure shows at one instant. */
export type Pose = {
  capsule: CapsulePose | null;
  /** True while Futon holds the capsule (its runtime lamp pulses). */
  inFuton: boolean;
  /** Controller bin lit at the server, or -1. */
  bin: number;
  /** How many lines of the page are drawn on the console screen. */
  page: number;
  /** Clutch engagement, 0 (released) to 1 (pressing the belt). */
  clutch: number;
  /** True while the socket is open (the belt carries messages). */
  open: boolean;
  /** Readout phase text, without the runtime. */
  phase: string;
};

/** A trip in the loop: an HTTP request or a WebSocket session. */
export type TripKind = 'http' | 'ws';

/** Lines of the page skeleton on the console screen (see build.mjs). */
export const PAGE_LINES = 6;

/** Durations of each leg, in seconds. */
const LEG = {
  appear: 0.3,
  send: 1.05,
  futon: 0.45,
  lane: 0.85,
  server: 0.65,
  back: 0.25,
  render: 0.9,
  rest: 1.3,
  engage: 0.5,
  open: 5.2,
  release: 0.5,
};

/** The request each kind of trip makes, and the controller that serves it. */
const TRIPS: Record<
  TripKind,
  { method: string; path: string; bin: number; handler: string }
> = {
  http: { method: 'GET', path: '/posts', bin: 1, handler: 'PostsController' },
  ws: { method: 'GET', path: '/chat', bin: 4, handler: 'ChatGateway' },
};

/** Total length of one trip of this kind, in seconds. */
export function tripLength(kind: TripKind): number {
  const round =
    LEG.appear +
    2 * LEG.send +
    LEG.futon +
    2 * LEG.lane +
    LEG.server +
    LEG.back;
  return kind === 'http'
    ? round + LEG.render + LEG.rest
    : round + LEG.engage + LEG.open + LEG.release + LEG.rest;
}

/** Smooth start and stop for each leg of the capsule's travel. */
const ease = (x: number) => x * x * (3 - 2 * x);

/**
 * The pose at `t` seconds into a trip of `kind`. The capsule's legs are
 * listed in order; the first leg whose window contains `t` sets the pose.
 */
export function poseAt(kind: TripKind, t: number): Pose {
  const trip = TRIPS[kind];
  const label = `${trip.method} ${trip.path}${kind === 'ws' ? ' · upgrade' : ''}`;
  const base: Pose = {
    capsule: null,
    inFuton: false,
    bin: -1,
    page: kind === 'http' ? 0 : PAGE_LINES,
    clutch: 0,
    open: false,
    phase: label,
  };
  let clock = 0;
  const leg = (length: number) => {
    const start = clock;
    clock += length;
    return t >= start && t < clock ? (t - start) / length : null;
  };

  let x: number | null;
  if ((x = leg(LEG.appear)) !== null)
    return {
      ...base,
      capsule: { route: 'send', at: 0, carrying: 'request' },
      phase: `${label} · sending`,
    };
  if ((x = leg(LEG.send)) !== null)
    return {
      ...base,
      capsule: { route: 'send', at: ease(x), carrying: 'request' },
      phase: `${label} · sending`,
    };
  if ((x = leg(LEG.futon)) !== null)
    return { ...base, inFuton: true, phase: `${label} · futon` };
  if ((x = leg(LEG.lane)) !== null)
    return {
      ...base,
      capsule: { route: 'lane', at: ease(x), carrying: 'request' },
      phase: `${label} · futon`,
    };
  if ((x = leg(LEG.server)) !== null)
    return { ...base, bin: trip.bin, phase: `${trip.handler}` };
  if ((x = leg(LEG.lane)) !== null)
    return {
      ...base,
      capsule: { route: 'lane', at: 1 - ease(x), carrying: 'response' },
      phase:
        kind === 'http' ? '200 OK · returning' : '101 Switching · returning',
    };
  if ((x = leg(LEG.back)) !== null)
    return {
      ...base,
      inFuton: true,
      phase:
        kind === 'http' ? '200 OK · returning' : '101 Switching · returning',
    };
  if ((x = leg(LEG.send)) !== null)
    return {
      ...base,
      capsule: { route: 'send', at: 1 - ease(x), carrying: 'response' },
      phase:
        kind === 'http' ? '200 OK · returning' : '101 Switching · returning',
    };

  if (kind === 'http') {
    if ((x = leg(LEG.render)) !== null)
      return {
        ...base,
        page: Math.min(PAGE_LINES, Math.floor(x * (PAGE_LINES + 1))),
        phase: '200 OK · rendering',
      };
    return { ...base, page: PAGE_LINES, phase: `${label} · 200 OK` };
  }
  const socket = `ws ${trip.path}`;
  if ((x = leg(LEG.engage)) !== null)
    return { ...base, clutch: ease(x), phase: `${socket} · opening` };
  if ((x = leg(LEG.open)) !== null)
    return { ...base, clutch: 1, open: true, phase: `${socket} · open` };
  if ((x = leg(LEG.release)) !== null)
    return { ...base, clutch: 1 - ease(x), phase: `${socket} · closing` };
  return { ...base, phase: `${socket} · closed` };
}

/** The resting pose shown before any motion and under reduced motion. */
export const REST_POSE: Pose = poseAt('http', tripLength('http') - 0.01);
