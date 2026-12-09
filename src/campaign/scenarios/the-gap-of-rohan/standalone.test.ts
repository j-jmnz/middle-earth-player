// Rules: rr.setup, alep.setup-the-gap-of-rohan (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import { loadAnyScenario } from "../../../../scripts/data/load-scenarios.ts";

const rohan = loadAnyScenario("the-gap-of-rohan");

// What is The Gap of Rohan's own in the standalone game. The cycle checks (a part of its cycle, no campaign card, playable, scored and recorded as a standalone run with nothing earned, the loss reasons) are the golden suite's
// (test/harness/golden-suite.ts, standalone: true).
describe("The Gap of Rohan in the oaths-of-the-rohirrim cycle", () => {
  it("has no Nightmare deck, so no mode of the app deals one (the cycle has no Campaign Mode)", () => {
    expect(rohan.nightmare).toBeUndefined();
  });

  it("puts Gálmód and the Snowbank copies in the staging area and sets Gálmód's Escort aside (303097:A:1)", () => {
    expect(rohan.cards.filter((card) => card.code === "303084" && card.pile === "staging")).toHaveLength(1);
    expect(rohan.cards.find((card) => card.code === "303088" && card.pile === "staging")).toMatchObject({ normal: 4, easy: 4 });
    expect(rohan.cards.find((card) => card.code === "303085"), "303085").toMatchObject({ normal: 1, easy: 1, pile: "setAside" });
  });

  it("deals the four stages as the quest deck, in order (303097 to 303100)", () => {
    expect(rohan.stages).toEqual(["303097", "303098", "303099", "303100"]);
  });

  it("deals fewer cards on Easy: one copy of the Snowbanks, the Rearguards and the treacheries that hit hardest is removed", () => {
    const encounter = rohan.cards.filter((card) => card.pile === "encounter");
    const normal = encounter.reduce((sum, card) => sum + card.normal, 0);
    const easy = encounter.reduce((sum, card) => sum + card.easy, 0);
    expect(easy).toBeLessThan(normal);
    expect(encounter.find((card) => card.code === "303088")).toMatchObject({ normal: 2, easy: 1 });
  });
});
