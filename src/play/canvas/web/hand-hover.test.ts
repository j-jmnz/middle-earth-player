// The mouse over the hand and the wheel (docs/design-system-table.md, Pointer and keys): which card the pointer lifts, where it stands lifted, and how far the wheel steps
// it. The layout is the one layout.ts makes for a hand (test/harness/web/hand-layout.ts).
import { describe, expect, it } from "vitest";

import { GRAB_STEP, grabPoint, hoverCard, mouseHand, movedStep, raisedCard, RISE, onHandCard, pointedCard, restingCardAt, stepCard, steppedFrom, stepHolds, WHEEL_STEP, wheelAdvance, wheelPixels, wheelSteps } from "./hand-hover.ts";
import { restingHand, restingPoints } from "../../../../test/harness/web/hand-layout.ts";
import { followHand } from "./hand-pointer.ts";
import { hitSlot } from "../../layout/hits.ts";
import type { CardSlot, Rect, TableLayout } from "../../layout/layout.ts";

const handLayout = (count: number) => restingHand(count, 1280, 640);
const handOf = (layout: TableLayout) => mouseHand(layout, { width: layout.width, height: layout.height, bottom: 0 });
const cardsOf = (layout: TableLayout) => layout.slots.filter((slot) => slot.zone === "hand" && slot.kind === "card") as CardSlot[];

const layout = handLayout(5);
const hand = handOf(layout);
const cards = cardsOf(layout);

describe("where a card stands lifted", () => {
  for (const [count, width, height] of [[1, 844, 390], [7, 1280, 720], [12, 1280, 720], [5, 2560, 1080]] as const) {
    it(`is upright at its resting x and size, whole above the bottom edge: ${count} cards at ${width} by ${height}`, () => {
      const table = restingHand(count, width, height);
      const places = handOf(table).places;
      cardsOf(table).forEach((card, at) => {
        const place = places[at] as Rect;
        expect([place.w, place.h]).toEqual([card.w, card.h]);
        expect(place.y + place.h).toBeLessThanOrEqual(height);
        expect(place.y).toBeGreaterThanOrEqual(0);
        expect(place.x).toBeGreaterThanOrEqual(0);
        expect(place.x + place.w).toBeLessThanOrEqual(width);
        // Held inside the canvas's edge only: an end card aside, it does not move sideways.
        if (card.x >= 8 && card.x + card.w <= width - 8) expect(place.x).toBe(card.x);
      });
    });
  }

  it.each([
    [1920, 1080],
    [2560, 1440],
  ])("rises every card at least RISE above where it rests, a hand that rests whole included: %i by %i", (width, height) => {
    for (const scale of [1, 1.15, 1.3, 1.5]) {
      for (const count of [1, 4, 5, 9]) {
        const table = restingHand(count, width, height, null, scale);
        const places = handOf(table).places;
        cardsOf(table).forEach((card, at) => expect(card.y - (places[at] as Rect).y, `${count} at ${scale}, card ${at}`).toBeGreaterThanOrEqual(RISE * scale - 1e-6));
      }
    }
  });

  it("knows the raised card, and only it, on short and tall canvases", () => {
    for (const [width, height] of [[844, 390], [1280, 720], [1920, 1080], [2560, 1440]] as const) {
      for (const count of [1, 2, 5, 8]) {
        for (let up = -1; up < count; up += 1) {
          const resting = cardsOf(restingHand(count, width, height));
          const table = restingHand(count, width, height, up < 0 ? null : (resting[up]?.id ?? null));
          cardsOf(table).forEach((card, at) => {
            // A middle card raised to where it rests looks the same either way.
            if (at === up && card.y === resting[at]?.y && card.tilt === resting[at]?.tilt) return;
            expect(raisedCard(card, at, count, table.zones.hand), `${count} at ${width}x${height}, raised ${up}, card ${at}`).toBe(at === up);
          });
        }
      }
    }
  });

  it("is where the table raised the card to be played already, which stays", () => {
    const table = restingHand(5, 1280, 640, cards[2]?.id ?? null);
    const raised = cardsOf(table)[2] as CardSlot;
    expect(handOf(table).places[2]).toEqual({ x: raised.x, y: raised.y, w: raised.w, h: raised.h });
  });
});

describe("hoverCard", () => {
  it("lifts the resting card under the pointer, and nothing over the table's rows", () => {
    cards.forEach((card, at) => {
      for (const { x, y } of restingPoints(layout, card)) expect(hoverCard(hand, x, y)).toBe(at);
    });
    expect(hoverCard(hand, layout.width / 2, 40)).toBe(-1);
  });

  it("between two cards lifts the nearest one, and nothing on the strip beside a short hand", () => {
    const [first, second] = cards as [CardSlot, CardSlot];
    const x = (first.x + first.w + second.x) / 2;
    const nearest = [first, second].reduce((best, card) => (Math.abs(card.x + card.w / 2 - x) < Math.abs(best.x + best.w / 2 - x) ? card : best));
    expect(hoverCard(hand, x, layout.zones.hand.y + layout.zones.hand.h - 1)).toBe(cards.indexOf(nearest));
    const last = cards.at(-1) as CardSlot;
    expect(hoverCard(hand, last.x + last.w + 60, layout.height - 3)).toBe(-1);
  });

  it("keeps the lifted card on its own rectangle above the hand's zone, and nothing else there", () => {
    const place = hand.places[2] as Rect;
    expect(place.y + 3).toBeLessThan(hand.zone.y);
    expect(hoverCard(hand, place.x + place.w / 2, place.y + 3, 2)).toBe(2);
    expect(hoverCard(hand, place.x + place.w / 2, place.y - 3, 2)).toBe(-1);
    expect(hoverCard(hand, place.x + place.w / 2, place.y + 3)).toBe(-1);
  });

  it("in the zone gives the pointer to the card resting there, the lifted card's rectangle over it or not", () => {
    const next = cards[3] as CardSlot;
    const { x, y } = restingPoints(layout, next)[1] as { x: number; y: number };
    expect(hoverCard(hand, x, y, 2)).toBe(3);
  });

  it("does not flip the lift for a few pixels past a slice's border", () => {
    const y = hand.zone.y + 14;
    const from = (restingPoints(layout, cards[2] as CardSlot)[0] as { x: number }).x;
    let border = from;
    while (restingCardAt(hand, border, y) === 2) border += 0.5;
    expect(restingCardAt(hand, border, y)).toBe(3);
    expect(hoverCard(hand, border + hand.slack - 1, y, 2)).toBe(2);
    expect(hoverCard(hand, border + hand.slack + 1, y, 2)).toBe(3);
    expect(hoverCard(hand, border - 1, y, 3)).toBe(3);
  });

  // The card under a pointer must not depend on what lifting it draws, or the hand flickers.
  it.each([
    [1, 1280, 720],
    [3, 1280, 720],
    [7, 1920, 1080],
    [12, 1280, 720],
    [6, 2560, 1080],
    [5, 844, 390],
  ])("holds every point that lifts a card: %i cards at %i by %i", (count, width, height) => {
    const table = restingHand(count, width, height);
    const mouse = handOf(table);
    let lifted = 0;
    for (let y = height - 1; y > 0.4 * height; y -= 3) {
      for (let x = 0; x < width; x += 3) {
        for (let before = -1; before < count; before += 1) {
          const card = hoverCard(mouse, x, y, before);
          if (card < 0) continue;
          lifted += 1;
          const again = hoverCard(mouse, x, y, card);
          if (again !== card) expect.fail(`${x},${y} from ${before}: ${card} then ${again}`);
        }
      }
    }
    expect(lifted).toBeGreaterThan(100);
  });
});

describe("the lift after the hand's cards change", () => {
  // The last of five was clicked and left the hand: the nearest place is the new last card, and the pointer is on none.
  const after = handOf(restingHand(4, 1920, 1080));
  const gone = (cardsOf(restingHand(5, 1920, 1080))[4] as CardSlot).x;
  const at = { x: gone + 60, y: 1077 };

  it("lowers when the pointer is on no card, and follows it to the card under it", () => {
    expect(followHand({ hand: after, at, index: 3, keyed: false })).toBe(-1);
    const on = restingPoints(restingHand(4, 1920, 1080), cardsOf(restingHand(4, 1920, 1080))[1] as CardSlot)[0] as { x: number; y: number };
    expect(followHand({ hand: after, at: on, index: 3, keyed: false })).toBe(1);
  });

  it("leaves a key's lift, no lift and an unknown pointer alone", () => {
    expect(followHand({ hand: after, at, index: 3, keyed: true })).toBeNull();
    expect(followHand({ hand: after, at, index: -1, keyed: false })).toBeNull();
    expect(followHand({ hand: after, at: null, index: 3, keyed: false })).toBeNull();
  });
});

describe("a wheel or key step", () => {
  const { x, y } = restingPoints(layout, cards[1] as CardSlot)[0] as { x: number; y: number };

  it("keeps the card stepped to while the still pointer stays on the card stepped from", () => {
    const step = steppedFrom(hand, x, y, 1);
    expect(step).not.toBeNull();
    if (!step) return;
    expect(pointedCard(hand, step, x + 1, y, 2)).toBe(2);
    const place = hand.places[1] as Rect;
    expect(pointedCard(hand, step, place.x + place.w / 2, place.y + 2, 2)).toBe(2);
  });

  it("ends once the pointer is on another card's slice or past the rectangle stepped from", () => {
    const step = steppedFrom(hand, x, y, 1);
    if (!step) throw new Error("no step");
    const other = restingPoints(layout, cards[3] as CardSlot)[0] as { x: number; y: number };
    expect(stepHolds(step, hand, other.x, other.y)).toBe(false);
    expect(stepHolds(step, hand, x, 10)).toBe(false);
    expect(pointedCard(hand, step, other.x, other.y, 2)).toBe(3);
  });

  it("keeps the card a key moves along the hand lifted under a still pointer, move after move", () => {
    const first = movedStep(null, hand, { x, y }, 1);
    expect(first).not.toBeNull();
    expect(pointedCard(hand, first, x + 1, y, 2)).toBe(2);
    const second = movedStep(first, hand, { x, y }, 2);
    expect(second).toBe(first);
    expect(pointedCard(hand, second, x + 1, y, 3)).toBe(3);
    expect(movedStep(null, hand, null, 1)).toBeNull();
  });

  it("leaves nothing for a pointer on neither a card nor the lifted one", () => {
    expect(steppedFrom(hand, 5, 5, 1)).toBeNull();
  });
});

describe("onHandCard", () => {
  it("takes a press's slip as its click on the lifted card and on the card's resting place", () => {
    const place = hand.places[2] as Rect;
    expect(onHandCard(hand, 2, 2, place.x + 4, place.y + 4)).toBe(true);
    const rest = restingPoints(layout, cards[2] as CardSlot)[0] as { x: number; y: number };
    expect(onHandCard(hand, 2, 2, rest.x, rest.y)).toBe(true);
    expect(onHandCard(hand, 2, 2, place.x + 4, place.y - 30)).toBe(false);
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
