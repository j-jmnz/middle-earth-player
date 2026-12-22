import { describe, expect, it } from "vitest";

import { WORDS } from "./shared.ts";

// Rules: alep.last-gasp (data/rules/entries.json); ledger lines 307026:A:1, 307040:A:2. The sheets of the two shared verbs that ask for a card.
describe("the shared Fell Summer picks", () => {
  it("307040:A:2 asks which discarded Last Gasp resolves", () => {
    expect(WORDS.pick?.({ verb: "TriggerLastGasp", by: "actor" }, undefined)).toEqual({ verb: "Resolve", prompt: "Choose a discarded card. You resolve its Last Gasp effect." });
  });

  it("307026:A:1 says the printed cost still to discard", () => {
    expect(WORDS.pick?.({ verb: "DiscardCostAtLeast", amount: { threat: "tens" }, paid: 2 }, undefined)?.prompt).toBe("Choose a card you control to discard. You still need a total printed cost of 2.");
  });
});
