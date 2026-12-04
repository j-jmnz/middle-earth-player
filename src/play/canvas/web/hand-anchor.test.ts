// The risen hand over the resting hand on the web and the desktop (hand-anchor.ts, docs/design-system-table.md, Pointer and keys), read on the layout layout.ts really
// makes: a pointer on any resting card is inside the risen hand on the next move, at every canvas width and hand length, and the spread stays inside the hand's room.
import { describe, expect, it } from "vitest";

import { anchorShift, anchorSpread, shiftSpread } from "./hand-anchor.ts";
import { hoverCard, risenCardAt } from "../hand-hover.ts";
import { spreadLayout, type Spread } from "../hand-scrub.ts";
import { restingHand, restingPoints } from "../../../../test/harness/hand-layout.ts";
import type { TableLayout } from "../../layout/layout.ts";

const WIDTHS = [844, 1280, 1920, 2560, 3440] as const;
const COUNTS = [1, 3, 7, 12] as const;
const laid = (count: number, width: number): TableLayout => restingHand(count, width);

describe("the risen hand over the resting hand", () => {
  for (const width of WIDTHS) {
    for (const count of COUNTS) {
      it(`holds a pointer on any resting card inside the risen hand: ${count} cards at ${width} pt`, () => {
        const layout = laid(count, width);
        const canvas = { width: layout.width, height: layout.height, bottom: 0 };
        const risen: Spread = anchorSpread(spreadLayout(layout, canvas), layout);
        const hand = layout.slots.filter((slot) => slot.zone === "hand" && slot.kind === "card");
        expect(hand).toHaveLength(count);
        for (const slot of hand) {
          const points = restingPoints(layout, slot);
          expect(points.length, `${slot.id} has a free point`).toBeGreaterThan(0);
          for (const { x, y } of points) {
            // The hover opens on the resting hand, and the next move finds the pointer inside the risen hand it opened.
            const first = hoverCard(risen, layout.slots, x, y, false);
            expect(first, `${slot.id} opens the hand at ${x},${y}`).toBeGreaterThanOrEqual(0);
            expect(risenCardAt(risen, x, y, first), `${slot.id} stays inside the risen hand at ${x},${y}`).toBeGreaterThanOrEqual(0);
          }
        }
        // The spread stays inside the canvas's room and over the hand's zone, never under the command column (outside the layout's width).
        const zone = layout.zones.hand;
        expect(risen.left).toBeGreaterThanOrEqual(Math.min(zone.x, risen.room.left) - 1e-6);
        expect(risen.right).toBeLessThanOrEqual(Math.max(zone.x + zone.w, risen.room.right) + 1e-6);
        expect(risen.right).toBeLessThanOrEqual(layout.width - risen.room.left + 1e-6);
      });
    }
  }

  it("is the centred spread moved sideways: heights, sizes and the strip stay", () => {
    const layout = laid(3, 2560);
    const canvas = { width: layout.width, height: layout.height, bottom: 0 };
    const centred = spreadLayout(layout, canvas);
    const shift = anchorShift(centred, layout);
    const moved = shiftSpread(centred, shift);
    expect(shift).toBeLessThan(0);
    expect(moved.slots.map((slot) => [slot.y, slot.w, slot.h, slot.tilt])).toEqual(centred.slots.map((slot) => [slot.y, slot.w, slot.h, slot.tilt]));
    expect(moved.centers).toEqual(moved.slots.map((slot) => slot.x + slot.w / 2));
    expect(moved.strip).toBe(centred.strip);
    expect(shiftSpread(centred, 0)).toBe(centred);
  });

  it("centres a spread wider than the hand's zone, and moves nothing for an empty hand", () => {
    const layout = laid(12, 844);
    const canvas = { width: layout.width, height: layout.height, bottom: 0 };
    const spread = spreadLayout(layout, canvas);
    expect(Math.abs(anchorShift(spread, layout))).toBeLessThan(8);
    expect(anchorShift({ ...spread, slots: [] }, layout)).toBe(0);
  });
});
