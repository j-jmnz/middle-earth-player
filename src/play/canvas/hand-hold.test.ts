// A hold on a hand card with a finger that is not quite still (docs/design-system-table.md, Hold, slide and release; user request, issue #786): finger traces
// replayed through the pure decisions, on the table a phone lays out with seven cards in hand. Before `SCRUB_HOLD_MS` each platform has two limits: a move that
// reaches the drag's distance is a drag, and one past the library's own limit fails the hold (`HOLD_FAILS_PAST`). A move between the two would do nothing.
import { describe, expect, it } from "vitest";

import { cardAt, dragMinDistance, heldPick, HOLD_FAILS_PAST, pushed, pushing, pushMove, SCRUB_HOLD_MS, slide, spreadLayout, startCard, type Held, type Push } from "./hand-scrub.ts";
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
type Ends = "drag" | "nothing" | "pickedUp" | "cancelled" | number;
type Os = keyof typeof HOLD_FAILS_PAST;

// Where a drag starts: Android's pan keeps its default, the touch slop its long press fails at.
const dragAt = (os: Os) => dragMinDistance(os) ?? HOLD_FAILS_PAST[os];

// Presses hand card `card` (counted from 0) near the left of the slice it shows, plays the moves and lets go at the last: the card whose preview opens, or what
// happened instead.
function replay(card: number, moves: readonly Move[], os: Os = "ios", from = 10): Ends {
  const slot = hand[card];
  if (!slot) throw new Error("no card");
  const press = { x: slot.x + from, y: slot.y + 20 };
  expect(layout.slots[hitSlot(layout.slots, press.x, press.y)]?.id).toBe(slot.id);
  for (const move of moves.filter((one) => one.t < SCRUB_HOLD_MS)) {
    const far = Math.hypot(move.dx, move.dy);
    if (far >= dragAt(os)) return "drag";
    if (far > HOLD_FAILS_PAST[os]) return "nothing";
  }
  const first = startCard(spread, layout.slots, press.x, press.y);
  let held: Held = { x: press.x, card: first, side: 0, peak: press.x };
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
    held = slide(spread, held, at.x);
  }
  // Let go in the middle of a push, the lifted card opens.
  const released = pushing(push, last.x, last.y) ? under : heldPick(spread, held, last.x, last.y);
  expect(released).toBe(under);
  return released < 0 ? "cancelled" : released;
}

const hold = (...after: readonly [number, number][]): Move[] => [{ t: SCRUB_HOLD_MS, dx: 0, dy: 0 }, ...after.map(([dx, dy], step) => ({ t: SCRUB_HOLD_MS + 50 * (step + 1), dx, dy }))];

describe("a hold on a hand card", () => {
  it("opens the pressed card after a still hold, on every card of the hand", () => {
    expect(hand.map((_, card) => replay(card, hold()))).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it("leaves no drift before the hold where neither the hold nor the drag acts", () => {
    for (const os of ["android", "ios", "web"] as const) {
      for (let drift = 0; drift <= 20; drift += 1) {
        const ends = replay(1, [{ t: 60, dx: drift, dy: 0 }], os);
        expect(ends, `${os} ${drift} pt`).toBe(drift >= dragAt(os) ? "drag" : 1);
      }
    }
    expect([dragAt("android"), dragAt("ios"), dragAt("web")]).toEqual([8, 10, 10]);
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

  it("never lifts a card before the pressed one on a slide right, nor one after it on a slide left", () => {
    for (const card of [3, 4, 5, 6]) {
      const middle = ((hand[card + 1]?.x ?? hand[card]!.x + hand[card]!.w) - hand[card]!.x) / 2;
      for (const dx of [23, 30, 40]) {
        expect(replay(card, hold([dx, 0]), "ios", middle), `card ${card} right ${dx}`).toBeGreaterThanOrEqual(card);
        expect(replay(card, hold([-dx, 0]), "ios", middle), `card ${card} left ${dx}`).toBeLessThanOrEqual(card);
      }
    }
    // Turning back more than 22 pt ends that: the card nearest the finger lifts, whichever side it is on.
    const back = replay(5, hold([60, 0], [23, 0]));
    expect(back).toBe(cardAt(spread, hand[5]!.x + 10 + 23));
  });

  it("opens the lifted card when the finger lets go in the middle of a push", () => {
    expect(replay(2, hold([20, 0], [25, -7]))).toBe(2);
  });
});
