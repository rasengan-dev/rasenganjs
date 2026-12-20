// Build script for the "One runtime under both frameworks" figure: the board.
//
// A circuit board on brass standoffs explains how Futon sits under both
// frameworks and runs on any runtime:
//
// - Futon (centre) is a large QFP chip under a finned heatsink;
// - Rasengan (left) and Rasengan Server (right) are daughter modules on
//   header blocks, each wired to Futon by a three-lane bus;
// - along the front edge, a connector holds three runtime cartridges (node,
//   bun, workerd). One is seated at a time: its two lanes carry the signal
//   into Futon, which drives both modules. Seating another swaps the
//   runtime and nothing else on the board changes.
//
// Run with `node figures/board/build.mjs` (add `--light` for the light
// preview). It writes:
//
// - `src/components/home/board/art.generated.ts`: static SVG layers plus the
//   data the live component needs (projection, cartridge travel, signal
//   lanes in screen space, hit boxes);
// - `figures/board/preview.html` (or `preview-light.html`): a standalone
//   page of the resting figure.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as k from "../kit/iso-kit.mjs";
import * as G from "../kit/lathe.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..", "..");
const LIGHT = process.argv.includes("--light");

// ── View ──────────────────────────────────────────────────────────────

const WIDTH = 900;
const HEIGHT = 440;
const AZIMUTH = 70;
const ELEVATION = 34;

// ── World layout (units ≈ 1 px of the real thing, z up) ──────────────

/** Base plate the board stands on, and the board itself. */
const BASE = { x: -212, y: -106, w: 424, d: 196, r: 10 };
const BASE_H = 10;
const FOOT_H = 5;
const PCB = { x: -190, y: -94, w: 380, d: 158, r: 6 };
const PCB_Z = 13;
const PCB_TOP = 16;

/** Futon chip (QFP) and its heatsink. */
const CHIP = [0, -50];
const CHIP_W = 58;
const CHIP_H = 5;
const CHIP_TOP = PCB_TOP + 0.8 + CHIP_H;
const PINS_PER_SIDE = 13;
const SINK_BASE = 2.4;
const FIN_H = 13;
const FINS = 9;

/** Daughter modules: x centre, layer, and the module board's plan. */
const MODULE_Z = 30;
const MODULES = [
  { name: "rasengan", cx: -128 },
  { name: "server", cx: 128 },
];
const MODULE_W = 70;
const MODULE_D = 60;
const MODULE_Y = CHIP[1] + 4;

/** Runtime connector along the front, three slots, one cartridge each. */
const RUNTIMES = ["node", "bun", "workerd"];
const CONN = { x: -84, y: 40, w: 168, d: 16, r: 2.5 };
const CONN_TOP = PCB_TOP + 10;
const SLOT_X = [-54, 0, 54];
const CART_W = 40;
const CART_D = 5;
/** Cartridge front face y, card height and how far an unseated card stands proud. */
const CART_Y0 = CONN.y + CONN.d / 2 - CART_D / 2;
const CART_FRONT = CART_Y0 + CART_D;
const CART_BOTTOM = PCB_TOP + 2;
const CART_H = 32;
const RAISE = 10;

const P = k.fitProjection(
  [
    ...k.boxCorners(BASE, -BASE_H - FOOT_H, 0),
    [CHIP[0], CHIP[1], CHIP_TOP + SINK_BASE + FIN_H + 2],
    ...SLOT_X.map((x) => [x, CART_Y0, CART_BOTTOM + CART_H + RAISE + 2]),
  ],
  WIDTH,
  HEIGHT,
  { pad: 16, azimuth: AZIMUTH, elevation: ELEVATION },
);
const V = G.viewOf(P);
const at = (point) => k.iso(point, P);
const depth = (point) => G.dot3(point, V);
const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);
const D = (points, style) => k.dotsSvg(points, style);
const up = [0, 0, 1];
const f1 = (v) => +v.toFixed(2);
const byDepth = (points) => [...points].sort((a, b) => k.depthOf([a[0], a[1], 0], P) - k.depthOf([b[0], b[1], 0], P));

/** Counts solids as they are drawn, for the parts budget. */
let SOLIDS = 0;
const counted = (svg) => {
  SOLIDS += (svg.match(/class="iso-solid/g) || []).length;
  return svg;
};
const turned = (x, y, z, profile, options) => G.solidOf(profile, G.frameOf([x, y, z], up, [1, 0, 0], [0, 1, 0]), P, options);

// ── Base, standoffs and board ────────────────────────────────────────

const STANDOFFS = k.corners(PCB, 9);

function base() {
  const out = [`<path class="iso-halo" d="${k.haloOf(BASE, -BASE_H - FOOT_H, BASE_H, P)}"/>`];
  for (const [x, y] of byDepth(k.corners(BASE, 20))) {
    out.push(S(k.cylinder(x, y, 7.4, -BASE_H - FOOT_H, 1.8, P, 28), { tone: "lo" }));
    out.push(S(k.cylinder(x, y, 5.6, -BASE_H - FOOT_H + 1.8, FOOT_H - 1.8, P, 28), { tone: "mid" }));
  }
  out.push(S(k.slabOf(BASE, -BASE_H, BASE_H, P, 8, 1.6), { tone: "mid", inner: L(k.sideSeam(BASE, -BASE_H + 3.5, P, 8), { tone: "faint" }) }));
  out.push(L(k.planOutline(k.insetPlan(BASE, 5), 0, P), { tone: "lo" }));
  const screws = k.corners(BASE, 9);
  out.push(L(screws.map(([x, y]) => k.ring(x, y, 2.2, 0, P, 16)).join(""), { tone: "lo" }));
  out.push(D(screws.map(([x, y]) => at([x, y, 0])), { size: 0.5 }));
  // Standoffs: a brass post under each board corner (the nut goes on top later).
  for (const [x, y] of byDepth(STANDOFFS)) {
    out.push(S(turned(x, y, 0, [[0, 5.4], [1.4, 5.4], [1.4, 3.6], [PCB_Z, 3.6]]), { tone: "mid", crease: "lo" }));
  }
  out.push(`<path class="iso-halo" d="${k.haloOf(k.insetPlan(PCB, 6), 0, 0.1, P)}" style="opacity:.5"/>`);
  return counted(out.join(""));
}

function board() {
  const out = [];
  out.push(`<g class="bd-pcb">${S(k.slabOf(PCB, PCB_Z, PCB_TOP - PCB_Z, P, 6, 0.8), { tone: "mid", crease: "lo" })}</g>`);
  // Keep-out border and mounting holes with their copper rings.
  out.push(L(k.planOutline(k.insetPlan(PCB, 4), PCB_TOP, P, 4), { tone: "faint" }));
  for (const [x, y] of STANDOFFS) {
    out.push(L(k.ring(x, y, 5.6, PCB_TOP, P, 24), { tone: "lo" }));
  }
  return counted(out.join(""));
}

/** Hex nuts on the standoffs, above the board. */
function nuts() {
  const out = [];
  for (const [x, y] of byDepth(STANDOFFS)) {
    out.push(S(turned(x, y, PCB_TOP, [[0, 4.6], [2.6, 4.6]], { steps: 6 }), { tone: "mid", crease: "lo" }));
    out.push(S(turned(x, y, PCB_TOP + 2.6, [[0, 2.2], [1.2, 2.2], [1.6, 1.2, 1], [1.8, 0, 1]]), { tone: "hi" }));
  }
  return counted(out.join(""));
}

// ── Traces ───────────────────────────────────────────────────────────

/**
 * Copper traces on the board top. Each lane is a list of floor points; it
 * is drawn as a dim etched line (always) and as a lit overlay the live
 * component switches on (`data-lane`). Its screen polyline is exported so
 * signal pulses can run along it.
 */
const LANES = [];
const lane = (id, group, points) => LANES.push({ id, group, points });

const half = CHIP_W / 2;
const PIN_OUT = 5;
// Futon → Rasengan (left side pins) and Futon → Server (right side pins).
for (const [side, name] of [[-1, "rasengan"], [1, "server"]]) {
  const edge = CHIP[0] + side * (half + PIN_OUT);
  const mod = MODULES.find((m) => m.name === name);
  const end = mod.cx - side * (MODULE_W / 2 - 6);
  [-8, 0, 8].forEach((dy, i) => {
    const y0 = CHIP[1] + dy;
    const y1 = MODULE_Y + dy * 1.6;
    const mid = edge + side * 14;
    lane(`${name}-${i}`, name, [[edge, y0], [mid, y0], [mid + side * Math.abs(y1 - y0), y1], [end, y1]]);
  });
}
// Each runtime slot → Futon (front side pins): two lanes per slot.
const FRONT_PINS = [-16, -10, -3, 3, 10, 16];
RUNTIMES.forEach((name, slot) => {
  [0, 1].forEach((j) => {
    // Orthogonal routing: down from the pin, across to the slot, down into
    // it. On each outer slot the outer lane turns first, so no two lanes
    // of a slot cross.
    const px = FRONT_PINS[slot * 2 + j];
    const y0 = CHIP[1] + half + PIN_OUT;
    const sx = SLOT_X[slot] + (j ? 6 : -6);
    const outer = slot === 0 ? j === 0 : slot === 2 ? j === 1 : false;
    const yTurn = y0 + (slot === 1 ? 10 : outer ? 8 : 16);
    lane(`${name}-${j}`, name, slot === 1 ? [[px, y0], [px, CONN.y]] : [[px, y0], [px, yTurn], [sx, yTurn], [sx, CONN.y]]);
  });
});

const lanePath = (points) => k.onTop(points, PCB_TOP + 0.02, P);

function traces() {
  const out = [];
  for (const { points } of LANES) out.push(L(lanePath(points), { tone: "lo", className: "bd-trace" }));
  // Vias at each lane's far end: a ring with a dot.
  for (const { points } of LANES) {
    const [x, y] = points[points.length - 1];
    out.push(L(k.ring(x, y, 1.6, PCB_TOP, P, 12), { tone: "lo" }));
  }
  // Etched decoration: a ground ring round the chip and a few stubs.
  out.push(L(k.planOutline({ x: CHIP[0] - half - 13, y: CHIP[1] - half - 13, w: CHIP_W + 26, d: CHIP_W + 26, r: 4 }, PCB_TOP + 0.02, P, 4), { tone: "faint" }));
  return out.join("");
}

/** Lit overlays, one per lane, switched by the live component. */
function litTraces() {
  return LANES.map(({ id, group, points }) => `<path class="bd-lit" data-lane="${id}" data-group="${group}" d="${lanePath(points)}"/>`).join("");
}

// ── Futon chip and heatsink ──────────────────────────────────────────

function futon() {
  const out = [];
  const [cx, cy] = CHIP;
  const body = { x: cx - half, y: cy - half, w: CHIP_W, d: CHIP_W, r: 1.4 };
  out.push(`<path class="iso-halo" d="${k.haloOf(body, PCB_TOP, 1, P)}" style="opacity:.6"/>`);
  // Gull-wing pins on the four sides, far sides first.
  const pins = [];
  const pitch = (CHIP_W - 10) / (PINS_PER_SIDE - 1);
  for (let i = 0; i < PINS_PER_SIDE; i++) {
    const t = -half + 5 + i * pitch;
    pins.push({ x: cx + t - 0.8, y: cy - half - PIN_OUT, w: 1.6, d: PIN_OUT + 1, r: 0.2 });
    pins.push({ x: cx - half - PIN_OUT, y: cy + t - 0.8, w: PIN_OUT + 1, d: 1.6, r: 0.2 });
    pins.push({ x: cx + t - 0.8, y: cy + half - 1, w: 1.6, d: PIN_OUT + 1, r: 0.2 });
    pins.push({ x: cx + half - 1, y: cy + t - 0.8, w: PIN_OUT + 1, d: 1.6, r: 0.2 });
  }
  pins.sort((a, b) => depth([a.x + a.w / 2, a.y + a.d / 2, 0]) - depth([b.x + b.w / 2, b.y + b.d / 2, 0]));
  for (const pin of pins) out.push(S(k.slabOf(pin, PCB_TOP, 0.8, P, 1), { tone: "hi", crease: "none" }));
  out.push(S(k.slabOf(body, PCB_TOP + 0.8, CHIP_H, P, 3, 0.6), { tone: "mid", crease: "lo" }));
  // Pin-1 dimple.
  out.push(L(k.ring(cx - half + 4, cy - half + 4, 1.4, CHIP_TOP, P, 14), { tone: "lo" }));
  // Heatsink: a teal base plate (Futon's colour) and a row of fins.
  const sink = k.insetPlan(body, 4);
  out.push(`<g class="pt-tint" data-layer="futon">${S(k.slabOf(sink, CHIP_TOP, SINK_BASE, P, 3, 0.5), { tone: "mid" })}</g>`);
  const finGap = (sink.w - 2) / (FINS - 1);
  const fins = Array.from({ length: FINS }, (_, i) => ({ x: sink.x + i * finGap, y: sink.y + 1, w: 2, d: sink.d - 2, r: 0.4 }));
  fins.sort((a, b) => depth([a.x, 0, 0]) - depth([b.x, 0, 0]));
  for (const fin of fins) {
    out.push(S(k.slabOf(fin, CHIP_TOP + SINK_BASE, FIN_H, P, 2, 0.3), { tone: "hi", crease: "lo" }));
  }
  // Clip bar across the fins with its two hooks.
  const bar = { x: sink.x - 2, y: cy - 1.5, w: sink.w + 4, d: 3, r: 0.8 };
  out.push(S(k.slabOf(bar, CHIP_TOP + SINK_BASE + FIN_H, 1.6, P, 2, 0.3), { tone: "mid" }));
  out.push(D([at([bar.x + 1.5, cy, CHIP_TOP + SINK_BASE + FIN_H + 1.6]), at([bar.x + bar.w - 1.5, cy, CHIP_TOP + SINK_BASE + FIN_H + 1.6])], { size: 0.5 }));
  return counted(out.join(""));
}

// ── Daughter modules ─────────────────────────────────────────────────

function daughter({ name, cx }) {
  const out = [];
  const plan = { x: cx - MODULE_W / 2, y: MODULE_Y - MODULE_D / 2, w: MODULE_W, d: MODULE_D, r: 3 };
  // Two header blocks the module plugs into, with their pin rows.
  for (const dy of [-MODULE_D / 2 + 6, MODULE_D / 2 - 10]) {
    const header = { x: plan.x + 6, y: MODULE_Y + dy, w: MODULE_W - 12, d: 4, r: 0.6 };
    out.push(S(k.slabOf(header, PCB_TOP, MODULE_Z - PCB_TOP, P, 2, 0.3), { tone: "lo" }));
  }
  out.push(`<path class="iso-halo" d="${k.haloOf(plan, MODULE_Z, 1, P)}" style="opacity:.35"/>`);
  out.push(`<g class="bd-pcb">${S(k.slabOf(plan, MODULE_Z, 2, P, 3, 0.5), { tone: "mid", crease: "lo" })}</g>`);
  const top = MODULE_Z + 2;
  out.push(L(k.planOutline(k.insetPlan(plan, 2.5), top, P, 3), { tone: "faint" }));
  // Pin rows on top of the module, over the headers.
  for (const dy of [-MODULE_D / 2 + 8, MODULE_D / 2 - 8]) {
    const pts = Array.from({ length: 12 }, (_, i) => at([plan.x + 9 + i * ((MODULE_W - 18) / 11), MODULE_Y + dy, top]));
    out.push(D(pts, { size: 0.55, tone: "mid" }));
  }
  // The module's own chip, its label window in the layer colour.
  const chip = { x: cx - 15, y: MODULE_Y - 13, w: 30, d: 26, r: 1 };
  out.push(S(k.slabOf(chip, top, 3.6, P, 2, 0.4), { tone: "mid", crease: "lo" }));
  const window = k.insetPlan(chip, 4.5);
  out.push(`<g class="pt-tint" data-layer="${name}">${S(k.slabOf(window, top + 3.6, 0.5, P, 2), { tone: "mid", crease: "none" })}</g>`);
  out.push(L(k.ring(chip.x + 2.6, chip.y + 2.6, 0.9, top + 3.6, P, 10), { tone: "lo" }));
  // SMD parts: a row of capacitors and a crystal.
  const smd = [];
  for (let i = 0; i < 4; i++) smd.push({ x: cx + 18, y: MODULE_Y - 12 + i * 7, w: 5, d: 3, r: 0.4 });
  for (let i = 0; i < 3; i++) smd.push({ x: cx - 24, y: MODULE_Y - 9 + i * 7, w: 5, d: 3, r: 0.4 });
  smd.sort((a, b) => depth([a.x, a.y, 0]) - depth([b.x, b.y, 0]));
  for (const part of smd) {
    out.push(S(k.slabOf(part, top, 1.8, P, 1), { tone: "hi", crease: "lo" }));
    out.push(L(k.lineOnTop([part.x + 1.1, part.y], [part.x + 1.1, part.y + part.d], top + 1.8, P) + k.lineOnTop([part.x + part.w - 1.1, part.y], [part.x + part.w - 1.1, part.y + part.d], top + 1.8, P), { tone: "faint" }));
  }
  const xtal = { x: cx - 10, y: MODULE_Y + 16, w: 14, d: 5, r: 2.5 };
  out.push(S(k.slabOf(xtal, top, 3, P, 4, 0.4), { tone: "hi", crease: "lo" }));
  return counted(out.join(""));
}

// ── Passives on the main board ───────────────────────────────────────

function passives() {
  const items = [];
  // Electrolytic capacitors behind the chip (vent cross on top).
  for (const [x, y] of [[-56, -80], [-42, -82], [52, -80]]) {
    items.push({
      key: depth([x, y, 0]),
      svg: S(turned(x, y, PCB_TOP, [[0, 5.4], [11, 5.4], [11.6, 4.8, 1], [12, 0, 1]]), { tone: "hi", crease: "lo", inner: L(G.arcOf(G.frameOf([x, y, PCB_TOP], up, [1, 0, 0], [0, 1, 0]), 9, 5.4, P), { tone: "faint" }) }) +
        L(k.lineOnTop([x - 3.2, y], [x + 3.2, y], PCB_TOP + 12, P) + k.lineOnTop([x, y - 3.2], [x, y + 3.2], PCB_TOP + 12, P), { tone: "lo" }),
    });
  }
  // A row of SMD resistors beside the connector, and a power LED.
  for (let i = 0; i < 5; i++) {
    const part = { x: 104 + i * 8, y: 46, w: 5, d: 2.6, r: 0.4 };
    items.push({ key: depth([part.x, part.y, 0]), svg: S(k.slabOf(part, PCB_TOP, 1.6, P, 1), { tone: "hi", crease: "lo" }) });
  }
  // A small regulator (TO-220 style) at the back right.
  const reg = { x: 70, y: -86, w: 18, d: 6, r: 0.8 };
  items.push({ key: depth([79, -83, 0]), svg: S(k.slabOf(reg, PCB_TOP, 12, P, 2, 0.4), { tone: "mid", crease: "lo" }) + L(k.ring(79, -83, 1.6, PCB_TOP + 12, P, 12), { tone: "lo" }) });
  return items;
}

// ── Runtime connector and cartridges ─────────────────────────────────

function connector() {
  const out = [];
  out.push(S(k.slabOf(CONN, PCB_TOP, CONN_TOP - PCB_TOP, P, 3, 0.6), { tone: "lo", crease: "lo", inner: L(k.sideSeam(CONN, PCB_TOP + 4, P, 3), { tone: "faint" }) }));
  // Slot openings on top, as dark recesses.
  for (const x of SLOT_X) {
    const slot = { x: x - CART_W / 2 - 1, y: CART_Y0 - 1, w: CART_W + 2, d: CART_D + 2, r: 0.6 };
    out.push(`<path class="bd-slot" d="${k.pathOf(k.ringOf(slot, 2).map(([px, py]) => at([px, py, CONN_TOP])), true)}"/>`);
    out.push(L(k.planOutline(slot, CONN_TOP, P, 2), { tone: "mid" }));
  }
  // Mounting ears at both ends, with screws.
  for (const x of [CONN.x - 8, CONN.x + CONN.w]) {
    const ear = { x, y: CONN.y + 4, w: 8, d: CONN.d - 8, r: 1 };
    out.push(S(k.slabOf(ear, PCB_TOP, 2.4, P, 2, 0.3), { tone: "lo" }));
    out.push(D([at([x + 4, CONN.y + CONN.d / 2, PCB_TOP + 2.4])], { size: 0.6, tone: "hi" }));
  }
  return counted(out.join(""));
}

/** Status LEDs on the connector's front face, one per slot. */
function leds() {
  const m = k.sideMatrix([0, CONN.y + CONN.d + 0.05], 0, P, "left");
  return `<g transform="${m}">${SLOT_X.map((x, i) => `<circle class="bd-led" data-led="${i}" data-runtime="${RUNTIMES[i]}" cx="${x + CART_W / 2 - 3}" cy="${-(PCB_TOP + 6)}" r="1.6"/>`).join("")}</g>`;
}

/**
 * One cartridge, built seated (bottom inside the slot). The live component
 * raises unseated ones by `RAISE` along z. Its name is printed on a label
 * on the front face, in the runtime's colour.
 */
function cartridge(index) {
  const x = SLOT_X[index];
  const name = RUNTIMES[index];
  const plan = { x: x - CART_W / 2, y: CART_Y0, w: CART_W, d: CART_D, r: 1 };
  const out = [];
  out.push(S(k.slabOf(plan, CART_BOTTOM, CART_H, P, 3, 0.5), { tone: "hi", crease: "lo", inner: L(k.sideSeam(plan, CONN_TOP + 4, P, 3), { tone: "faint" }) }));
  // Grip ridges across the top band of the front face.
  const m = k.sideMatrix([0, CART_FRONT + 0.05], 0, P, "left");
  const topZ = CART_BOTTOM + CART_H;
  const ridges = [2.4, 4.4, 6.4].map((dz) => `M${plan.x} ${-(topZ - dz)}h${CART_W}`).join("");
  // Label: a tinted panel with the runtime name.
  const lx = plan.x + 4;
  const lw = CART_W - 8;
  const lz1 = topZ - 10;
  const lz0 = CONN_TOP + 7;
  out.push(`<g transform="${m}">
    <path class="iso-line" data-tone="lo" d="${ridges}"/>
    <rect class="bd-label" data-runtime="${name}" x="${lx}" y="${-lz1}" width="${lw}" height="${lz1 - lz0}" rx="1"/>
    <text class="bd-label-text" x="${x}" y="${-(lz0 + (lz1 - lz0) / 2 - 2.2)}" font-size="${name.length > 5 ? 5.2 : 6.2}" text-anchor="middle">${name.toUpperCase()}</text>
  </g>`);
  return counted(out.join(""));
}

/** Clip for cartridge `index`: everything above its slot opening on screen. */
function cartridgeClip(index) {
  const x0 = SLOT_X[index] - CART_W / 2 - 1;
  const x1 = SLOT_X[index] + CART_W / 2 + 1;
  const a = at([x0, CART_FRONT + 1, CONN_TOP]);
  const b = at([x1, CART_FRONT + 1, CONN_TOP]);
  const c = at([x1, CART_Y0 - 1, CONN_TOP]);
  const pts = [[a[0], -50], a, b, c, [c[0] + 40, c[1]], [c[0] + 40, -50]];
  return `<clipPath id="bd-cart-${index}"><path d="M${pts.map((p) => `${f1(p[0])} ${f1(p[1])}`).join("L")}Z"/></clipPath>`;
}

// ── Nameplates (same parts as the hero figure) ───────────────────────

const PLATES = [
  { name: "rasengan", x: -158, y: 86, w: 58, lines: ["RASENGAN", "the frameworks"] },
  { name: "futon", x: -32, y: 86, w: 64, lines: ["FUTON", "one runtime core"] },
  { name: "server", x: 90, y: 86, w: 80, lines: ["RASENGAN SERVER", "the backend"] },
];
const PLATE_H = 14;

function nameplate({ name, x, y, w, lines }) {
  const out = [];
  const z = 0;
  out.push(S(k.slabOf({ x: x - 1, y: y - 3, w: w + 2, d: 4, r: 0.8 }, z, 1.4, P, 3, 0.4), { tone: "mid" }));
  out.push(S(k.slabOf({ x, y: y - 1.6, w, d: 1.6, r: 0.4 }, z + 1.4, PLATE_H, P, 2, 0.3), { tone: "hi", crease: "lo" }));
  const m = k.sideMatrix([0, y + 0.05], 0, P, "left");
  const top = z + 1.4 + PLATE_H;
  out.push(`<g transform="${m}"><circle class="pt-plate-dot" data-layer="${name}" cx="${x + 4.4}" cy="${-(top - 4.6)}" r="1.9"/><text class="pt-plate-name" x="${x + 8.4}" y="${-(top - 6.8)}" font-size="6.2">${lines[0]}</text><text class="pt-plate-note" x="${x + 3}" y="${-(top - 12)}" font-size="4.2">${lines[1]}</text></g>`);
  return counted(out.join(""));
}

// ── Assemble ──────────────────────────────────────────────────────────

/** Parts standing on the board, sorted far to near. */
const onBoard = [
  { key: depth([CHIP[0], CHIP[1], 0]), svg: futon() },
  ...MODULES.map((m) => ({ key: depth([m.cx, MODULE_Y, 0]), svg: daughter(m) })),
  ...passives(),
].sort((a, b) => a.key - b.key);

const LAYERS = {
  base: base(),
  board: board() + traces(),
  lit: litTraces(),
  parts: onBoard.map((item) => item.svg).join("") + nuts(),
  connector: connector() + leds(),
  cartridges: RUNTIMES.map((_, i) => cartridge(i)),
  clips: RUNTIMES.map((_, i) => cartridgeClip(i)).join(""),
  plates: PLATES.map(nameplate).join(""),
};

const screen = (points) => points.map(([x, y]) => at([x, y, PCB_TOP]).map(f1));
const box = (points) => {
  const flat = points.map(at);
  const xs = flat.map((p) => p[0]);
  const ys = flat.map((p) => p[1]);
  return { x: f1(Math.min(...xs)), y: f1(Math.min(...ys)), w: f1(Math.max(...xs) - Math.min(...xs)), h: f1(Math.max(...ys) - Math.min(...ys)) };
};

const DATA = {
  width: WIDTH,
  height: HEIGHT,
  runtimes: RUNTIMES,
  /** Screen offset of one cartridge raised by RAISE world units. */
  raise: f1(k.screenRise(RAISE, P)),
  /** Every lane as a screen polyline (pulses run from first to last point). */
  lanes: LANES.map(({ id, group, points }) => ({ id, group, points: screen(points) })),
  /** Hit boxes in viewBox units, for the HTML links and buttons. */
  hits: {
    futon: box(k.boxCorners({ x: CHIP[0] - half - 6, y: CHIP[1] - half - 6, w: CHIP_W + 12, d: CHIP_W + 12, r: 0 }, PCB_TOP, CHIP_TOP + SINK_BASE + FIN_H + 2)),
    rasengan: box(k.boxCorners({ x: MODULES[0].cx - MODULE_W / 2, y: MODULE_Y - MODULE_D / 2, w: MODULE_W, d: MODULE_D, r: 0 }, PCB_TOP, MODULE_Z + 8)),
    server: box(k.boxCorners({ x: MODULES[1].cx - MODULE_W / 2, y: MODULE_Y - MODULE_D / 2, w: MODULE_W, d: MODULE_D, r: 0 }, PCB_TOP, MODULE_Z + 8)),
    carts: SLOT_X.map((x) => box(k.boxCorners({ x: x - CART_W / 2, y: CART_Y0, w: CART_W, d: CART_D, r: 0 }, CONN_TOP, CART_BOTTOM + CART_H + RAISE))),
  },
};

console.log(`solids: ${SOLIDS}`);

const LABEL =
  "A circuit board on brass standoffs. In the centre, Futon: a large chip under a finned heatsink. On either side, the Rasengan and Rasengan Server modules, each wired to Futon by three copper traces. Along the front edge, a connector holds three runtime cartridges, node, bun and workerd; one is seated at a time and its traces feed Futon, which drives both modules.";

const outDir = join(ROOT, "src", "components", "home", "board");
mkdirSync(outDir, { recursive: true });
writeFileSync(
  join(outDir, "art.generated.ts"),
  `// Generated by figures/board/build.mjs. Do not edit by hand:
// change the build script and run \`node figures/board/build.mjs\`.

/** Static SVG layers of the board, in painter's order (cartridges one per slot). */
export const LAYERS = ${JSON.stringify(LAYERS)} as const;

/** Data the live component needs: cartridge travel, lanes, hit boxes. */
export const DATA = ${JSON.stringify(DATA)} as const;

/** Accessible description of the figure. */
export const LABEL = ${JSON.stringify(LABEL)};
`,
);

// Preview: the cartridges in their resting pose (first one seated).
const css = ["pneumatic/iso.css", "pneumatic/pneumatic.css", "board/board.css"].map((f) => readFileSync(join(ROOT, "src", "components", "home", f), "utf8")).join("\n");
const carts = LAYERS.cartridges.map((svg, i) => `<g clip-path="url(#bd-cart-${i})"><g${i ? ` transform="translate(0 ${-DATA.raise})"` : ""}>${svg}</g></g>`).join("");
const svg = k.figureSvg({
  width: WIDTH,
  height: HEIGHT,
  label: LABEL,
  body: [`<defs>${LAYERS.clips}</defs>`, LAYERS.base, LAYERS.board, LAYERS.lit, LAYERS.parts, LAYERS.connector, carts, LAYERS.plates].join(""),
});
writeFileSync(
  join(HERE, LIGHT ? "preview-light.html" : "preview.html"),
  k.pageHtml({ title: "Board", theme: LIGHT ? "light" : "dark", width: 1000, body: `<style>${css}</style><div class="pt bd" ${LIGHT ? "" : ""}>${svg}</div>` }),
);
console.log("wrote art.generated.ts and", LIGHT ? "preview-light.html" : "preview.html");
