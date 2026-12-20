// Build script for the landing hero figure: "the pneumatic station".
//
// A single-tube pneumatic post on a bench explains the Rasengan stack as one
// physical machine:
//
// - the Rasengan station (left) is the browser: a console with a CRT that
//   shows the page once the response capsule comes back;
// - Futon (centre) is a rotary diverter drum: the capsule drops in through
//   its top inlet and the inner chute turns to one of three outlets, one per
//   runtime (node, bun, workerd). Clicking it switches the runtime;
// - the Rasengan Server station (right) is a cabinet of controller bins that
//   receives the capsule and sends it back up the same tube;
// - the WebSocket is a belt loop along the front of the bench: once the
//   upgrade capsule has made its round trip, a clutch at Futon engages the
//   belt and messages ride it in both directions for as long as it is open.
//
// This script runs in Node (`node figures/pneumatic/build.mjs`). It uses the
// vendored anatomy kit to precompute every static SVG path once, and writes:
//
// - `src/components/home/pneumatic/art.generated.ts`: the static layers as
//   SVG strings plus the small amount of data the live component needs
//   (projection, capsule routes in screen space, belt loop, dial geometry);
// - `figures/pneumatic/preview.html` (and `preview-light.html` with
//   `--light`): a standalone page of the resting figure, for quick checks.
//
// Nothing in here ships to the browser except the generated strings.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as k from "../kit/iso-kit.mjs";
import * as G from "../kit/lathe.mjs";
import { tubePieces, tubeSvg } from "../kit/tube.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..", "..");
const LIGHT = process.argv.includes("--light");

// ── View ──────────────────────────────────────────────────────────────

/** ViewBox of the figure, sized for the hero's right column. */
const WIDTH = 600;
const HEIGHT = 350;
/** Camera azimuth: turned past 45° so the long front of the bench reads. */
const AZIMUTH = 58;

// ── World layout (units are about 1 px of the real thing, z up) ──────

/** The bench everything stands on. */
const BENCH = { x: -172, y: -62, w: 344, d: 140, r: 9 };
const BENCH_H = 12;
const FOOT_H = 6;

/** Rasengan station: the browser console. Front face at y = RS.y + RS.d. */
const RS = { x: -152, y: -36, w: 68, d: 60, r: 4 };
const RS_TOP = 60;
/** Futon drum centre and radii. */
const FT = [0, -6];
const FT_R = 24;
const FT_Z0 = 20;
const FT_TOP = 54;
/** Rasengan Server station: the controller cabinet. */
const SV = { x: 86, y: -40, w: 72, d: 64, r: 4 };
const SV_TOP = 62;

/** Pipe radii: the send tube and the three runtime lanes. */
const TUBE_R = 4.2;
const LANE_R = 3.4;
/** Height of the send tube's horizontal run and of the lanes' runs. */
const SEND_Z = 94;
const LANE_Z = [80, 80, 80];
/** Outlet angles on the drum, from +x toward +y (one per runtime). */
const RUNTIMES = ["node", "bun", "workerd"];
const OUTLET_DEG = [-16, 24, 64];
/** Outlets stand on the cap at this radius from the drum axis. */
const OUTLET_RAD = 18;

/** WebSocket belt: two pulleys on the front of the bench. */
const PULLEY = { y: 52, r: 10, z0: 6, z1: 14, xs: [-150, 156] };
const BELT_R = 1.5;
const BELT_Z = 10;

const P = k.fitProjection(
  [
    ...k.boxCorners(BENCH, -BENCH_H - FOOT_H, 0),
    [-120, -6, SEND_Z + TUBE_R + 2],
    [SV.x + SV.w, SV.y, SV_TOP + 4],
    [SV.x, SV.y, LANE_Z[0] + 6],
  ],
  WIDTH,
  HEIGHT,
  { pad: 14, azimuth: AZIMUTH },
);
const V = G.viewOf(P);
const at = (point) => k.iso(point, P);
const depth = (point) => G.dot3(point, V);
const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);
const D = (points, style) => k.dotsSvg(points, style);
const up = [0, 0, 1];
const byDepth = (points) => [...points].sort((a, b) => k.depthOf([a[0], a[1], 0], P) - k.depthOf([b[0], b[1], 0], P));

/** Counts solids as they are drawn, for the parts budget (40-150). */
let SOLIDS = 0;
const counted = (svg) => {
  SOLIDS += (svg.match(/class="iso-solid/g) || []).length;
  return svg;
};

/** A vertical turned part: profile `[s, r]` along +z from (x, y, z). */
const turned = (x, y, z, profile, options) => G.solidOf(profile, G.frameOf([x, y, z], up, [1, 0, 0], [0, 1, 0]), P, options);

// ── Bench ─────────────────────────────────────────────────────────────

function bench() {
  const out = [`<path class="iso-halo" d="${k.haloOf(BENCH, -BENCH_H - FOOT_H, BENCH_H, P)}"/>`];
  for (const [x, y] of byDepth(k.corners(BENCH, 20))) {
    out.push(S(k.cylinder(x, y, 7.4, -BENCH_H - FOOT_H, 1.8, P, 28), { tone: "lo" }));
    out.push(S(k.cylinder(x, y, 5.6, -BENCH_H - FOOT_H + 1.8, FOOT_H - 1.8, P, 28), { tone: "mid" }));
  }
  out.push(S(k.slabOf(BENCH, -BENCH_H, BENCH_H, P, 8, 1.6), { tone: "mid", inner: L(k.sideSeam(BENCH, -BENCH_H + 4, P, 8), { tone: "faint" }) }));
  out.push(L(k.planOutline(k.insetPlan(BENCH, 5), 0, P), { tone: "lo" }));
  const screws = k.corners(BENCH, 10);
  out.push(L(screws.map(([x, y]) => k.ring(x, y, 2.2, 0, P, 16)).join(""), { tone: "lo" }));
  out.push(D(screws.map(([x, y]) => at([x, y, 0])), { size: 0.5 }));

  // Label plate at the back left: three rule lines that stand for print.
  const plate = { x: -162, y: -56, w: 30, d: 14, r: 1.5 };
  out.push(S(k.slabOf(plate, 0, 0.8, P, 4), { tone: "lo" }));
  out.push(L(k.planOutline(k.insetPlan(plate, 1.6), 0.8, P, 4), { tone: "faint" }));
  [[4, 22], [4, 17], [4, 12]].forEach(([x0, len], index) => {
    out.push(L(k.lineOnTop([plate.x + x0, plate.y + 4 + index * 3], [plate.x + x0 + len, plate.y + 4 + index * 3], 0.8, P), { tone: "lo", free: true }));
  });
  return counted(out.join(""));
}

// ── Rasengan station (the browser) ───────────────────────────────────

const RS_FRONT = RS.y + RS.d;
/** CRT window on the front face, in world x and z. */
const CRT = { x0: RS.x + 9, x1: RS.x + RS.w - 9, z0: 20, z1: 52 };
const RS_PORT = [RS.x + RS.w / 2 + 4, FT[1]];

function rasenganStation() {
  const out = [`<path class="iso-halo" d="${k.haloOf(RS, 0, 4, P)}"/>`];
  const plinth = k.insetPlan(RS, -2);
  out.push(S(k.slabOf(plinth, 0, 4, P, 6, 0.6), { tone: "mid" }));
  out.push(S(k.slabOf(RS, 4, RS_TOP - 4 - 3, P, 6, 0), {
    tone: "hi",
    crease: "lo",
    inner: L(k.sideSeam(RS, 14, P, 6), { tone: "faint" }),
  }));
  const lid = k.insetPlan(RS, 1);
  out.push(S(k.slabOf(lid, RS_TOP - 3, 3, P, 6, 0.8), { tone: "hi", crease: "lo" }));
  out.push(L(k.planOutline(k.insetPlan(RS, 5), RS_TOP, P, 4), { tone: "faint" }));
  out.push(D(k.corners(RS, 4.5).map(([x, y]) => at([x, y, RS_TOP])), { size: 0.45 }));

  // Vent slots on the +x side face, closed outlines.
  const side = RS.x + RS.w;
  const vents = [];
  for (let i = 0; i < 5; i++) {
    const y0 = RS.y + 14 + i * 7;
    vents.push(k.pathOf([[side, y0, 30], [side, y0 + 3.2, 30], [side, y0 + 3.2, 46], [side, y0, 46]].map(at), true));
  }
  out.push(L(vents.join(""), { tone: "lo" }));

  // Keys under the screen: a row of small square caps on a ledge.
  const ledge = { x: CRT.x0 - 2, y: RS_FRONT, w: CRT.x1 - CRT.x0 + 4, d: 5, r: 1 };
  out.push(S(k.slabOf(ledge, 9, 3, P, 3, 0.4), { tone: "mid" }));
  for (let i = 0; i < 7; i++) {
    const cap = { x: ledge.x + 3 + i * 7, y: ledge.y + 1, w: 4.6, d: 3, r: 0.6 };
    out.push(S(k.slabOf(cap, 12, 1.4, P, 2), { tone: "hi", crease: "lo" }));
  }
  // Power lamp beside the keys.
  out.push(L(k.sideRing([ledge.x + ledge.w - 3, RS_FRONT + 0.05, 16], 1.2, "y", P), { tone: "mid" }));

  // Top terminal: flange, collar and the bell mouth the send tube leaves from.
  const [px, py] = RS_PORT;
  out.push(S(turned(px, py, RS_TOP, [[0, 10], [1.6, 10], [1.6, 7.2], [7, 7.2], [7, 6.2]]), { tone: "mid" }));
  out.push(D(G.dotsOf(G.frameOf([px, py, RS_TOP], up, [1, 0, 0], [0, 1, 0]), 1.6, 8.6, 8, P, { all: true }), { size: 0.45 }));
  // Receiver cup in front of the terminal, where the capsule lands.
  out.push(S(turned(RS.x + 16, RS.y + 16, RS_TOP, [[0, 6], [3.4, 6], [3.4, 5]]), { tone: "mid" }));
  out.push(L(G.circleOf(G.frameOf([RS.x + 16, RS.y + 16, RS_TOP], up, [1, 0, 0], [0, 1, 0]), 3.4, 4.2, P), { tone: "lo" }));
  return counted(out.join(""));
}

/** The CRT window, in the plane of the front face: local x = world x, local y = -z. */
function crt() {
  const m = k.sideMatrix([0, RS_FRONT + 0.05], 0, P, "left");
  const w = CRT.x1 - CRT.x0;
  const h = CRT.z1 - CRT.z0;
  const box = `M${CRT.x0 + 2} ${-CRT.z1}h${w - 4}q2 0 2 2v${h - 4}q0 2 -2 2h${-(w - 4)}q-2 0 -2 -2v${-(h - 4)}q0 -2 2 -2z`;
  // Page skeleton the browser renders: a nav bar, a hero title, two text
  // lines and a button. Each line is its own path so the live code can
  // reveal them one by one when the response lands.
  const x0 = CRT.x0 + 5;
  const lines = [
    { d: `M${x0} ${-CRT.z1 + 5}h${w - 10}`, tone: "faint" },
    { d: `M${x0} ${-CRT.z1 + 11}h${w * 0.55}`, tone: "accent" },
    { d: `M${x0} ${-CRT.z1 + 15.5}h${w * 0.4}`, tone: "accent" },
    { d: `M${x0} ${-CRT.z1 + 21}h${w - 14}`, tone: "dim" },
    { d: `M${x0} ${-CRT.z1 + 24.5}h${w - 22}`, tone: "dim" },
  ];
  const button = `M${x0} ${-CRT.z0 - 6.5}h9`;
  return `<g class="pt-crt" transform="${m}">
    <path class="pt-crt-glass" d="${box}"/>
    <g class="pt-crt-page" data-crt>${lines.map((line, index) => `<path class="pt-crt-line" data-tone="${line.tone}" data-line="${index}" d="${line.d}"/>`).join("")}<path class="pt-crt-line pt-crt-button" data-tone="accent" data-line="${lines.length}" d="${button}"/></g>
    <path class="pt-crt-scan" d="${box}"/>
    <path class="iso-line" data-tone="mid" d="${box}"/>
  </g>`;
}

// ── Futon (the rotary diverter) ──────────────────────────────────────

const FT_FRAME = G.frameOf([FT[0], FT[1], 0], up, [1, 0, 0], [0, 1, 0]);
/**
 * Outlets stand on the cap, one per runtime, on a circle round the inlet.
 * Each has a lamp on the drum wall below it, lit while it is selected.
 */
const OUTLETS = OUTLET_DEG.map((deg) => {
  const a = (deg * Math.PI) / 180;
  const dir = [Math.cos(a), Math.sin(a), 0];
  const base = [FT[0] + dir[0] * OUTLET_RAD, FT[1] + dir[1] * OUTLET_RAD, FT_TOP];
  const lamp = [FT[0] + dir[0] * FT_R, FT[1] + dir[1] * FT_R, 43];
  return { deg, dir, base, lamp };
});

function futonPlinth() {
  const out = [];
  const plinth = { x: FT[0] - 34, y: FT[1] - 34, w: 68, d: 68, r: 7 };
  out.push(`<path class="iso-halo" d="${k.haloOf(plinth, 0, 6, P)}"/>`);
  out.push(S(k.slabOf(plinth, 0, 6, P, 8, 1), { tone: "mid" }));
  out.push(L(k.planOutline(k.insetPlan(plinth, 4), 6, P, 6), { tone: "faint" }));
  const bolts = k.corners(plinth, 7);
  out.push(L(bolts.map(([x, y]) => k.ring(x, y, 2, 6, P, 14)).join(""), { tone: "lo" }));
  out.push(D(bolts.map(([x, y]) => at([x, y, 6])), { size: 0.45 }));
  return counted(out.join(""));
}

function futonDrum() {
  const out = [];
  // Pedestal, foot flange, drum body with a teal band, cap and dial.
  out.push(S(G.solidOf([[6, 30], [8, 30], [8, 17], [14, 17], [14, 26], [FT_Z0, 26]], FT_FRAME, P), { tone: "mid" }));
  out.push(D(G.dotsOf(FT_FRAME, 8, 27.6, 12, P, { fade: [0.04, 0.42] }), { size: 0.45 }));
  // Body in three pieces (lower, teal band, upper) drawn bottom to top, so
  // each piece's fill covers the top face of the one below it.
  out.push(S(G.solidOf([[FT_Z0, FT_R], [31, FT_R]], FT_FRAME, P), {
    tone: "hi",
    crease: "lo",
    inner: L(G.arcOf(FT_FRAME, 25, FT_R, P), { tone: "faint" }),
  }));
  // The coloured band is the one place Futon's teal shows on the machine.
  out.push(`<g class="pt-tint" data-layer="futon">${S(G.solidOf([[31, FT_R + 0.6], [35, FT_R + 0.6]], FT_FRAME, P), { tone: "mid" })}</g>`);
  out.push(S(G.solidOf([[35, FT_R], [FT_TOP - 4, FT_R]], FT_FRAME, P), {
    tone: "hi",
    crease: "lo",
    inner: L(G.arcOf(FT_FRAME, FT_TOP - 8, FT_R, P), { tone: "faint" }),
  }));
  out.push(S(G.solidOf([[FT_TOP - 4, FT_R + 1.4], [FT_TOP, FT_R + 1.4]], FT_FRAME, P), { tone: "hi", crease: "lo" }));
  // Knurl on the cap band, fading toward the turn and ending on its seams.
  out.push(k.fadedSvg(G.ribsOf(FT_FRAME, FT_TOP - 4, FT_TOP, FT_R + 1.4, 96, P, { fade: [0.1, 0.55], seams: true }), { tone: "lo" }));
  // Dial on the cap: ticks round the rim and a major tick per outlet.
  const ticks = k.radialTicks(FT[0], FT[1], FT_R - 1.4, 60, 5, FT_TOP, [1.2, 2.4], P);
  out.push(L(ticks.minor, { tone: "lo" }), L(ticks.major, { tone: "mid" }));
  // Root ring the ticks hang from, and an inner ring.
  out.push(L(k.ring(FT[0], FT[1], FT_R - 1.4, FT_TOP, P, 96), { tone: "lo" }));
  out.push(L(k.ring(FT[0], FT[1], FT_R - 5, FT_TOP, P, 64), { tone: "faint" }));
  // Inlet collar at the centre, where the send tube drops in.
  out.push(S(turned(FT[0], FT[1], FT_TOP, [[0, 8.4], [2, 8.4], [2, 6.4], [6, 6.4]]), { tone: "mid" }));
  return counted(out.join(""));
}

function futonOutlets() {
  // Outlet collars on the cap and the runtime lamps on the wall, far to near.
  const out = [];
  const order = [...OUTLETS.keys()].sort((a, b) => depth(OUTLETS[a].base) - depth(OUTLETS[b].base));
  for (const index of order) {
    const { base, lamp, dir } = OUTLETS[index];
    out.push(S(turned(base[0], base[1], FT_TOP, [[0, 5.8], [1.6, 5.8], [1.6, 4.6], [6, 4.6]]), { tone: "mid" }));
    out.push(`<g class="pt-lamp" data-runtime="${RUNTIMES[index]}" data-lamp="${index}">${S(G.solidOf([[0, 3], [1.4, 3], [2.2, 1.9, 1], [2.7, 0, 1]], G.frameAlong(lamp, dir), P), { tone: "hi" })}</g>`);
  }
  return counted(out.join(""));
}

// ── Rasengan Server station (the controllers) ────────────────────────

const SV_FRONT = SV.y + SV.d;

function serverStation() {
  const out = [`<path class="iso-halo" d="${k.haloOf(SV, 0, 4, P)}"/>`];
  out.push(S(k.slabOf(k.insetPlan(SV, -2), 0, 4, P, 6, 0.6), { tone: "mid" }));
  out.push(S(k.slabOf(SV, 4, SV_TOP - 7, P, 6, 0), { tone: "hi", crease: "lo", inner: L(k.sideSeam(SV, 14, P, 6), { tone: "faint" }) }));
  out.push(S(k.slabOf(k.insetPlan(SV, 1), SV_TOP - 3, 3, P, 6, 0.8), { tone: "hi", crease: "lo" }));
  out.push(L(k.planOutline(k.insetPlan(SV, 5), SV_TOP, P, 4), { tone: "faint" }));
  out.push(D(k.corners(SV, 4.5).map(([x, y]) => at([x, y, SV_TOP])), { size: 0.45 }));
  return counted(out.join(""));
}

/** Controller bins on the front face: 3 columns x 2 rows, each with a lamp. */
const BINS = [];
for (let row = 0; row < 2; row++) {
  for (let col = 0; col < 3; col++) {
    BINS.push({ x0: SV.x + 8 + col * 20, x1: SV.x + 8 + col * 20 + 16, z0: 34 - row * 18, z1: 34 - row * 18 + 13 });
  }
}

function serverBins() {
  const m = k.sideMatrix([0, SV_FRONT + 0.05], 0, P, "left");
  const out = [`<g transform="${m}">`];
  BINS.forEach(({ x0, x1, z0, z1 }, index) => {
    const w = x1 - x0;
    const h = z1 - z0;
    out.push(`<path class="pt-bin" d="M${x0} ${-z1}h${w}v${h}h${-w}z"/>`);
    // Back wall and floor of the recess, seen through the opening.
    out.push(`<path class="pt-bin-floor" d="M${x0} ${-z0}h${w}l-1.6 -1.6h${-(w - 3.2)}z"/>`);
    out.push(`<path class="pt-bin-wall" d="M${x0} ${-z1}v${h}l1.6 -1.6v${-(h - 3.2)}z"/>`);
    out.push(`<path class="iso-line" data-tone="mid" d="M${x0} ${-z1}h${w}v${h}h${-w}z"/>`);
    // Card holder strip and its lamp, lit while that controller works.
    out.push(`<path class="iso-line" data-tone="lo" data-free="" d="M${x0 + 2} ${-z0 + 2.4}h${w - 7}"/>`);
    out.push(`<circle class="pt-bin-lamp" data-bin="${index}" cx="${x1 - 2.6}" cy="${-z0 + 2.4}" r="1.5"/>`);
  });
  out.push(`</g>`);
  return out.join("");
}

/** DI gear train on the +x side face: three meshing gears on stub axles. */
function serverGears() {
  const out = [];
  const face = SV.x + SV.w;
  const gears = [
    { y: SV.y + 17, z: 38, r: 9.5 },
    { y: SV.y + 33.2, z: 29.5, r: 7 },
    { y: SV.y + 47, z: 41, r: 6.4 },
  ];
  // A backing plate the axles stand on.
  const plate = G.frameOf([face, SV.y + 32, 34], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  out.push(S(G.prismOf(plate, [[-24, -16], [24, -16], [24, 16], [-24, 16]], 0, 1, P), { tone: "mid" }));
  for (const g of gears) {
    const F = G.frameOf([face, g.y, g.z], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
    // Gear: a disc whose rim carries the teeth as a knurl, then a boss.
    out.push(S(G.disc(1, 3.4, g.r, F, P), {
      tone: "mid",
      inner: k.fadedSvg(G.ribsOf(F, 1, 3.4, g.r, Math.round(g.r * 3.2), P, { fade: [0.05, 0.4] }), { tone: "lo" }),
    }));
    out.push(L(G.circleOf(F, 3.4, g.r - 1.8, P), { tone: "faint" }));
    out.push(S(G.disc(3.4, 5, 2.2, F, P), { tone: "hi" }));
  }
  return counted(out.join(""));
}

// ── Tubes ─────────────────────────────────────────────────────────────

/** Send tube: Rasengan top terminal → up → across → down into Futon. */
const SEND = G.fillet(
  [
    [RS_PORT[0], RS_PORT[1], RS_TOP + 7],
    [RS_PORT[0], RS_PORT[1], SEND_Z],
    [FT[0], FT[1], SEND_Z],
    [FT[0], FT[1], FT_TOP + 6],
  ],
  TUBE_R * 3,
  9,
  { P, tube: TUBE_R },
);

/** Manifold on the server top where the three lanes land, one port each. */
const LANE_Y = OUTLETS.map(({ base }) => base[1]);
const MANIFOLD = { x: SV.x + 18, y: Math.min(...LANE_Y) - 8, w: 18, d: Math.max(...LANE_Y) - Math.min(...LANE_Y) + 16, r: 2.5 };
const MANIFOLD_TOP = SV_TOP + 6;
const PORT_X = MANIFOLD.x + MANIFOLD.w / 2;

/** Lane k: outlet k → straight up → across to the server → down into the manifold. */
const LANES = OUTLETS.map(({ base }, index) =>
  G.fillet(
    [
      [base[0], base[1], FT_TOP + 6],
      [base[0], base[1], LANE_Z[index]],
      [PORT_X, base[1], LANE_Z[index]],
      [PORT_X, base[1], MANIFOLD_TOP + 6],
    ],
    LANE_R * 3,
    9,
    { P, tube: LANE_R },
  ),
);

/** Manifold block and its port collars (drawn before the tubes). */
function serverPorts() {
  const out = [];
  out.push(S(k.slabOf(MANIFOLD, SV_TOP, MANIFOLD_TOP - SV_TOP, P, 3, 0.6), { tone: "mid" }));
  out.push(D([at([MANIFOLD.x + 3, MANIFOLD.y + 3, MANIFOLD_TOP]), at([MANIFOLD.x + MANIFOLD.w - 3, MANIFOLD.y + MANIFOLD.d - 3, MANIFOLD_TOP])], { size: 0.45 }));
  for (const y of [...LANE_Y].sort((a, b) => a - b)) {
    out.push(S(turned(PORT_X, y, MANIFOLD_TOP, [[0, 6], [1.4, 6], [1.4, 4.6], [6, 4.6]]), { tone: "mid" }));
  }
  return counted(out.join(""));
}

/**
 * Tube layer, one group per route (send, lane 0..2) so the live capsule can
 * be slotted right after the route it is travelling in. Inside a route the
 * chunks and clamp bands are sorted far to near; the routes themselves are
 * ordered by the depth of their middle.
 */
function tubeGroups() {
  const groups = [];
  const route = (points, name, radius, bandsAt) => {
    const items = [];
    for (const piece of tubePieces(points, radius, P, { maxLength: 16 })) {
      items.push({ key: depth(piece.mid), svg: tubeSvg(piece, { tone: "mid" }) });
    }
    const length = G.pathLength(points);
    for (const share of bandsAt) {
      const at = length * share;
      const F = G.frameAlong(G.pointAlong(points, at), G.tangentAlong(points, at));
      items.push({ key: depth(F.o) + 0.4, svg: S(G.disc(-1.1, 1.1, radius + 0.9, F, P), { tone: "mid" }) });
    }
    const svg = items.sort((a, b) => a.key - b.key).map((item) => item.svg).join("");
    groups.push({ name, key: depth(G.pointAlong(points, length / 2)), svg: counted(`<g class="pt-glass" data-route="${name}">${svg}</g>`) });
  };
  route(SEND, "send", TUBE_R, [0.2, 0.6]);
  LANES.forEach((lane, index) => route(lane, `lane-${index}`, LANE_R, [0.5]));
  return groups.sort((a, b) => a.key - b.key);
}

// ── WebSocket belt ───────────────────────────────────────────────────

const [PL, PR] = PULLEY.xs;
const BELT_RR = PULLEY.r + BELT_R * 0.4;
/** Closed belt loop: back strand runs left to right, front strand right to left. */
const BELT = (() => {
  const right = G.arcPoints(G.frameOf([PR, PULLEY.y, BELT_Z], up, [1, 0, 0], [0, 1, 0]), 0, BELT_RR, -Math.PI / 2, Math.PI / 2, 18);
  const left = G.arcPoints(G.frameOf([PL, PULLEY.y, BELT_Z], up, [1, 0, 0], [0, 1, 0]), 0, BELT_RR, Math.PI / 2, (3 * Math.PI) / 2, 18);
  // The back strand closes the loop (left pulley back to right pulley
  // back). Give it explicit points, so it is cut into short chunks that each
  // sort at their own depth: as one long chunk it sorted by its middle and
  // was painted over the left pulley.
  const from = left[left.length - 1];
  const to = right[0];
  const back = Array.from({ length: 29 }, (_, i) => G.lerp3(from, to, (i + 1) / 30));
  return [...right, ...left, ...back];
})();

/** The clutch block at Futon that presses the belt when a socket opens. */
const CLUTCH = { x: FT[0] - 9, y: PULLEY.y - BELT_RR - 7.4, w: 18, d: 4, r: 1.2 };

function beltLayer() {
  const items = [];
  // Pulley posts and pulleys.
  for (const x of PULLEY.xs) {
    const base = { x: x - 9, y: PULLEY.y - 9, w: 18, d: 18, r: 3 };
    items.push({ key: depth([x, PULLEY.y, 0]) - 20, svg: S(k.slabOf(base, 0, 2, P, 4, 0.5), { tone: "mid" }) + D(k.corners(base, 3).map(([px, py]) => at([px, py, 2])), { size: 0.4 }) });
    items.push({
      key: depth([x, PULLEY.y, BELT_Z]),
      svg: S(turned(x, PULLEY.y, 2, [[0, 3], [PULLEY.z0 - 2 + 0.6, 3], [PULLEY.z0 - 2 + 0.6, PULLEY.r + 1.6], [PULLEY.z0 - 2 + 1.6, PULLEY.r + 1.6], [PULLEY.z0 - 2 + 1.6, PULLEY.r], [PULLEY.z1 - 2 - 1, PULLEY.r], [PULLEY.z1 - 2 - 1, PULLEY.r + 1.6], [PULLEY.z1 - 2, PULLEY.r + 1.6]]), { tone: "mid", crease: "lo" }) +
        // Hub and rim rings the turning spokes run between.
        L(k.ring(x, PULLEY.y, 2.6, PULLEY.z1, P, 24) + k.ring(x, PULLEY.y, PULLEY.r - 0.6, PULLEY.z1, P, 48), { tone: "faint" }) +
        `<g data-pulley="${x < 0 ? "left" : "right"}">${L(spokes(x), { tone: "lo" })}</g>` +
        S(turned(x, PULLEY.y, PULLEY.z1, [[0, 2.2], [1.6, 2.2], [2.2, 1.2, 1], [2.4, 0, 1]]), { tone: "hi" }),
    });
  }
  // Clutch: a guide block on the bench with a pad that slides toward the belt.
  const guide = { x: CLUTCH.x - 3, y: CLUTCH.y - 3.2, w: CLUTCH.w + 6, d: 3, r: 0.8 };
  items.push({ key: depth([0, guide.y, 0]), svg: S(k.slabOf(guide, 0, 11, P, 3, 0.4), { tone: "mid" }) + D([at([guide.x + 2, guide.y + 1.5, 11]), at([guide.x + guide.w - 2, guide.y + 1.5, 11])], { size: 0.4 }) });
  for (const piece of tubePieces(BELT, BELT_R, P, { closed: true, maxLength: 14 })) {
    items.push({ key: depth(piece.mid), svg: `<g class="pt-belt">${tubeSvg(piece, { tone: "mid" })}</g>` });
  }
  return counted(items.sort((a, b) => a.key - b.key).map((item) => item.svg).join(""));
}

/** Short spokes on a pulley top that make its turning visible. */
function spokes(x) {
  return G.spokesOf(G.frameOf([x, PULLEY.y, 2], up, [1, 0, 0], [0, 1, 0]), PULLEY.z1 - 2, 2.6, PULLEY.r - 0.6, 6, P);
}

function clutchPad() {
  return counted(S(k.slabOf(CLUTCH, 2, 8, P, 3, 0.4), { tone: "hi", crease: "lo" }) + L(k.lineOnTop([CLUTCH.x + 2, CLUTCH.y + CLUTCH.d - 1.4], [CLUTCH.x + CLUTCH.w - 2, CLUTCH.y + CLUTCH.d - 1.4], 10, P), { tone: "faint" }));
}

// ── Nameplates ───────────────────────────────────────────────────────

/**
 * Nameplates: a row of small engraved plates along the front edge of the
 * bench, one under each element of the chain, so the reader can name every part at a glance. Each
 * is a real part (a foot bar and an upright plate) and its
 * text is engraved in the plane of the plate's front face, with a dot in the
 * element's layer colour.
 *
 * `x` and `y` place the plate's front-left corner on the floor, `z` its
 * foot, `lines` its text (first line is the name, an optional second line a
 * smaller caption).
 */
const PLATES = [
  { name: "rasengan", x: -132, y: 76, z: 0, w: 50, lines: ["RASENGAN", "the page"] },
  { name: "websocket", x: -76, y: 76, z: 0, w: 52, lines: ["WEBSOCKET", "stays open"] },
  { name: "futon", x: -18, y: 76, z: 0, w: 60, lines: ["FUTON", "node · bun · workerd"] },
  { name: "server", x: 86, y: 76, z: 0, w: 76, lines: ["RASENGAN SERVER", "controllers"] },
];

/** Plate height and text sizes, in world units. */
const PLATE_H = 14;
const NAME_SIZE = 6.2;
const NOTE_SIZE = 4.2;

function nameplate({ name, x, y, z, w, lines }) {
  const out = [];
  const foot = { x: x - 1, y: y - 3, w: w + 2, d: 4, r: 0.8 };
  out.push(S(k.slabOf(foot, z, 1.4, P, 3, 0.4), { tone: "mid" }));
  const plate = { x, y: y - 1.6, w, d: 1.6, r: 0.4 };
  out.push(S(k.slabOf(plate, z + 1.4, PLATE_H, P, 2, 0.3), { tone: "hi", crease: "lo" }));
  // Engraving in the plane of the front face: local x = world x, local y = -z.
  const m = k.sideMatrix([0, y + 0.05], 0, P, "left");
  const top = z + 1.4 + PLATE_H;
  const dot = `<circle class="pt-plate-dot" data-layer="${name}" cx="${x + 4.4}" cy="${-(top - 4.6)}" r="1.9"/>`;
  const title = `<text class="pt-plate-name" x="${x + 8.4}" y="${-(top - 6.8)}" font-size="${NAME_SIZE}">${lines[0]}</text>`;
  const note = lines[1] ? `<text class="pt-plate-note" x="${x + 3}" y="${-(top - 12)}" font-size="${NOTE_SIZE}">${lines[1]}</text>` : "";
  out.push(`<g transform="${m}">${dot}${title}${note}</g>`);
  return counted(out.join(""));
}

const platesOf = (names) => PLATES.filter((plate) => names.includes(plate.name)).map(nameplate).join("");

// ── Assemble ──────────────────────────────────────────────────────────

const LAYERS = {
  bench: bench(),
  back: [serverStation(), serverGears(), futonPlinth(), futonDrum(), futonOutlets(), rasenganStation()].join(""),
  faces: crt() + serverBins(),
  ports: serverPorts(),
  tubes: tubeGroups().map(({ svg }) => svg).join(""),
  clutch: clutchPad(),
  belt: beltLayer(),
  front: platesOf(["rasengan", "websocket", "futon", "server"]),
};

/** Capsule routes in screen space, sampled every unit of 3D length. */
const sampled = (route) => G.resample(route, 1).map((point) => at(point).map((v) => +v.toFixed(2)));
const ROUTES = LANES.map((lane) => ({ send: sampled(SEND), lane: sampled(lane) }));

const DATA = {
  width: WIDTH,
  height: HEIGHT,
  projection: P,
  runtimes: RUNTIMES,
  /** The send tube and each lane, as screen points 1 world unit apart. */
  send: sampled(SEND),
  lanes: LANES.map(sampled),
  /** Capsule radius in screen units. */
  capsule: { r: +(3 * G.scaleOf(P)).toFixed(2), length: 11 },
  /** Belt loop in screen space (closed) and its world length. */
  belt: sampled([...BELT, BELT[0]]),
  /** Futon dial: centre, cap height and outlet angles, for the pointer. */
  dial: { x: FT[0], y: FT[1], z: FT_TOP + 0.2, r: FT_R - 3.2, outlets: OUTLET_DEG },
  /** Screen offset of the clutch pad when engaged (moves toward the belt). */
  clutch: k.iso([0, 1.4, 0], { ...P, origin: [0, 0] }).map((v) => +v.toFixed(3)),
  bins: BINS.length,
  /** Belt strands as screen segments: messages ride these, one way each. */
  strands: {
    toServer: [at([PL, PULLEY.y - BELT_RR, BELT_Z + BELT_R]), at([PR, PULLEY.y - BELT_RR, BELT_Z + BELT_R])],
    toClient: [at([PR, PULLEY.y + BELT_RR, BELT_Z + BELT_R]), at([PL, PULLEY.y + BELT_RR, BELT_Z + BELT_R])],
  },
  /** Pulley tops, for the turning spokes (world units). */
  pulleys: { xs: PULLEY.xs, y: PULLEY.y, z: PULLEY.z1, r0: 2.6, r1: PULLEY.r - 0.6, count: 6 },
  /** Message bead radius on the belt, in screen units. */
  message: +(2.3 * G.scaleOf(P)).toFixed(2),
  /** Hit area over the Futon drum (screen centre and radii), for clicks. */
  futon: { c: at([FT[0], FT[1], 34]), rx: 34 * G.scaleOf(P), ry: 40 * G.scaleOf(P) },
};

console.log(`solids: ${SOLIDS}`);

// ── Outputs ───────────────────────────────────────────────────────────

const LABEL =
  "A pneumatic post on a bench. On the left, the Rasengan station: a console with a screen and a tube terminal on top. In the centre, Futon: a rotary diverter drum with three outlets, one per runtime (node, bun, workerd). On the right, the Rasengan Server cabinet with six controller bins. A capsule carries each request from the console through Futon to the server and back. Along the front of the bench a belt runs between two pulleys: once a WebSocket is open, a clutch at Futon engages it and messages ride it both ways. A row of nameplates along the front edge names each element: Rasengan, WebSocket, Futon and Rasengan Server.";

const body = [
  `<g data-layer="bench">${LAYERS.bench}</g>`,
  `<g data-layer="back">${LAYERS.back}</g>`,
  `<g data-layer="faces">${LAYERS.faces}</g>`,
  `<g data-layer="ports">${LAYERS.ports}</g>`,
  `<g data-layer="tubes">${LAYERS.tubes}</g>`,
  `<g data-layer="clutch">${LAYERS.clutch}</g>`,
  `<g data-layer="belt">${LAYERS.belt}</g>`,
  `<g data-layer="front">${LAYERS.front}</g>`,
];

const generated = `// Generated by figures/pneumatic/build.mjs. Do not edit by hand:
// change the build script and run \`node figures/pneumatic/build.mjs\`.

/** Static SVG layers of the pneumatic station, in painter's order. */
export const LAYERS = ${JSON.stringify(LAYERS)} as const;

/** Data the live component needs to move the capsule, belt and dial. */
export const DATA = ${JSON.stringify(DATA)} as const;

/** Accessible description of the figure. */
export const LABEL = ${JSON.stringify(LABEL)};
`;
const outDir = join(ROOT, "src", "components", "home", "pneumatic");
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "art.generated.ts"), generated);

const css = readFileSync(join(outDir, "pneumatic.css"), "utf8");
const svg = k.figureSvg({ width: WIDTH, height: HEIGHT, label: LABEL, body: body.join("") });
writeFileSync(
  join(HERE, LIGHT ? "preview-light.html" : "preview.html"),
  k.pageHtml({ title: "Pneumatic station", theme: LIGHT ? "light" : "dark", width: 760, body: `<style>${css}</style><div class="pt">${svg}</div>` }),
);
console.log("wrote art.generated.ts and", LIGHT ? "preview-light.html" : "preview.html", `(${Math.round(generated.length / 1024)} KB)`);
