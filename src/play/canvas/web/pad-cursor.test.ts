// The gamepad's cursor over a layout's slots (pad-cursor.ts).
import { describe, expect, it } from "vitest";

import type { CardSlot } from "../../layout/layout.ts";
import { cursorFor, cursorSpots, HAND_SPOT, reachOf } from "./pad-cursor.ts";

const slot = (id: string, over: Partial<CardSlot> = {}): CardSlot => ({ id, code: id, zone: "stagingArea", kind: "card", x: 0, y: 0, w: 60, h: 84, exhausted: false, faceDown: false, landscape: false, resources: 0, damage: 0, progress: 0, tilt: 0, count: 0, committed: false, ...over }) as CardSlot;
const NONE: ReadonlySet<string> = new Set();

describe("cursorSpots", () => {
  const slots = [slot("orc"), slot("troll", { x: 80 }), slot("pile:discard", { kind: "pile", x: 160, count: 3 }), slot("h1", { zone: "hand", y: 200 }), slot("h2", { zone: "hand", x: 40, y: 200 })];

  it("holds each card and pile, and the hand as one place around its cards", () => {
    const spots = cursorSpots(slots, NONE);
    expect(spots.map((spot) => spot.id)).toEqual(["orc", "troll", "pile:discard", HAND_SPOT]);
    expect(spots.at(-1)?.rect).toEqual({ x: 0, y: 200, w: 100, h: 84 });
  });

  it("puts what glows first", () => {
    expect(cursorSpots(slots, new Set(["troll"]))[0]?.id).toBe("troll");
  });

  it("leaves out a facedown card that opens nothing, unless it glows", () => {
    const back = [slot("back", { faceDown: true })];
    expect(cursorSpots(back, NONE)).toEqual([]);
    expect(cursorSpots(back, new Set(["back"]))).toHaveLength(1);
  });

  it("stands on an attachment's peek, where a click finds it, not on the host over it", () => {
    const held = [slot("sword", { kind: "attachment", y: 12, bandPeek: 12 }), slot("hero")];
    const rect = reachOf(held, 0);
    expect(rect).not.toBeNull();
    expect(rect!.y + rect!.h / 2).toBeGreaterThan(84);
    expect(cursorSpots(held, NONE).map((spot) => spot.id)).toEqual(["sword", "hero"]);
  });
});

describe("cursorFor", () => {
  const spots = cursorSpots([slot("a"), slot("b", { x: 80 }), slot("c", { x: 160 })], new Set(["b"]));

  it("goes to the first card a new question lights", () => {
    expect(cursorFor("a", spots, new Set(["b"]))).toBe("b");
  });

  it("stays on a card that glows, and where none on the table does", () => {
    expect(cursorFor("b", spots, new Set(["b", "c"]))).toBe("b");
    expect(cursorFor("a", spots, new Set(["in-hand"]))).toBe("a");
  });
});
