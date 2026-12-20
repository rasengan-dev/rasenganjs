import { memo, useEffect, useRef } from 'react';
import { Link } from 'rasengan';
import { DATA, LABEL, LAYERS } from './art.generated';
import '../pneumatic/iso.css';
import '../pneumatic/pneumatic.css';
import './board.css';

// "One core, any runtime": the board figure of the "Runs anywhere" section.
//
// The static board is precomputed by `figures/board/build.mjs` with the
// anatomy kit. This component moves what moves, through attributes written
// from one requestAnimationFrame loop:
//
// - the three runtime cartridges: the seated one sinks into the connector,
//   the others stand proud (each is clipped at its slot, so the part inside
//   the connector never shows);
// - the lit traces and the signal pulses: from the seated cartridge into
//   Futon, then from Futon out to the Rasengan and Rasengan Server modules;
// - the slot LEDs.
//
// Clicking a cartridge (a real button laid over it) seats it. Futon and the
// two modules are links to their docs; hovering one, or one of the runtime
// cards under the figure (`focus` prop), brings its traces forward. The
// tour swaps the runtime every few seconds until the reader picks one; the
// loop stops off-screen, and under reduced motion the figure is still.

export type BoardFocus =
  'futon' | 'rasengan' | 'server' | 'node' | 'bun' | 'workerd' | null;

const RUNTIMES = DATA.runtimes;

/** Seconds between automatic swaps, and how long a reader's pick is kept. */
const TOUR_EVERY = 5.5;
const KEEP_PICK_MS = 20000;
/** One pulse cycle: half to reach Futon, half to reach the modules. */
const PULSE_PERIOD = 1.8;
const PULSES = 2;

/** Length of a screen polyline and the point at distance `d` along it. */
function measure(points: readonly (readonly number[])[]) {
  const lengths = [0];
  for (let i = 1; i < points.length; i++) {
    lengths.push(
      lengths[i - 1] +
        Math.hypot(
          points[i][0] - points[i - 1][0],
          points[i][1] - points[i - 1][1]
        )
    );
  }
  const total = lengths[lengths.length - 1];
  return {
    total,
    at(d: number): [number, number] {
      const i = Math.max(
        1,
        lengths.findIndex((l) => l >= d)
      );
      const t = (d - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
      return [
        points[i - 1][0] + (points[i][0] - points[i - 1][0]) * t,
        points[i - 1][1] + (points[i][1] - points[i - 1][1]) * t,
      ];
    },
  };
}
const LANES = DATA.lanes.map((lane) => ({
  ...lane,
  path: measure(lane.points),
}));

const pct = (value: number, total: number) => `${(value / total) * 100}%`;
const boxStyle = (b: { x: number; y: number; w: number; h: number }) => ({
  left: pct(b.x, DATA.width),
  top: pct(b.y, DATA.height),
  width: pct(b.w, DATA.width),
  height: pct(b.h, DATA.height),
});

/**
 * The static SVG. Memoised with no props, so it renders once: the loop
 * writes into its markup and no React re-render ever replaces it.
 */
const Art = memo(function Art() {
  return (
    <svg
      className="iso-svg"
      viewBox={`0 0 ${DATA.width} ${DATA.height}`}
      role="img"
      aria-label={LABEL}
    >
      <defs dangerouslySetInnerHTML={{ __html: LAYERS.clips }} />
      <g dangerouslySetInnerHTML={{ __html: LAYERS.base }} />
      <g dangerouslySetInnerHTML={{ __html: LAYERS.board }} />
      <g dangerouslySetInnerHTML={{ __html: LAYERS.lit }} />
      <g data-pulses="" />
      <g dangerouslySetInnerHTML={{ __html: LAYERS.parts }} />
      <g dangerouslySetInnerHTML={{ __html: LAYERS.connector }} />
      {LAYERS.cartridges.map((svg, i) => (
        <g key={i} clipPath={`url(#bd-cart-${i})`}>
          <g
            data-cart={i}
            transform={i === 0 ? undefined : `translate(0 ${-DATA.raise})`}
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        </g>
      ))}
      <g dangerouslySetInnerHTML={{ __html: LAYERS.plates }} />
    </svg>
  );
});

const hitClass =
  'absolute z-10 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary';

/** The board figure in its anatomy card. `focus` highlights one part. */
export default function BoardFigure({ focus = null }: { focus?: BoardFocus }) {
  const root = useRef<HTMLElement>(null);
  const readout = useRef<HTMLSpanElement>(null);
  const live = useRef<HTMLSpanElement>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  // Shared with the handlers: what is seated, what is hovered, and hooks
  // into the loop.
  const control = useRef({
    seated: 0,
    picked: -Infinity,
    hover: null as BoardFocus,
    seat: (_i: number, _byReader: boolean) => {},
    refocus: () => {},
  });

  useEffect(() => {
    const figure = root.current;
    const svg = figure?.querySelector('svg');
    if (!figure || !svg) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    const state = control.current;

    /** Nodes inside the static markup, looked up again if replaced. */
    const find = () => ({
      carts: RUNTIMES.map((_, i) =>
        svg.querySelector<SVGGElement>(`[data-cart="${i}"]`)
      ),
      lanes: Array.from(svg.querySelectorAll<SVGPathElement>('[data-lane]')),
      leds: Array.from(svg.querySelectorAll<SVGCircleElement>('[data-led]')),
      pulses: svg.querySelector<SVGGElement>('[data-pulses]'),
    });
    let nodes = find();

    // Cartridge heights: 0 seated, 1 raised; each eases toward its target.
    const lift = RUNTIMES.map((_, i) => (i === state.seated ? 0 : 1));
    // Time since the current runtime was seated (pulses start once it is in).
    let since = 0;
    let clock = 0;
    let lastText = '';

    /** Light the lanes of the seated runtime and of both modules. */
    const lightLanes = (on: boolean) => {
      const runtime = RUNTIMES[state.seated];
      for (const lane of nodes.lanes) {
        const group = lane.dataset.group;
        const lit =
          on &&
          (group === runtime || group === 'rasengan' || group === 'server');
        lane.toggleAttribute('data-on', lit);
        const hovered = state.hover;
        lane.toggleAttribute(
          'data-focus-on',
          !!hovered && (group === hovered || (hovered === 'futon' && lit))
        );
      }
      nodes.leds.forEach((led, i) =>
        led.toggleAttribute('data-on', on && i === state.seated)
      );
    };

    /** Pulses: one circle per active lane and pulse, positioned per frame. */
    const pulseNodes: SVGCircleElement[] = [];
    const ensurePulses = (count: number) => {
      const group = nodes.pulses;
      if (!group) return;
      while (pulseNodes.length < count) {
        const c = document.createElementNS(
          'http://www.w3.org/2000/svg',
          'circle'
        );
        c.setAttribute('class', 'bd-pulse');
        c.setAttribute('r', '2.2');
        group.appendChild(c);
        pulseNodes.push(c);
      }
    };

    const draw = () => {
      if (!nodes.carts[0]?.isConnected) {
        nodes = find();
        pulseNodes.length = 0;
      }
      nodes.carts.forEach((cart, i) => {
        const dy = -DATA.raise * lift[i];
        if (cart)
          cart.setAttribute(
            'transform',
            dy ? `translate(0 ${dy.toFixed(2)})` : ''
          );
      });
      const seatedIn = lift[state.seated] < 0.02;
      lightLanes(seatedIn);

      // Pulses run once the cartridge is in: first along the runtime's
      // lanes (slot to Futon), then along both modules' lanes.
      const runtime = RUNTIMES[state.seated];
      const active =
        seatedIn && !still.matches
          ? LANES.filter(
              (l) =>
                l.group === runtime ||
                l.group === 'rasengan' ||
                l.group === 'server'
            )
          : [];
      ensurePulses(active.length * PULSES);
      let used = 0;
      for (const lane of active) {
        for (let p = 0; p < PULSES; p++) {
          const phase = (((since / PULSE_PERIOD + p / PULSES) % 1) + 1) % 1;
          const inbound = lane.group === runtime;
          // Runtime lanes use the first half of the cycle, module lanes the second.
          const local = inbound ? phase * 2 : phase * 2 - 1;
          const c = pulseNodes[used++];
          if (!c) continue;
          if (local < 0 || local > 1) {
            c.setAttribute('opacity', '0');
            continue;
          }
          // Runtime lanes are stored chip → slot, so pulses run them backwards.
          const d = (inbound ? 1 - local : local) * lane.path.total;
          const [x, y] = lane.path.at(d);
          c.setAttribute('cx', x.toFixed(1));
          c.setAttribute('cy', y.toFixed(1));
          c.setAttribute('data-group', lane.group);
          c.setAttribute(
            'opacity',
            Math.min(1, local * 8, (1 - local) * 8).toFixed(2)
          );
        }
      }
      for (let i = used; i < pulseNodes.length; i++)
        pulseNodes[i].setAttribute('opacity', '0');

      const text = seatedIn
        ? `${runtime} seated · Futon → Rasengan + Rasengan Server`
        : `swapping to ${runtime}`;
      if (text !== lastText && readout.current) {
        readout.current.textContent = text;
        lastText = text;
      }
    };

    let frame = 0;
    let last = 0;
    let visible = false;
    const tick = (now: number) => {
      const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
      last = now;
      clock += dt;
      since += dt;
      // Tour: swap to the next runtime unless the reader picked one lately.
      if (
        clock > TOUR_EVERY &&
        performance.now() - state.picked > KEEP_PICK_MS
      ) {
        state.seat((state.seated + 1) % RUNTIMES.length, false);
      }
      RUNTIMES.forEach((_, i) => {
        const target = i === state.seated ? 0 : 1;
        // The seated cartridge waits until the others have started rising.
        const rate = i === state.seated ? 0.16 : 0.12;
        lift[i] += (target - lift[i]) * (1 - Math.exp(-dt / rate));
        if (Math.abs(target - lift[i]) < 0.002) lift[i] = target;
      });
      draw();
      frame = visible && !still.matches ? requestAnimationFrame(tick) : 0;
    };
    const run = () => {
      if (!frame && visible && !still.matches) {
        last = 0;
        frame = requestAnimationFrame(tick);
      }
    };

    state.seat = (index, byReader) => {
      state.seated = index;
      clock = 0;
      since = 0;
      if (byReader) {
        state.picked = performance.now();
        if (live.current)
          live.current.textContent = `${RUNTIMES[index]} seated`;
      }
      buttons.current.forEach((b, i) =>
        b?.setAttribute('aria-pressed', String(i === index))
      );
      if (still.matches) {
        RUNTIMES.forEach((_, i) => (lift[i] = i === index ? 0 : 1));
        draw();
      }
      run();
    };
    state.refocus = () => {
      figure.toggleAttribute('data-focus', !!state.hover);
      lightLanes(lift[state.seated] < 0.02);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        visible =
          entries[entries.length - 1].isIntersecting && !document.hidden;
        if (visible) run();
      },
      { rootMargin: '120px 0px' }
    );
    observer.observe(figure);
    const onVisibility = () => {
      if (!document.hidden) {
        const box = figure.getBoundingClientRect();
        visible = box.bottom > -120 && box.top < window.innerHeight + 120;
        run();
      } else visible = false;
    };
    document.addEventListener('visibilitychange', onVisibility);
    draw();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // The section's runtime cards pass their hover down as `focus`.
  useEffect(() => {
    control.current.hover = focus;
    control.current.refocus();
  }, [focus]);

  const hover = (key: BoardFocus) => ({
    onMouseEnter: () => {
      control.current.hover = key;
      control.current.refocus();
    },
    onMouseLeave: () => {
      control.current.hover = focus;
      control.current.refocus();
    },
    onFocus: () => {
      control.current.hover = key;
      control.current.refocus();
    },
    onBlur: () => {
      control.current.hover = focus;
      control.current.refocus();
    },
  });

  return (
    <figure
      ref={root}
      className="pt iso bd relative m-0 rounded-2xl border border-border bg-[var(--anatomy-card)] p-3 shadow-sm sm:p-4"
    >
      <figcaption className="sr-only">{LABEL}</figcaption>
      <div className="flex items-baseline justify-between gap-4 px-1 font-mono text-[11px] text-[var(--anatomy-muted)]">
        <span>Fig 2</span>
        <span className="text-[var(--anatomy-strong)]">
          One core, any runtime
        </span>
      </div>

      <div className="relative my-1">
        <Art />
        <Link
          to="/docs/futon/getting-started/introduction"
          aria-label="Futon documentation"
          style={boxStyle(DATA.hits.futon)}
          className={hitClass}
          {...hover('futon')}
        />
        <Link
          to="/docs/getting-started/introduction"
          aria-label="Rasengan documentation"
          style={boxStyle(DATA.hits.rasengan)}
          className={hitClass}
          {...hover('rasengan')}
        />
        <Link
          to="/docs/server/getting-started/introduction"
          aria-label="Rasengan Server documentation"
          style={boxStyle(DATA.hits.server)}
          className={hitClass}
          {...hover('server')}
        />
        <div role="group" aria-label="Runtime cartridges">
          {RUNTIMES.map((name, i) => (
            <button
              key={name}
              ref={(el) => {
                buttons.current[i] = el;
              }}
              type="button"
              aria-pressed={i === 0}
              aria-label={`Seat the ${name} cartridge`}
              style={boxStyle(DATA.hits.carts[i])}
              className={`${hitClass} cursor-pointer`}
              onClick={() => control.current.seat(i, true)}
              {...hover(name)}
            />
          ))}
        </div>
      </div>

      <div className="flex items-baseline justify-between gap-4 px-1 font-mono text-[11px] text-[var(--anatomy-muted)]">
        <span className="hidden shrink-0 sm:inline">
          Click a cartridge to swap the runtime
        </span>
        <span
          ref={readout}
          className="ml-auto min-w-0 truncate text-right text-[var(--anatomy-strong)]"
          aria-hidden="true"
        >
          {`${RUNTIMES[0]} seated · Futon → Rasengan + Rasengan Server`}
        </span>
      </div>
      <span ref={live} className="sr-only" aria-live="polite" />
    </figure>
  );
}
