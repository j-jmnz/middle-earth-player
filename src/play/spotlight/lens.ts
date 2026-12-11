// The combat spotlight's stage on the Mordor theme (docs/design-system-table.md, Spotlight): no black fog, but the dark closing in as
// the Eye's pupil, a tall lens clear over the cards with a rim of fire, and a bed of embers where the fog bank lies on the other themes.
// Pure geometry and numbers; spotlight/lens.native.tsx draws it. The lens is one cubic on each side, pointed at the top and the foot,
// past the screen's edges, and sized from the cards' box so it is always clear over them.
import { emberList, type Ember, type Embers } from "../../ui/fog/embers.ts";
import type { ThemeName } from "../../ui/theme.ts";
import type { Feet } from "./fog.ts";
import { SPOT } from "./shape.ts";
import type { ClashPlan } from "./plan.ts";
import type { Stage } from "./stage.ts";

/** Whether the stage draws the lens and the bed of embers instead of the black fog. */
export function usesLens(theme: ThemeName): boolean {
  return theme === "mordor";
}

export const LENS = {
  // The night beyond the lens at full dark (the flat night under all of it is `SPOT_FOG.flat`).
  dark: 0.86,
  // The lens is at least this wide at its widest, as a share of the stage's width, and wider where the cards need it: the cards of a phone's
  // stage fill most of its width, so the rim of a lens clear over them lies near or past the screen's sides and shows its points at the top and the foot.
  minWidth: 0.36,
  // Its points lie at most this far (as a share of the stage's height) above and below the stage's middle; the top one is held below the top bar (`lensOf`).
  reach: 1,
  // The lens is never shorter than this share of the cards' half height beyond it, so the cards' corners are not out at its points.
  tipRoom: 1.25,
  // Where the cubic's control points lie along the half height: nearer 1 is a fuller belly and sharper points.
  belly: 0.7,
  // Room kept clear around the cards' box, in card heights (the camera pushes in to `push`, the stage shakes, the readouts stand under the feet).
  pad: 0.05,
  push: 1.04,
  below: 0.2,
  // The rim of fire, widest and softest first: (width in pt, blur in pt, share of the rim's opacity) for the red halo, the orange band and the pale gold core.
  halo: { width: 26, blur: 11, alpha: 0.5 },
  band: { width: 5, blur: 1.5, alpha: 0.95 },
  core: { width: 1.5, blur: 0, alpha: 1 },
} as const;

export type Lens = { cx: number; cy: number; reach: number; side: number };

// The cubic's x for the point at `dy` from the middle, in units of `side`: x = 3 side t (1 - t), y(t) the cubic's; found by bisection.
function halfAt(reach: number, dy: number): number {
  const d = LENS.belly;
  const target = Math.min(Math.abs(dy), reach);
  let lo = 0;
  let hi = 0.5;
  for (let step = 0; step < 40; step++) {
    const t = (lo + hi) / 2;
    const u = 1 - t;
    // y(t) measured from the point at the top (-reach) is the cubic; offset from the middle for the lower half is the mirror image.
    const y = -reach * u * u * u - d * reach * 3 * t * u * u + d * reach * 3 * t * t * u + reach * t * t * t;
    if (y < -target) lo = t;
    else hi = t;
  }
  const t = (lo + hi) / 2;
  return 3 * t * (1 - t);
}

/** How far from the lens's middle line its edge is at `dy` from its middle. */
export function lensHalfWidth(lens: Lens, dy: number): number {
  return lens.side * halfAt(lens.reach, dy);
}

/**
 * The lens for a screen of `width` × `height` and the stages it must keep clear: wide enough at its widest and over the cards' corners. Its top point is held
 * at `top` (the foot of the top bar, in screen points), so the bar and its phase rail lie in the dark with the rest of the stage; cards that stand taller than
 * that keep the lens tall enough to hold them (`LENS.tipRoom`).
 */
export function lensOf(width: number, height: number, stages: readonly Stage[], top: number): Lens {
  const cy = height * SPOT.centerY;
  let left = Infinity;
  let right = -Infinity;
  for (const stage of stages) {
    for (const rect of [...stage.attackers, stage.target, ...(stage.shadow ? [stage.shadow] : [])]) {
      left = Math.min(left, rect.x);
      right = Math.max(right, rect.x + rect.w);
    }
  }
  const cx = Number.isFinite(left) ? (left + right) / 2 : width / 2;
  const cardH = stages.reduce((most, stage) => Math.max(most, stage.cardH), 0);
  // The widest need: each corner of the box (halved width and height about the middle), pushed in, with its room.
  const room = LENS.pad * cardH;
  const halfW = Number.isFinite(left) ? ((right - left) / 2) * LENS.push + room : 0;
  const halfUp = cardH * 0.5 * LENS.push + room;
  const halfDown = (cardH * 0.5 + LENS.below * cardH) * LENS.push + room;
  const reach = Math.min(height * LENS.reach, Math.max(cy - top, Math.max(halfUp, halfDown) * LENS.tipRoom));
  const need = Math.max(halfW / halfAt(reach, halfUp), halfW / halfAt(reach, halfDown), 0);
  // `side` is the x of a cubic's control points over 0.75: the belly's widest x is 0.75 of it.
  const widest = (width * LENS.minWidth) / 2;
  return { cx, cy, reach, side: Math.max(need, widest / 0.75) };
}

/** The lens for a plan's attacks: it keeps every attack's cards clear, and its top point is at `top`, the foot of the top bar. */
export function lensForPlan(width: number, height: number, clashes: readonly ClashPlan[], top: number): Lens {
  return lensOf(width, height, clashes.map((clash) => clash.stage), top);
}

/** The lens as an SVG path, from the top point down the right side and back up the left. */
export function lensPath(lens: Lens): string {
  const { cx, cy, reach, side } = lens;
  const d = LENS.belly * reach;
  return `M${cx} ${cy - reach}C${cx + side} ${cy - d} ${cx + side} ${cy + d} ${cx} ${cy + reach}C${cx - side} ${cy + d} ${cx - side} ${cy - d} ${cx} ${cy - reach}Z`;
}

// The bed of embers where the fog bank lies: as many as a bank can take on a phone, with the lifetimes of the backdrop's embers and the
// sizes of the spotlight's own (sparks, a few points).
export const BED = {
  count: 22,
  // The bed's glow (as an ellipse like the bank's, `SPOT_FOG.feetWidth`), its opacity at the middle, and its reach in the group's width.
  glow: 0.55,
  // How high an ember climbs in a life, in card heights, over the bank's own rise.
  rise: 0.55,
  life: [1.6, 3.2],
  size: [1.2, 2.6],
  sway: 6,
  alpha: 0.9,
} as const;

/** The bed's embers: they start in a band along the cards' feet and rise past the cards' lower half; `rgb` are the stage's own ember tones. */
export function bedEmbers(at: Feet, width: number, height: number, rgb: Embers["rgb"]): Ember[] {
  const w = Math.max(width, 1);
  const h = Math.max(height, 1);
  const embers: Embers = {
    count: BED.count,
    from: { x: [at.left / w, at.right / w], y: [(at.feet - 0.06 * at.cardH) / h, (at.feet + 0.1 * at.cardH) / h] },
    rise: (BED.rise * at.cardH) / h,
    life: BED.life,
    size: BED.size,
    sway: BED.sway,
    alpha: BED.alpha,
    rgb,
  };
  return emberList(embers);
}
