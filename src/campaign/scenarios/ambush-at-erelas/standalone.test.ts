// Rules: rr.setup, alep.looter-x, alep.loot-piles (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import { loadAnyScenario } from "../../../../scripts/data/load-scenarios.ts";

const erelas = loadAnyScenario("ambush-at-erelas");
const LOOTERS = ["300049", "300050", "300051", "300052"];

// What is Ambush at Erelas's own in the standalone game. The cycle checks (a part of its cycle, no campaign card, playable, scored and recorded as a standalone run with nothing earned, the loss reasons) are the golden suite's
// (test/harness/golden-suite.ts, standalone: true).
describe("Ambush at Erelas in the oaths-of-the-rohirrim cycle", () => {
  it("has no Nightmare deck, so no mode of the app deals one (the cycle has no Campaign Mode)", () => {
    expect(erelas.nightmare).toBeUndefined();
  });

  it("deals every copy of the four Looter enemies into the encounter deck, for each player's different search (300086:A:1)", () => {
    for (const code of LOOTERS) expect(erelas.cards.find((card) => card.code === code), code).toMatchObject({ pile: "encounter" });
    // Normal: the set's quantities; Easy: 1, 3, 2, 1 (the Hall of Beorn totals).
    expect(LOOTERS.map((code) => erelas.cards.find((card) => card.code === code)?.normal)).toEqual([3, 3, 2, 3]);
    expect(LOOTERS.map((code) => erelas.cards.find((card) => card.code === code)?.easy)).toEqual([1, 3, 2, 1]);
  });

  it("deals Plundered Goods into the staging area and sets the Brigand Ringleader aside (300086:A:1)", () => {
    expect(erelas.cards.find((card) => card.code === "300048")).toMatchObject({ normal: 1, easy: 1, pile: "staging" });
    expect(erelas.cards.find((card) => card.code === "300047")).toMatchObject({ normal: 1, easy: 1, pile: "setAside" });
  });
});
