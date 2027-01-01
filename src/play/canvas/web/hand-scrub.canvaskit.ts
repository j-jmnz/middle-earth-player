// The web and the desktop's hand scrub geometry: the phone's (hand-scrub.ts, which this file re-exports as it is without the file extension, so the phone's bundle never sees
// this file) with one change, `spreadLayout`: the risen hand stands over the resting hand, not on the canvas's middle (hand-anchor.ts). Every importer on the web, the finger's
// scrub among them, then reads and draws the same spread.
import { anchorSpread } from "./hand-anchor.ts";
import { spreadLayout as centred, type Spread } from "../hand-scrub";
import type { TableLayout } from "../../layout/layout.ts";

// Every other name is the phone's own (scripts/checks/variant-exports.test.ts holds the list to the phone's).
export { cancelled, cardAt, dragMinDistance, fanTilts, handSlots, heldPick, HOLD_DRIFT, HOLD_FAILS_PAST, NO_SPREAD, NOT_HELD, pick, pushed, pushing, pushMove, SCRUB_HOLD_MS, SCRUB_PUSH, SCRUB_SLOP, slide, startCard, startsScrub, ticksOn } from "../hand-scrub";
export type { Held, Push, Spread, SpreadSlot } from "../hand-scrub";

export function spreadLayout(layout: TableLayout, canvas: { width: number; height: number; bottom: number }): Spread {
  return anchorSpread(centred(layout, canvas), layout);
}
