// The combat spotlight's bed of embers on the Mordor theme (docs/design-system-table.md, Spotlight): Mordor draws no black fog, no lens and no
// rim, but an even night over the whole stage (`SPOT_FOG.flat.mordor`, spotlight/bed.native.tsx) and a bed of embers where the fog bank lies
// on the other themes. Pure geometry and numbers; spotlight/bed.native.tsx draws it.
import { emberList, type Ember, type Embers } from "../../ui/fog/embers.ts";
import type { ThemeName } from "../../ui/theme.ts";
import type { Feet } from "./fog.ts";

/** Whether the stage draws an even night and the bed of embers instead of the black fog. */
export function usesEmbers(theme: ThemeName): boolean {
  return theme === "mordor";
}

// The bed of embers where the fog bank lies: the backdrop's grains with no depth layers, so all in the middle layer (dots, streaks and cinders, each a few worklets on a phone): as many
// as a bank can take, with short lives and the spotlight's own sizes (a few points).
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
