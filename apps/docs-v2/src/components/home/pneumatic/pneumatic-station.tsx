import { useEffect, useRef } from 'react';
import { DATA, LABEL, LAYERS } from './art.generated';
import {
  REST_POSE,
  poseAt,
  tripLength,
  type Pose,
  type TripKind,
} from './timeline';
import './iso.css';
import './pneumatic.css';

// "The pneumatic station": the landing hero figure.
//
// The static machine (bench, stations, tubes, belt) is precomputed by
// `figures/pneumatic/build.mjs` with the anatomy kit and arrives here as SVG
// strings. This component only moves what moves, by writing attributes on
// refs from one requestAnimationFrame loop (no React re-render per frame):
//
// - the capsule, slotted after the tube it travels in;
// - the runtime lamps on Futon, the controller lamps on the server and the
//   page lines on the console's screen;
// - the clutch pad, the belt's messages and the pulleys' spokes.
//
// The pose at every instant comes from `poseAt` (timeline.ts). The loop
// stops off-screen and in background tabs, and never runs under
// `prefers-reduced-motion` (the figure then shows a finished request and
// still answers clicks and keys).

const RUNTIMES = DATA.runtimes;
type Runtime = (typeof RUNTIMES)[number];

/** Trips in the tour: a request, then a socket, then the next runtime. */
const TOUR: TripKind[] = ['http', 'ws'];

/** How long the tour keeps a runtime the reader picked before cycling again. */
const KEEP_PICK_MS = 20000;

// ── Projection (same camera as the build) ────────────────────────────

const CAM = (() => {
  const { origin, scale, azimuth, elevation } = DATA.projection;
  const a = (azimuth * Math.PI) / 180;
  const e = (elevation * Math.PI) / 180;
  return {
    ox: origin[0],
    oy: origin[1],
    sinA: Math.sin(a),
    cosA: Math.cos(a),
    sinE: Math.sin(e),
    cosE: Math.cos(e),
    k: scale * Math.sqrt(1.6),
  };
})();

/** World point to screen point, as `iso()` in the kit. */
function iso(x: number, y: number, z: number): [number, number] {
  return [
    CAM.ox + (x * CAM.sinA - y * CAM.cosA) * CAM.k,
    CAM.oy + ((x * CAM.cosA + y * CAM.sinA) * CAM.sinE - z * CAM.cosE) * CAM.k,
  ];
}

const f1 = (v: number) => v.toFixed(1);

// ── Capsule ──────────────────────────────────────────────────────────

/** Screen polyline of the capsule centred `at` (0..1) along a route. */
function capsulePath(
  route: readonly (readonly number[])[],
  at: number
): { d: string; alpha: number } {
  const last = route.length - 1;
  const half = DATA.capsule.length / 2;
  const centre = at * last;
  const from = Math.max(0, centre - half);
  const to = Math.min(last, centre + half);
  const point = (s: number) => {
    const i = Math.min(last - 1, Math.floor(s));
    const t = s - i;
    const a = route[i];
    const b = route[i + 1];
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  };
  const points = [point(from)];
  for (let i = Math.ceil(from); i < to; i++)
    if (i > from) points.push(route[i] as number[]);
  points.push(point(to));
  // Fade in and out over the last few units at each port, where the capsule
  // enters a collar and would otherwise be drawn over it.
  const edge = Math.min(centre, last - centre);
  const alpha = Math.max(0, Math.min(1, (edge - 2) / 6));
  return {
    d: 'M' + points.map((p) => `${f1(p[0])} ${f1(p[1])}`).join('L'),
    alpha,
  };
}

// ── Belt ─────────────────────────────────────────────────────────────

/** Messages riding each strand at once. */
const SLOTS = 3;

/** Spokes on one pulley top, turned by `angle` radians. */
function spokesPath(x: number, angle: number): string {
  const { y, z, r0, r1, count } = DATA.pulleys;
  let d = '';
  for (let i = 0; i < count; i++) {
    const a = angle + (i / count) * Math.PI * 2;
    const p = iso(x + Math.cos(a) * r0, y + Math.sin(a) * r0, z);
    const q = iso(x + Math.cos(a) * r1, y + Math.sin(a) * r1, z);
    d += `M${f1(p[0])} ${f1(p[1])}L${f1(q[0])} ${f1(q[1])}`;
  }
  return d;
}

/** Accessible name of the interactive stage for a runtime. */
const labelFor = (runtime: Runtime) =>
  `Pneumatic post. Runtime: ${runtime}. Use the arrow keys or Enter to switch the runtime Futon sends requests to.`;

/** The initial SVG markup, with the first runtime's lamp already lit for SSR. */
const BACK_SSR = LAYERS.back.replace(
  'data-lamp="0"',
  'data-lamp="0" data-on=""'
);

// ── Component ────────────────────────────────────────────────────────

/**
 * The pneumatic station figure in its anatomy-style card: "Fig 1" and a
 * title on top, the interaction hint and the live readout underneath.
 */
export default function PneumaticStation() {
  const stage = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const capsule = useRef<SVGGElement>(null);
  const capsuleBody = useRef<SVGPathElement>(null);
  const capsuleCore = useRef<SVGPathElement>(null);
  const messages = useRef<SVGGElement>(null);
  const readout = useRef<HTMLSpanElement>(null);

  const live = useRef<HTMLSpanElement>(null);
  // Nothing here is React state: the component renders once and every change
  // (runtime included) is written through refs, so no re-render ever touches
  // the large static markup.
  const control = useRef({
    runtime: 0,
    kind: 0,
    t: 0,
    picked: 0,
    restart: () => {},
    describe: (_run: number, _announce: boolean) => {},
  });

  useEffect(() => {
    const root = stage.current;
    const art = svg.current;
    if (!root || !art) return;

    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    const beads = messages.current
      ? (Array.from(messages.current.children) as SVGCircleElement[])
      : [];

    /**
     * Nodes inside the static layers. They live in `dangerouslySetInnerHTML`
     * markup, which React may replace (hydration recovery, a parent
     * re-render), so they are looked up again whenever the cached ones have
     * left the document.
     */
    let nodes = find();
    function find() {
      const svgEl = art as SVGSVGElement;
      return {
        lamps: Array.from(svgEl.querySelectorAll<SVGGElement>('[data-lamp]')),
        bins: Array.from(
          svgEl.querySelectorAll<SVGCircleElement>('[data-bin]')
        ),
        lines: Array.from(
          svgEl.querySelectorAll<SVGPathElement>('[data-line]')
        ),
        send: svgEl.querySelector<SVGGElement>('[data-route="send"]'),
        lanes: RUNTIMES.map((_, i) =>
          svgEl.querySelector<SVGGElement>(`[data-route="lane-${i}"]`)
        ),
        clutch: svgEl.querySelector<SVGGElement>('[data-layer="clutch"]'),
        spokes: DATA.pulleys.xs.map((x) =>
          svgEl.querySelector<SVGPathElement>(
            `[data-pulley="${x < 0 ? 'left' : 'right'}"] path`
          )
        ),
      };
    }

    // Belt state: speed eases toward 1 while the socket is open, and the
    // phase (in strand lengths) advances with it.
    const belt = { speed: 0, phase: 0, spin: 0, sent: 0 };
    let slot: SVGGElement | null = null;
    let lastText = '';

    /**
     * Update the accessible name with the runtime, and announce it through
     * the live region only when the reader picked it (not on tour steps).
     */
    function describe(run: number, announce: boolean) {
      root?.setAttribute('aria-label', labelFor(RUNTIMES[run]));
      if (announce && live.current)
        live.current.textContent = `Runtime: ${RUNTIMES[run]}`;
    }

    /** Write one pose to the DOM. */
    const draw = (pose: Pose, run: number) => {
      if (!nodes.lamps[0]?.isConnected || !nodes.send?.isConnected) {
        nodes = find();
        slot = null;
      }
      const { lamps, bins, lines, clutch, spokes } = nodes;
      lamps.forEach((lamp) =>
        lamp.toggleAttribute('data-on', Number(lamp.dataset.lamp) === run)
      );
      bins.forEach((bin, i) => bin.toggleAttribute('data-on', i === pose.bin));
      lines.forEach((line, i) =>
        line.toggleAttribute('data-hidden', i >= pose.page)
      );

      const cap = capsule.current;
      if (cap && capsuleBody.current && capsuleCore.current) {
        if (pose.capsule) {
          const host =
            pose.capsule.route === 'send' ? nodes.send : nodes.lanes[run];
          if (host && slot !== host) {
            host.after(cap);
            slot = host;
          }
          const route =
            pose.capsule.route === 'send' ? DATA.send : DATA.lanes[run];
          const { d, alpha } = capsulePath(route, pose.capsule.at);
          capsuleBody.current.setAttribute('d', d);
          capsuleCore.current.setAttribute('d', d);
          cap.dataset.carrying = pose.capsule.carrying;
          cap.setAttribute('opacity', alpha.toFixed(2));
        } else {
          cap.setAttribute('opacity', '0');
        }
      }

      if (clutch) {
        const move = pose.clutch * 1.15;
        clutch.setAttribute(
          'transform',
          move
            ? `translate(${(DATA.clutch[0] * move).toFixed(2)} ${(DATA.clutch[1] * move).toFixed(2)})`
            : ''
        );
      }

      // Messages: each strand carries SLOTS beads, evenly spaced, that fade
      // in as they leave one pulley and out as they reach the other.
      const show = Math.min(1, belt.speed * 1.4);
      beads.forEach((bead, i) => {
        const strand =
          i < SLOTS ? DATA.strands.toServer : DATA.strands.toClient;
        const u =
          (((belt.phase + (i % SLOTS) / SLOTS + (i < SLOTS ? 0 : 0.17)) % 1) +
            1) %
          1;
        const [a, b] = strand;
        const fade = Math.min(1, u / 0.08, (1 - u) / 0.08);
        bead.setAttribute('cx', f1(a[0] + (b[0] - a[0]) * u));
        bead.setAttribute('cy', f1(a[1] + (b[1] - a[1]) * u));
        bead.setAttribute('opacity', (fade * show).toFixed(2));
      });
      spokes.forEach((path, i) =>
        path?.setAttribute('d', spokesPath(DATA.pulleys.xs[i], belt.spin))
      );

      const name = RUNTIMES[run];
      const text = pose.open
        ? `${pose.phase} · ${belt.sent} msgs · ${name}`
        : `${pose.phase} · ${name}`;
      if (text !== lastText && readout.current) {
        readout.current.textContent = text;
        lastText = text;
      }
    };

    const state = control.current;
    state.describe = describe;
    let frame = 0;
    let last = 0;
    let visible = false;

    const tick = (now: number) => {
      const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
      last = now;
      const kind = TOUR[state.kind];
      state.t += dt;
      if (state.t >= tripLength(kind)) {
        // Next trip; after a socket, move on to the next runtime unless the
        // reader picked one recently.
        state.t = 0;
        state.kind = (state.kind + 1) % TOUR.length;
        if (
          state.kind === 0 &&
          performance.now() - state.picked > KEEP_PICK_MS
        ) {
          state.runtime = (state.runtime + 1) % RUNTIMES.length;
          describe(state.runtime, false);
        }
        belt.sent = 0;
      }
      const pose = poseAt(TOUR[state.kind], state.t);
      // Belt: ease the speed toward the socket's state, then advance.
      const target = pose.open ? 1 : 0;
      belt.speed += (target - belt.speed) * (1 - Math.exp(-dt / 0.35));
      if (Math.abs(target - belt.speed) < 1e-3) belt.speed = target;
      const before = belt.phase;
      belt.phase += belt.speed * dt * 0.42;
      belt.spin += belt.speed * dt * 2.6;
      if (pose.open)
        belt.sent +=
          Math.floor(before * SLOTS) !== Math.floor(belt.phase * SLOTS) ? 2 : 0;
      draw(pose, state.runtime);
      frame = visible && !still.matches ? requestAnimationFrame(tick) : 0;
    };

    const run = () => {
      if (!frame && visible && !still.matches) {
        last = 0;
        frame = requestAnimationFrame(tick);
      }
    };

    /** Restart from a fresh request (after the reader picks a runtime). */
    state.restart = () => {
      state.t = 0;
      state.kind = 0;
      belt.sent = 0;
      if (still.matches) draw(REST_POSE, state.runtime);
      run();
    };

    const observer = new IntersectionObserver(
      (entries) => {
        visible =
          entries[entries.length - 1].isIntersecting && !document.hidden;
        if (visible) run();
      },
      { rootMargin: '120px 0px' }
    );
    observer.observe(root);
    const onVisibility = () => {
      if (document.hidden) visible = false;
      else {
        const box = root.getBoundingClientRect();
        visible = box.bottom > -120 && box.top < window.innerHeight + 120;
        run();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    const onMotion = () =>
      still.matches ? draw(REST_POSE, state.runtime) : run();
    still.addEventListener('change', onMotion);

    draw(
      still.matches ? REST_POSE : poseAt(TOUR[state.kind], state.t),
      state.runtime
    );

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      still.removeEventListener('change', onMotion);
    };
  }, []);

  /** Select a runtime (wrapping), keep it for a while and send a new request. */
  const pick = (next: number) => {
    const value = (next + RUNTIMES.length) % RUNTIMES.length;
    control.current.runtime = value;
    control.current.picked = performance.now();
    control.current.describe(value, true);
    control.current.restart();
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[
      event.key
    ];
    if (step !== undefined) {
      event.preventDefault();
      pick(control.current.runtime + step);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      pick(control.current.runtime + 1);
    }
  };

  return (
    <figure className="pt iso relative m-0 select-none rounded-2xl border border-border bg-[var(--anatomy-card)] p-3 shadow-sm sm:p-4">
      <figcaption className="sr-only">{LABEL}</figcaption>
      <div className="flex items-baseline justify-between gap-4 px-1 font-mono text-[11px] text-[var(--anatomy-muted)]">
        <span>Fig 1</span>
        <span className="text-[var(--anatomy-strong)]">
          One request, end to end
        </span>
      </div>

      <div
        ref={stage}
        tabIndex={0}
        role="group"
        aria-label={labelFor(RUNTIMES[0])}
        onKeyDown={onKeyDown}
        className="relative -mx-1 my-1 overflow-hidden rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <svg
          ref={svg}
          className="iso-svg"
          viewBox={`0 0 ${DATA.width} ${DATA.height}`}
          role="img"
          aria-label={LABEL}
        >
          <g
            data-layer="bench"
            dangerouslySetInnerHTML={{ __html: LAYERS.bench }}
          />
          <g data-layer="back" dangerouslySetInnerHTML={{ __html: BACK_SSR }} />
          <g
            data-layer="faces"
            dangerouslySetInnerHTML={{ __html: LAYERS.faces }}
          />
          <g
            data-layer="ports"
            dangerouslySetInnerHTML={{ __html: LAYERS.ports }}
          />
          <g
            data-layer="tubes"
            dangerouslySetInnerHTML={{ __html: LAYERS.tubes }}
          />
          {/* Lives in the tube layer once the loop starts (moved after its route). */}
          <g ref={capsule} className="pt-capsule" opacity="0">
            <path
              ref={capsuleBody}
              className="pt-capsule-body"
              strokeWidth={DATA.capsule.r * 2}
            />
            <path
              ref={capsuleCore}
              className="pt-capsule-core"
              strokeWidth={DATA.capsule.r * 0.9}
            />
          </g>
          <g
            data-layer="clutch"
            dangerouslySetInnerHTML={{ __html: LAYERS.clutch }}
          />
          <g
            data-layer="belt"
            dangerouslySetInnerHTML={{ __html: LAYERS.belt }}
          />
          {/* Nameplates along the front edge, one under each element. */}
          <g
            data-layer="front"
            dangerouslySetInnerHTML={{ __html: LAYERS.front }}
          />
          <g ref={messages}>
            {Array.from({ length: SLOTS * 2 }, (_, i) => (
              <circle
                key={i}
                className="pt-message"
                data-from={i < SLOTS ? 'client' : 'server'}
                r={DATA.message}
                cx={-20}
                cy={-20}
                opacity="0"
              />
            ))}
          </g>
          {/* Click target over the Futon drum: switches the runtime. */}
          <ellipse
            className="pt-hit"
            cx={DATA.futon.c[0]}
            cy={DATA.futon.c[1]}
            rx={DATA.futon.rx}
            ry={DATA.futon.ry}
            onClick={() => pick(control.current.runtime + 1)}
          >
            <title>Switch runtime</title>
          </ellipse>
        </svg>
      </div>

      <div className="flex items-baseline justify-between gap-4 px-1 font-mono text-[11px] text-[var(--anatomy-muted)]">
        <span className="hidden shrink-0 sm:inline">
          Click Futon to switch runtime
        </span>
        <span
          ref={readout}
          className="ml-auto min-w-0 truncate text-right text-[var(--anatomy-strong)]"
          aria-hidden="true"
        >
          {`${REST_POSE.phase} · ${RUNTIMES[0]}`}
        </span>
      </div>
      <span ref={live} className="sr-only" aria-live="polite" />
    </figure>
  );
}
