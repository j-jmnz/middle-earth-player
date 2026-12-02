// Rules: rr.travel, rm.the-orcs-search (data/rules/entries.json); ledger lines 903504:A:2, 903505:A:3.
// A Travel cost that needs a card the players may not find cannot be paid: the location cannot be traveled to.
import { describe, expect, it } from "vitest";

import { idOf, legalTargets, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";
import { damageCostUnpayable } from "../nightmare/travel.ts";

const ORCS = "08125";
const DUSTY = "903505";
const BONES = "903504";
const table = (layout: Layout) => tableFromLayout("celebrimbors-secret", { phase: "Travel", ...layout });

describe("damageCostUnpayable", () => {
  it("is true for the card placed underneath The Orcs' Search when the first player's hand is empty, false with a card in hand", () => {
    const empty = table({ staging: [DUSTY, ORCS] });
    expect(damageCostUnpayable(empty.state, { verb: "PlaceCardUnder", code: ORCS }, empty.ctx, idOf(empty.state, DUSTY))).toBe(true);
    const full = table({ staging: [DUSTY, ORCS], hand: ["filler"] });
    expect(damageCostUnpayable(full.state, { verb: "PlaceCardUnder", code: ORCS }, full.ctx, idOf(full.state, DUSTY))).toBe(false);
  });

  it("is false for an instruction that is no Travel cost that picks a card: a damage on the source, a draw", () => {
    const t = table({ staging: [DUSTY, ORCS] });
    const dusty = idOf(t.state, DUSTY);
    expect(damageCostUnpayable(t.state, { verb: "DamageCard", amount: 2, target: "self" }, t.ctx, dusty)).toBe(false);
    expect(damageCostUnpayable(t.state, { verb: "Draw", amount: 1 }, t.ctx, dusty)).toBe(false);
  });

  it("is false for the Bones' damage on a location while an Ost-in-Edhil location is in play (the Bones counts itself)", () => {
    const t = table({ staging: [BONES] });
    expect(damageCostUnpayable(t.state, { verb: "DamageCard", amount: 2, target: "picked" }, t.ctx, idOf(t.state, BONES))).toBe(false);
  });

  it("bars the travel in the legal targets: the players cannot travel to a location whose card cannot be paid", () => {
    const empty = table({ staging: [DUSTY, ORCS] });
    expect(legalTargets(empty.state, { type: "Travel" }, empty.ctx)).not.toContain(idOf(empty.state, DUSTY));
    const full = table({ staging: [DUSTY, ORCS], hand: ["filler"] });
    expect(legalTargets(full.state, { type: "Travel" }, full.ctx)).toContain(idOf(full.state, DUSTY));
  });
});
