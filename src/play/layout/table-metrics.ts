// The table's gaps at a UI scale, and how much of a hand card stands above the bottom edge: what every table layout (layout.ts, halves.ts) measures its rows with. Pure numbers.
import { MIN_TARGET, PEEK, type Metrics } from "./slots.ts";
import { touch } from "../../ui/ui-scale.ts";

// These are Medium's sizes; `metricsOf` multiplies them by the UI scale.
const GUTTER = 8;
const GAP = 6;
// How much of a hand card shows above the bottom edge: a share of the card, and never less than a 44 pt target plus the
// fan's drop at the ends (at a UI scale the target is `touch`, and the drop is scaled).
export const HAND_SHOW = 0.56;
const HAND_MIN = 52;
// Room for the mark between an enemy and the characters fighting it.
const MARK = 16;

/** How much of a hand card shows above the bottom edge at rest: what a mark on a hand card must stay inside (canvas/under-mark.ts, handUnder). */
export function handShown(cardH: number, scale = 1): number {
  return Math.max(touch(scale, MIN_TARGET) + (HAND_MIN - MIN_TARGET) * scale, Math.round(cardH * HAND_SHOW));
}

export function metricsOf(scale: number): Metrics {
  return { scale, gutter: GUTTER * scale, gap: GAP * scale, peek: PEEK * scale, handMin: touch(scale, MIN_TARGET) + (HAND_MIN - MIN_TARGET) * scale, mark: MARK * scale };
}
