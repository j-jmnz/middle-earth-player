// Rules: rr.setup, alep.setup-mustering-of-the-rohirrim, alep.difficulty-mustering-of-the-rohirrim (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import { loadAnyScenario } from "../../../../scripts/data/load-scenarios.ts";

const rohirrim = loadAnyScenario("mustering-of-the-rohirrim");

// What is Mustering of the Rohirrim's own in the standalone game. The cycle checks (a part of its cycle, no campaign card, playable, scored and recorded as a standalone run with nothing earned, the loss reasons) are the golden suite's
// (test/harness/golden-suite.ts, standalone: true).
describe("Mustering of the Rohirrim in the oaths-of-the-rohirrim cycle", () => {
  it("has no Nightmare deck, so no mode of the app deals one (the cycle has no Campaign Mode)", () => {
    expect(rohirrim.nightmare).toBeUndefined();
  });

  it("deals the three stages as the quest deck, in order (305179 to 305181)", () => {
    expect(rohirrim.stages).toEqual(["305179", "305180", "305181"]);
  });

  it("sets the Massing cards, the Assassins and the Mustering side quests aside whole on Easy too, and removes cards only from the encounter deck", () => {
    const aside = rohirrim.cards.filter((card) => card.pile === "setAside");
    expect(aside.length).toBeGreaterThan(0);
    expect(aside.every((card) => card.normal === card.easy)).toBe(true);
    const encounter = rohirrim.cards.filter((card) => card.pile === "encounter");
    expect(encounter.reduce((sum, card) => sum + card.easy, 0)).toBeLessThan(encounter.reduce((sum, card) => sum + card.normal, 0));
  });

  it("deals Aldburg Provocateur and Pernicious Plotter once for the Setup search and twice in the encounter deck on Normal, and once in all on Easy", () => {
    const traitors = ["305170", "305171"];
    for (const code of traitors) {
      expect(rohirrim.cards.find((card) => card.code === code && card.pile === "staging")).toMatchObject({ searched: true, normal: 1, easy: 1 });
      expect(rohirrim.cards.find((card) => card.code === code && card.pile === "encounter")).toMatchObject({ normal: 2, easy: 0 });
    }
  });
});
