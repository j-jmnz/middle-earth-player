// Rules: rr.setup (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import { loadAnyScenario } from "../../../../scripts/data/load-scenarios.ts";

const plot = loadAnyScenario("the-aldburg-plot");

// What is The Aldburg Plot's own in the standalone game. The cycle checks (a part of its cycle, no campaign card, playable, scored and recorded as a standalone run with nothing earned, the loss reasons) are the golden suite's
// (test/harness/golden-suite.ts, standalone: true).
describe("The Aldburg Plot in the oaths-of-the-rohirrim cycle", () => {
  it("has no Nightmare deck, so no mode of the app deals one (the cycle has no Campaign Mode)", () => {
    expect(plot.nightmare).toBeUndefined();
  });

  it("puts Garrison Barracks and The Horse's Tail in the staging area and sets the Clue cards and the side quests aside (301035:A:1)", () => {
    for (const code of ["301022", "301023"]) expect(plot.cards.find((card) => card.code === code), code).toMatchObject({ normal: 1, easy: 1, pile: "staging" });
    for (const code of ["301012", "301013", "301014", "301015", "301016", "301017", "301018", "301019", "301020", "301021", "301024", "301025"]) expect(plot.cards.find((card) => card.code === code), code).toMatchObject({ normal: 1, easy: 1, pile: "setAside" });
  });

  it("deals the three enemies the Setup search finds in the encounter deck, not in the staging area (301035:A:1)", () => {
    const searched = plot.cards.filter((card) => card.pile === "staging" && card.searched);
    expect(searched.map((card) => card.code)).toEqual(["301028", "300039", "300040"]);
  });
});
