// Rules: rr.setup (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import { loadAnyScenario } from "../../../../scripts/data/load-scenarios.ts";

const ire = loadAnyScenario("the-horse-lords-ire");

// What is The Horse Lord's Ire's own in the standalone game. The cycle checks (a part of its cycle, no campaign card, playable, scored and recorded as a standalone run with nothing earned, the loss reasons) are the golden suite's
// (test/harness/golden-suite.ts, standalone: true).
describe("The Horse Lord's Ire in the oaths-of-the-rohirrim cycle", () => {
  it("has no Nightmare deck, so no mode of the app deals one (the cycle has no Campaign Mode)", () => {
    expect(ire.nightmare).toBeUndefined();
  });

  it("puts Stolen Steeds, Flinthoof and Brightmane in the staging area and sets Thruk and Felaróf aside (300091:A:1)", () => {
    for (const code of ["300071", "300072", "300073"]) expect(ire.cards.find((card) => card.code === code), code).toMatchObject({ normal: 1, easy: 1, pile: "staging" });
    for (const code of ["300074", "300075"]) expect(ire.cards.find((card) => card.code === code), code).toMatchObject({ normal: 1, easy: 1, pile: "setAside" });
  });

  it("sets the 8 Orc-host enemies aside as a second encounter deck: Orc Battalion, 3 Servants of the Eye, 2 Black Land Scouts and 2 Horse-butchers (300093:A:1)", () => {
    const host = ire.cards.filter((card) => card.pile === "encounterDeck2");
    expect(host.map((card) => [card.code, card.normal, card.easy])).toEqual([["300041", 1, 1], ["300042", 3, 3], ["300043", 2, 2], ["300044", 2, 2]]);
  });
});
