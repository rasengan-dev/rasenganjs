// `useId()` gives another id on the server than in the browser, because the
// browser hydrates `#root` alone. Every orb has the same fill: one id for all.
const FILL = 'orb-fill';

const arcs = [
  { rx: 44, ry: 16, turn: 0 },
  { rx: 44, ry: 16, turn: 60 },
  { rx: 44, ry: 16, turn: 120 },
  { rx: 30, ry: 11, turn: 30 },
  { rx: 30, ry: 11, turn: 90 },
  { rx: 30, ry: 11, turn: 150 },
];

/** The sphere: it turns slowly at rest, and fast while something loads. */
export function Orb({ size, busy = false }: { size: number; busy?: boolean }) {
  const swirl = arcs.map(({ rx, ry, turn }) => (
    <ellipse
      key={`${rx}-${turn}`}
      cx="50"
      cy="50"
      rx={rx}
      ry={ry}
      transform={`rotate(${turn} 50 50)`}
      pathLength={100}
    />
  ));

  return (
    <svg
      className="orb"
      data-busy={busy}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={FILL} cx="42%" cy="36%">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.28" stopColor="#a9d8ff" />
          <stop offset="0.7" stopColor="#2f86ee" />
          <stop offset="1" stopColor="#0f4ea8" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="48" fill={`url(#${FILL})`} />
      <g className="orb-calm">{swirl}</g>
      <g className="orb-fast">{swirl}</g>
    </svg>
  );
}
