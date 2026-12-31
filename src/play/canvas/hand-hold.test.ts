// A hold on a hand card with a finger that is not quite still (docs/design-system-table.md, Hold, slide and release; user request, issue #786): finger traces
// replayed through the pure decisions, on the table a phone lays out with seven cards in hand. The gestures' own thresholds (hand-gestures.native.ts) are the
// constants here: a move past `HOLD_DRIFT` before `SCRUB_HOLD_MS` is a drag, and a shorter one holds.
import { describe, expect, it } from "vitest";

import { heldPick, HOLD_DRIFT, NOT_HELD, pushed, pushing, pushMove, SCRUB_HOLD_MS, slidOff, spreadLayout, startCard, type Held, type Push } from "./hand-scrub.ts";
import { crowdedTable } from "../layout/crowded-table.ts";
import { hitSlot } from "../layout/hits.ts";
import { tableLayout } from "../layout/layout.ts";

// A phone held sideways (844 by 390) leaves the canvas this.
const CANVAS = { width: 591, height: 338, bottom: 0 };
const { views, piles } = crowdedTable(7);
const layout = tableLayout(CANVAS.width, CANVAS.height, views, piles);
const spread = spreadLayout(layout, CANVAS);
const hand = layout.slots.filter((slot) => slot.zone === "hand" && slot.kind === "card");

/** A move of the finger from where it came down: `t` ms after the press. */
type Move = { t: number; dx: number; dy: number };
type Ends = "drag" | "pickedUp" | "cancelled" | number;

// Presses hand card `card` (counted from 0) near the left of the slice it shows, plays the moves and lets go at the last: the card whose preview opens, or what
// happened instead.
function replay(card: number, moves: readonly Move[]): Ends {
  const slot = hand[card];
  if (!slot) throw new Error("no card");
  const press = { x: slot.x + 10, y: slot.y + 20 };
  expect(layout.slots[hitSlot(layout.slots, press.x, press.y)]?.id).toBe(slot.id);
  if (moves.some((move) => move.t < SCRUB_HOLD_MS && Math.hypot(move.dx, move.dy) > HOLD_DRIFT)) return "drag";
  const first = startCard(spread, layout.slots, press.x, press.y);
  let held: Held = { x: press.x, card: first };
  let push: Push = press;
  let under = first;
  let last = press;
  for (const move of moves) {
    const at = { x: press.x + move.dx, y: press.y + move.dy };
    last = at;
    if (move.t < SCRUB_HOLD_MS) continue;
    push = pushMove(push, at.x, at.y);
    if (pushed(push, spread, at.x, at.y)) return "pickedUp";
    if (pushing(push, at.x, at.y)) continue;
    under = heldPick(spread, held, at.x, at.y);
    if (slidOff(spread, held, at.x)) held = NOT_HELD;
  }
  const released = heldPick(spread, held, last.x, last.y);
  // What lifts is what opens, unless the finger let go in the middle of a push.
  if (!pushing(push, last.x, last.y)) expect(released).toBe(under);
  return released < 0 ? "cancelled" : released;
}

const hold = (...after: readonly [number, number][]): Move[] => [{ t: SCRUB_HOLD_MS, dx: 0, dy: 0 }, ...after.map(([dx, dy], step) => ({ t: SCRUB_HOLD_MS + 50 * (step + 1), dx, dy }))];

describe("a hold on a hand card", () => {
  it("opens the pressed card after a still hold, on every card of the hand", () => {
    expect(hand.map((_, card) => replay(card, hold()))).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it("stays a hold through a drift of up to 10 pt in the first 150 ms", () => {
    for (const drift of [2, 4, 6, 8, 10]) {
      expect(replay(1, [{ t: 60, dx: drift, dy: 0 }]), `${drift} pt sideways`).toBe(1);
      expect(replay(1, [{ t: 60, dx: 0, dy: -drift }]), `${drift} pt up`).toBe(1);
    }
    expect(replay(1, [{ t: 60, dx: 11, dy: 0 }])).toBe("drag");
  });

  it("keeps the pressed card through a drift of up to 20 pt after the hold", () => {
    for (const drift of [4, 8, 12, 16, 20]) {
      expect(replay(1, hold([drift, 0])), `${drift} pt right`).toBe(1);
      expect(replay(1, hold([-drift, 0])), `${drift} pt left`).toBe(1);
    }
  });

  it("keeps it through a short drift up, and a longer one is the push that picks the card up", () => {
    for (const drift of [4, 8, 12]) expect(replay(1, hold([0, -drift])), `${drift} pt up`).toBe(1);
    for (const drift of [16, 20]) expect(replay(1, hold([0, -drift])), `${drift} pt up`).toBe("pickedUp");
  });

  it("still drags, slides and pushes", () => {
    expect(replay(1, [{ t: 40, dx: 30, dy: -20 }, { t: 100, dx: 60, dy: -120 }])).toBe("drag");
    // A slide to the right goes on from the pressed card to the card under the finger, here the last.
    const slid = replay(1, hold([40, 0], [150, 0], [300, 0], [spread.centers[6]! - (hand[1]!.x + 10), 0]));
    expect(slid).toBe(6);
    // Once the finger has left, coming back reads the nearest card again, as a slide always did.
    expect(replay(5, hold([100, 0], [0, 0]))).not.toBe("cancelled");
    expect(replay(1, hold([3, -20], [5, -60]))).toBe("pickedUp");
  });
});
