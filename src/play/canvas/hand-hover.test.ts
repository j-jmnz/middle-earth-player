// The mouse over the hand and the wheel (docs/design-system-table.md, Pointer and keys): which card the pointer lifts, and how far the wheel steps it. The layout is the
// one layout.ts makes for a hand (test/harness/web/hand-layout.ts) and the spread the web draws (hand-anchor.ts).
import { describe, expect, it } from "vitest";

import { anchorSpread, restingStrip } from "./web/hand-anchor.ts";
import { GRAB_STEP, grabPoint, hoverCard, HOLD_MARGIN, liftedRect, nearRisenCard, risenCardAt, stepCard, WHEEL_STEP, wheelAdvance, wheelPixels, wheelSteps } from "./hand-hover.ts";
import { spreadLayout, type Spread } from "./hand-scrub.ts";
import { restingHand } from "../../../test/harness/web/hand-layout.ts";
import { hitSlot } from "../layout/hits.ts";
import type { CardSlot, Rect } from "../layout/layout.ts";

const handLayout = (count: number) => restingHand(count, 1280, 640);

const CANVAS = { width: 1280, height: 640, bottom: 0 };
const layout = handLayout(5);
const spread: Spread = restingStrip(anchorSpread(spreadLayout(layout, CANVAS), layout), layout);
const hand = layout.slots.filter((slot) => slot.zone === "hand" && slot.kind === "card");
const first = hand[0] as CardSlot;
const last = hand[4] as CardSlot;
// A point of the card's visible top, which the resting hand's hit test gives to that card.
const topOf = (slot: CardSlot) => ({ x: slot.x + slot.w / 2, y: slot.y + 8 });

describe("hoverCard", () => {
  it("opens the hand for a pointer on a hand card and lifts that card", () => {
    expect(hoverCard(spread, layout.slots, topOf(first).x, topOf(first).y, false)).toBe(0);
    expect(hoverCard(spread, layout.slots, topOf(last).x, topOf(last).y, false)).toBe(4);
  });

  it("does not open the hand for a pointer over the table", () => {
    expect(hoverCard(spread, layout.slots, CANVAS.width / 2, 40, false)).toBe(-1);
  });

  it("opens on the resting card under the pointer, and between two cards on the nearest one", () => {
    const second = hand[1] as CardSlot;
    const x = (first.x + first.w + second.x) / 2;
    const nearest = [first, second].reduce((best, card) => (Math.abs(card.x + card.w / 2 - x) < Math.abs(best.x + best.w / 2 - x) ? card : best));
    expect(hoverCard(spread, layout.slots, x, first.y + 4, false)).toBe(hand.indexOf(nearest));
  });

  it("keeps an open hand open on the lifted card where it stands in the hand's zone", () => {
    const risen = liftedRect(spread, 2) as Rect;
    const top = spread.strip.y;
    expect(risen.y + risen.h).toBeGreaterThan(top + 4);
    expect(hoverCard(spread, layout.slots, risen.x + risen.w / 2, top + 3, true, 2)).toBe(2);
  });

  it("keeps the lifted card while the pointer stays on it and lifts the card under the pointer once it leaves", () => {
    const risen = liftedRect(spread, 2) as Rect;
    const top = spread.strip.y;
    // A few pixels toward the neighbour, still on the lifted card, which is wider than a slot.
    expect(hoverCard(spread, layout.slots, risen.x + risen.w - 2, risen.y + risen.h - 3, true, 2)).toBe(2);
    const next = spread.slots[3] as Rect;
    expect(hoverCard(spread, layout.slots, next.x + next.w - 1, Math.max(top + 1, next.y + next.h - 1), true, 2)).toBe(3);
  });

  it("keeps the lifted card under a pointer on its upper part, above the hand's zone", () => {
    const risen = liftedRect(spread, 2) as Rect;
    expect(risen.y + 3).toBeLessThan(spread.strip.y);
    expect(hoverCard(spread, layout.slots, risen.x + risen.w / 2, risen.y + 3, true, 2)).toBe(2);
    expect(hoverCard(spread, layout.slots, risen.x + risen.w / 2, spread.strip.y - 1, true, 2)).toBe(2);
  });

  it("lifts another spread card under a pointer on its upper part, above the hand's zone", () => {
    const end = spread.slots[4] as Rect;
    const y = end.y + end.h * 0.15;
    expect(y).toBeLessThan(spread.strip.y);
    expect(hoverCard(spread, layout.slots, end.x + end.w * 0.8, y, true, 0)).toBe(4);
  });

  it("does not open a resting hand for a pointer where its risen cards would stand", () => {
    const risen = liftedRect(spread, 2) as Rect;
    expect(hoverCard(spread, layout.slots, risen.x + risen.w / 2, risen.y + 3, false)).toBe(-1);
  });

  it("closes an open hand as soon as the pointer is above the spread or past its ends", () => {
    expect(hoverCard(spread, layout.slots, CANVAS.width / 2, 10, true, 2)).toBe(-1);
    expect(hoverCard(spread, layout.slots, CANVAS.width / 2, spread.top - 4, true, -1)).toBe(-1);
    expect(hoverCard(spread, layout.slots, spread.strip.x - 30, CANVAS.height - 5, true, 0)).toBe(-1);
    expect(hoverCard(spread, layout.slots, Math.max(spread.strip.x + spread.strip.w, spread.right) + 3 * spread.slots[0]!.w * spread.room.lift, CANVAS.height - 5, true, 4)).toBe(-1);
    expect(hoverCard(spread, [], 0, CANVAS.height - 5, true)).toBe(-1);
  });

  it("answers the drawn card under a pointer in the gap between two and the foot of the strip", () => {
    const a = spread.slots[1] as Rect;
    const b = spread.slots[2] as Rect;
    expect(risenCardAt(spread, (a.x + a.w + b.x) / 2, spread.strip.y + 8, -1)).toBeGreaterThanOrEqual(0);
    expect(risenCardAt(spread, a.x + a.w / 2, CANVAS.height - 1, -1)).toBeGreaterThanOrEqual(0);
  });
});

describe("nearRisenCard", () => {
  const lifted = liftedRect(spread, 2) as Rect;
  const x = lifted.x + lifted.w / 2;

  it("holds within the margin of a risen card, at the UI scale, and not past it", () => {
    expect(risenCardAt(spread, x, lifted.y - HOLD_MARGIN + 1, 2)).toBe(-1);
    expect(nearRisenCard(spread, x, lifted.y - HOLD_MARGIN + 1, 2)).toBe(true);
    expect(nearRisenCard(spread, x, lifted.y - HOLD_MARGIN - 1, 2)).toBe(false);
    expect(nearRisenCard(spread, x, lifted.y - HOLD_MARGIN - 1, 2, 1.25)).toBe(true);
  });

  it("is not a row of the table above every card", () => {
    expect(nearRisenCard(spread, CANVAS.width / 2, 10, 2)).toBe(false);
  });
});

describe("grabPoint", () => {
  it("is a point the phone's own hit test gives that card, for each card of an overlapping hand", () => {
    const crowded = handLayout(9);
    for (const slot of crowded.slots.filter((card) => card.zone === "hand")) {
      const at = grabPoint(crowded.slots, slot.id);
      expect(at, slot.id).not.toBeNull();
      expect(crowded.slots[hitSlot(crowded.slots, at?.x ?? 0, at?.y ?? 0)]?.id).toBe(slot.id);
      expect(crowded.slots[hitSlot(crowded.slots, at?.x ?? 0, (at?.y ?? 0) + GRAB_STEP)]?.id).toBe(slot.id);
    }
  });

  it("is null for a card that is not in the layout", () => {
    expect(grabPoint(layout.slots, "nobody")).toBeNull();
  });
});

describe("the wheel", () => {
  it("is one step a mouse notch and sums a trackpad's small deltas", () => {
    expect(wheelSteps(100)).toEqual({ steps: 1, rest: 100 - WHEEL_STEP });
    expect(wheelSteps(-100)).toEqual({ steps: -1, rest: -100 + WHEEL_STEP });
    let total = 0;
    let steps = 0;
    for (let i = 0; i < 10; i++) {
      const next = wheelSteps(total + 12);
      steps += next.steps;
      total = next.rest;
    }
    expect(steps).toBe(2);
  });

  it("is exactly one step for a mouse notch and never carries a remainder into the next", () => {
    let rest = 0;
    const steps: number[] = [];
    for (let i = 0; i < 3; i++) {
      const next = wheelAdvance(rest, 100, 0);
      steps.push(next.steps);
      rest = next.rest;
    }
    expect(steps).toEqual([1, 1, 1]);
    expect(rest).toBe(0);
    expect(wheelAdvance(30, -100, 0)).toEqual({ steps: -1, rest: 0 });
    expect(wheelAdvance(0, 3, 1)).toEqual({ steps: 1, rest: 0 });
    expect(wheelAdvance(10, -1, 2)).toEqual({ steps: -1, rest: 0 });
  });

  it("adds up a trackpad's small deltas", () => {
    let rest = 0;
    let steps = 0;
    for (let i = 0; i < 10; i++) {
      const next = wheelAdvance(rest, 12, 0);
      steps += next.steps;
      rest = next.rest;
    }
    expect(steps).toBe(2);
  });

  it("reads a line and a page delta in pixels", () => {
    expect(wheelPixels(3, 1)).toBe(48);
    expect(wheelPixels(-1, 2)).toBe(-WHEEL_STEP);
    expect(wheelPixels(100, 0)).toBe(100);
  });

  it("steps the lifted card and stops at the hand's ends", () => {
    expect(stepCard(2, 5, 1)).toBe(3);
    expect(stepCard(4, 5, 1)).toBe(4);
    expect(stepCard(0, 5, -2)).toBe(0);
    expect(stepCard(-1, 5, 1)).toBe(0);
    expect(stepCard(0, 0, 1)).toBe(-1);
  });
});
