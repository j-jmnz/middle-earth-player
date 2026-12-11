// Rules: rr.setup (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import { loadAnyScenario } from "../../../../scripts/data/load-scenarios.ts";

const isen = loadAnyScenario("blood-in-the-isen");
const pileOf = (code: string) => isen.cards.filter((card) => card.code === code).map((card) => card.pile);

// What is Blood in the Isen's own in the standalone game. The cycle checks (a part of its cycle, no campaign card, playable, scored and recorded as a standalone run with nothing earned, the loss reasons) are the golden suite's
// (test/harness/golden-suite.ts, standalone: true).
describe("Blood in the Isen in the oaths-of-the-rohirrim cycle", () => {
  it("has no Nightmare deck, so no mode of the app deals one (the cycle has no Campaign Mode)", () => {
    expect(isen.nightmare).toBeUndefined();
  });

  it("sets Ealdwulf aside and puts the Fords objective, Grimrede and West Bank in the staging area (306207:A:1)", () => {
    expect(pileOf("306192")).toEqual(["setAside"]);
    for (const code of ["306193", "306194", "306195"]) expect(pileOf(code), code).toEqual(["staging"]);
  });

  it("deals the three quest stages in order, one copy each, and no campaign card (306207, 306208, 306209)", () => {
    expect(isen.cards.filter((card) => card.pile === "quest").map((card) => card.code)).toEqual(["306207", "306208", "306209"]);
    expect(isen.campaignCard).toBeUndefined();
  });
});
