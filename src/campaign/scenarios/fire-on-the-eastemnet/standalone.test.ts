// Rules: rr.setup, alep.setup-fire-on-the-eastemnet (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import { loadAnyScenario } from "../../../../scripts/data/load-scenarios.ts";

const eastemnet = loadAnyScenario("fire-on-the-eastemnet");

// What is Fire on the Eastemnet's own in the standalone game. The cycle checks (a part of its cycle, no campaign card, playable, scored and recorded as a standalone run with nothing earned, the loss reasons) are the golden suite's
// (test/harness/golden-suite.ts, standalone: true).
describe("Fire on the Eastemnet in the oaths-of-the-rohirrim cycle", () => {
  it("has no Nightmare deck, so no mode of the app deals one (the cycle has no Campaign Mode)", () => {
    expect(eastemnet.nightmare).toBeUndefined();
  });

  it("puts Wild Steeds, Captured Steeds and one Eastemnet Pasture in the staging area, makes a copy of Pillaged Stables the active location and sets Shores of Anduin, Morgahk and Orc Battalion aside (302068:A:1)", () => {
    for (const code of ["302052", "302053", "302061"]) expect(eastemnet.cards.filter((card) => card.code === code && card.pile === "staging"), code).toHaveLength(1);
    expect(eastemnet.cards.find((card) => card.code === "302062" && card.pile === "activeLocation"), "302062").toMatchObject({ normal: 1, easy: 1 });
    for (const code of ["302054", "302055", "300041"]) expect(eastemnet.cards.find((card) => card.code === code), code).toMatchObject({ normal: 1, easy: 1, pile: "setAside" });
  });

  it("deals the three stages as the quest deck, in order (302068 to 302070)", () => {
    expect(eastemnet.stages).toEqual(["302068", "302069", "302070"]);
  });

  it("deals fewer cards on Easy: one copy of the enemies and treacheries that hit hardest is removed", () => {
    const encounter = eastemnet.cards.filter((card) => card.pile === "encounter");
    const normal = encounter.reduce((sum, card) => sum + card.normal, 0);
    const easy = encounter.reduce((sum, card) => sum + card.easy, 0);
    expect(easy).toBeLessThan(normal);
  });
});
