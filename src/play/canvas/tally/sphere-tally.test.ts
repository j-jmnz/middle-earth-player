// Sphere totals: which resources it sums and where it stands (sphere-tally.ts).
import { describe, expect, it } from "vitest";

import type { CardSlot } from "../../layout/layout.ts";
import { sphereTotals, tallyBox, tallyRow } from "./sphere-tally.ts";

const slot = (code: string, resources: number, more: Partial<CardSlot> = {}): CardSlot => ({ id: code, code, zone: "play", kind: "card", faceDown: false, resources, damage: 0, progress: 0, exhausted: false, x: 0, y: 0, w: 60, h: 84, ...more }) as unknown as CardSlot;
const SPHERES: Record<string, string> = { thurindir: "lore", beregond: "tactics", eowyn: "spirit", aragorn: "leadership", gimli: "tactics", lantern: "lore" };
const sphereOf = (code: string) => SPHERES[code] ?? null;

describe("sphereTotals", () => {
  it("sums the play area's resources by sphere, in the core set's order, and leaves out a sphere with none", () => {
    const slots = [slot("thurindir", 2), slot("beregond", 6), slot("gimli", 1), slot("eowyn", 0), slot("aragorn", 3)];
    expect(sphereTotals(slots, sphereOf)).toEqual([
      { sphere: "leadership", glyph: "leadership", resources: 3 },
      { sphere: "tactics", glyph: "tactics", resources: 7 },
      { sphere: "lore", glyph: "lore", resources: 2 },
    ]);
  });

  it("counts only faceup cards in the play area, not the hand, an attachment or a card with no sphere", () => {
    const slots = [slot("thurindir", 2, { zone: "hand" }), slot("beregond", 6, { faceDown: true }), slot("lantern", 1, { kind: "attachment" }), slot("woods", 4)];
    expect(sphereTotals(slots, sphereOf)).toEqual([]);
  });
});

describe("tallyBox", () => {
  const deck = { x: 10, y: 120, w: 40, h: 56 };
  const discard = { x: 56, y: 120, w: 40, h: 56 };

  it("runs from the deck to short of the discard pile's corner disc, centred in the room above them, at most 16 pt tall", () => {
    expect(tallyBox(deck, discard, 96, 1)).toEqual({ x: 10, y: 100, w: 74, h: 16 });
    expect(tallyBox(deck, discard, 108, 1)).toEqual({ x: 10, y: 108, w: 74, h: 12 });
  });

  it("is not drawn while an encounter card attached to the deck peeks out in that room (Iron Shackles, 01105:A:1)", () => {
    expect(tallyBox(deck, discard, 96, 1, true)).toBeNull();
  });

  it("is not drawn when the room is under 10 pt at the scale, so it never covers a pile", () => {
    expect(tallyBox(deck, discard, 111, 1)).toBeNull();
    expect(tallyBox(deck, discard, 108, 1.5)).toBeNull();
  });
});

describe("tallyRow", () => {
  const box = { x: 0, y: 0, w: 100, h: 16 };

  it("centres a row that fits, at full size", () => {
    expect(tallyRow([20, 20], box, 8, 2)).toEqual({ lefts: [26, 54], scale: 1 });
  });

  it("shrinks a row wider than the strip from its left end, so it ends inside the strip", () => {
    const { lefts, scale } = tallyRow([30, 30, 30, 30], box, 8, 2);
    expect(lefts[0]).toBe(2);
    expect(scale).toBeLessThan(1);
    // The row's right end, drawn at the scale about its start, stays 2 pt inside the strip.
    expect(lefts[0] + (lefts[3] + 30 - lefts[0]) * scale).toBeCloseTo(98);
  });
});
