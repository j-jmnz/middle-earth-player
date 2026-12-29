// The gap a dragged card opens along the hand (hand-row.ts): which place the card is over, and where the other cards stand meanwhile.
import { describe, expect, it } from "vitest";

import { gapPose, handRow, NO_ROW, placeOver, placeWithGap, type HandRow } from "./hand-row.ts";
import { withMoved } from "../../store/hand-order.ts";
import type { TableLayout } from "../../layout/layout.ts";

const ids = ["a", "b", "c", "d", "e"];
const row: HandRow = { key: ids.join(), ids, places: ids.map((_, at) => ({ x: 100 + at * 40, y: 300 + Math.abs(at - 2) * 2, tilt: (at - 2) * 0.03 })), top: 260 };

describe("the place a dragged card is over", () => {
  it("is the one whose centre is nearest, and the ends past either end", () => {
    expect(placeOver(row, 100, 300)).toBe(0);
    expect(placeOver(row, 159, 300)).toBe(1);
    expect(placeOver(row, 161, 300)).toBe(2);
    expect(placeOver(row, -50, 300)).toBe(0);
    expect(placeOver(row, 900, 300)).toBe(4);
  });

  it("is none while the finger is above the hand, so a play is not read as an order", () => {
    expect(placeOver(row, 180, 259)).toBe(-1);
    expect(placeOver(NO_ROW, 180, 900)).toBe(-1);
  });
});

describe("the hand while the gap is open", () => {
  it("stands where the new order will put each card, from any place to any other", () => {
    for (let from = 0; from < ids.length; from += 1) {
      for (let to = 0; to < ids.length; to += 1) {
        const next = withMoved(ids, ids[from] ?? "", to);
        expect(ids.map((id, at) => [id, placeWithGap(at, from, to)])).toEqual(ids.map((id) => [id, next.indexOf(id)]));
      }
    }
  });

  it("moves nothing while no card is dragged, or while the gap is at the card's own place", () => {
    for (let at = 0; at < ids.length; at += 1) {
      expect(gapPose(row, at, -1, -1)).toEqual({ dx: 0, dy: 0, rot: 0 });
      expect(gapPose(row, at, 2, 2)).toEqual({ dx: 0, dy: 0, rot: 0 });
    }
  });

  it("moves a card by its place's own step, drop and tilt, part of the way while the gap is on its way", () => {
    expect(gapPose(row, 1, 0, 1)).toEqual({ dx: -40, dy: 2, rot: -0.03 });
    expect(gapPose(row, 1, 0, 0.5).dx).toBe(-20);
  });
});

describe("the row of a layout", () => {
  const slot = (id: string, x: number) => ({ id, zone: "hand", kind: "card", x, y: 280, w: 40, h: 56, tilt: 0 });
  const layout = (slots: unknown[]) => ({ slots, zones: { hand: { x: 0, y: 270, w: 400, h: 60 } }, scale: 1 }) as unknown as TableLayout;

  it("reads the hand's cards in the order drawn", () => {
    expect(handRow(layout([slot("a", 10), { ...slot("p", 90), zone: "play" }, slot("b", 60)]))).toMatchObject({ key: "a,b", places: [{ x: 30, y: 308 }, { x: 80, y: 308 }], top: 258 });
  });

  it("has none for a hand of one card", () => {
    expect(handRow(layout([slot("a", 10)]))).toBe(NO_ROW);
  });
});
