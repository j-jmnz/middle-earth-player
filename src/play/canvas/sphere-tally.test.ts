// Sphere totals: which resources it sums and where it stands (sphere-tally.ts).
import { describe, expect, it } from "vitest";

import type { CardSlot } from "../layout/layout.ts";
import { sphereTotals, tallyBox } from "./sphere-tally.ts";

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

  it("spans the deck and the discard pile, centred in the room above them, at most 16 pt tall", () => {
    expect(tallyBox(deck, discard, 96, 1)).toEqual({ x: 10, y: 100, w: 86, h: 16 });
    expect(tallyBox(deck, discard, 108, 1)).toEqual({ x: 10, y: 108, w: 86, h: 12 });
  });

  it("is not drawn when the room is under 10 pt at the scale, so it never covers a pile", () => {
    expect(tallyBox(deck, discard, 111, 1)).toBeNull();
    expect(tallyBox(deck, discard, 108, 1.5)).toBeNull();
  });
});
