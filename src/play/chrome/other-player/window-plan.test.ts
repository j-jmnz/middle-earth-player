import { describe, expect, it } from "vitest";

import { EDGE, keptInside, LARGE_LOOK, lookOf, nextCorner, SMALL_LOOK, startPlace, windowPlan } from "./window-plan.ts";

const ids = (word: string, count: number) => Array.from({ length: count }, (_, at) => `${word}${at}`);
const plan = (enemies: number, characters: number, over: Partial<Parameters<typeof windowPlan>[0]> = {}) => windowPlan({ enemies: ids("e", enemies), characters: ids("c", characters), room: { width: 610, height: 320 }, look: SMALL_LOOK, foot: false, s: 1, ...over });
const shown = (made: ReturnType<typeof windowPlan>) => made.rows.reduce((sum, row) => sum + row.ids.length, 0);

describe("the other player's window (issue 758)", () => {
  it("draws the enemies in the first rows and the characters after them", () => {
    const made = plan(3, 5);
    expect(made.rows.map((row) => [row.kind, row.ids.length])).toEqual([["enemies", 3], ["characters", 5]]);
    expect(made.hidden).toBe(0);
    expect(plan(0, 2).rows.map((row) => row.kind)).toEqual(["characters"]);
  });

  it("is as wide as its cards need, and never under three", () => {
    expect(plan(0, 1).width).toBe(plan(0, 3).width);
    expect(plan(0, 5).width).toBeGreaterThan(plan(0, 3).width);
    expect(plan(0, 5).width).toBe(plan(0, 8).width);
  });

  it("holds three cards in a row in a large window", () => {
    const made = plan(2, 5, { look: LARGE_LOOK, room: { width: 1300, height: 700 } });
    expect(made.rows.map((row) => row.ids.length)).toEqual([2, 3, 2]);
    expect(lookOf(true)).toBe(SMALL_LOOK);
    expect(lookOf(false)).toBe(LARGE_LOOK);
  });

  it("grows wider before it leaves a card out, and stays inside the room", () => {
    const made = plan(6, 14);
    expect(made.hidden).toBe(0);
    expect(shown(made)).toBe(20);
    expect(made.width).toBeLessThanOrEqual(610);
    expect(made.height).toBeLessThanOrEqual(320);
  });

  it("counts every card it cannot hold, in the last cell", () => {
    for (const [enemies, characters] of [[4, 30], [12, 0], [20, 20], [0, 31]] as const) {
      const made = plan(enemies, characters, { room: { width: 380, height: 254 } });
      expect(made.hidden).toBeGreaterThan(0);
      expect(shown(made) + made.hidden).toBe(enemies + characters);
      expect(made.height).toBeLessThanOrEqual(254);
      expect(made.width).toBeLessThanOrEqual(380);
    }
  });

  it("keeps the room at a larger UI scale", () => {
    const made = plan(3, 9, { s: 1.3 });
    expect(made.width).toBeLessThanOrEqual(610);
    expect(made.height).toBeLessThanOrEqual(320);
  });
});

describe("the window's place", () => {
  const bounds = { left: 0, top: 0, right: 844, bottom: 390 };
  const size = { width: 360, height: 150 };

  it("stays whole on the screen", () => {
    expect(keptInside({ x: -50, y: 900 }, size, bounds)).toEqual({ x: EDGE, y: 390 - EDGE - 150 });
    expect(keptInside({ x: 700, y: -5 }, size, bounds)).toEqual({ x: 844 - EDGE - 360, y: EDGE });
    expect(keptInside({ x: 100, y: 100 }, size, bounds)).toEqual({ x: 100, y: 100 });
  });

  it("opens beside the dock's column on a phone, and in the column where the room over the dock holds it", () => {
    const phone = startPlace(size, { bounds, barBottom: 60, column: { left: 610, bottom: 130 } });
    expect(phone.x + size.width).toBeLessThanOrEqual(610);
    expect(phone.y).toBe(60 + EDGE);
    const wide = { left: 0, top: 0, right: 1366, bottom: 768 };
    const large = { width: 340, height: 300 };
    const column = startPlace(large, { bounds: wide, barBottom: 66, column: { left: 1080, bottom: 460 } });
    expect(column.x + large.width).toBe(1366 - EDGE);
    // A tall dock leaves no room: the window stands on the table, never over the dock's buttons.
    expect(startPlace(large, { bounds: wide, barBottom: 66, column: { left: 1080, bottom: 300 } }).x + large.width).toBeLessThanOrEqual(1080);
  });

  it("goes round the four corners with each press of the grab bar", () => {
    let place = { x: 230, y: 70 };
    const seen = new Set<string>();
    for (let turn = 0; turn < 4; turn += 1) {
      place = nextCorner(place, size, bounds);
      seen.add(`${place.x},${place.y}`);
      expect(keptInside(place, size, bounds)).toEqual(place);
    }
    expect(seen.size).toBe(4);
  });
});
