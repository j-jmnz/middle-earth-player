// Rules: alep.sharkey-deck, alep.saga-rules-the-scouring-of-the-shire, rr.setup (data/rules/entries.json); ledger lines 500001:A:1, 500006:A:1.
import { describe, expect, it } from "vitest";

import { loadAnyScenario } from "../../../../scripts/data/load-scenarios.ts";
import { shireStart, shireWorld } from "../../../../test/scenarios/the-scouring-of-the-shire/game.ts";
import { reduce, startScenario } from "../../../rules/engine/reduce.ts";

// What is The Scouring of the Shire's own in the standalone game. The cycle checks (a part of its cycle, no campaign card, playable, scored and recorded as a standalone run with nothing earned, the loss reasons) are the golden suite's
// (test/harness/golden-suite.ts, standalone: true); its Setup is the golden suite's opening check (golden.test.ts).
describe("The Scouring of the Shire in the alep-standalone-scenarios cycle", () => {
  it("has no Nightmare deck", () => {
    expect(loadAnyScenario("the-scouring-of-the-shire").nightmare).toBeUndefined();
  });

  it("deals the Sharkey deck apart from the encounter deck, and Frodo Baggins to the first player only, for 1 and 2 players", async () => {
    const { ctx } = await shireWorld();
    const dealt = (seats: 1 | 2, difficulty: "Easy" | "Normal") => {
      let state = startScenario(shireStart(seats, 1, difficulty), ctx);
      while (state.window?.kind === "mulligan") state = reduce(state, { type: "Keep" }, ctx).state;
      return state;
    };
    const sizes = (seats: 1 | 2, difficulty: "Easy" | "Normal") => {
      const state = dealt(seats, difficulty);
      const frodo = Object.values(state.cards).filter((card) => card.code === "500006");
      expect(frodo.map((card) => [card.zone, card.controller])).toEqual([["heroes", 0]]);
      expect(state.seats[0]?.heroes[0]).toBe(frodo[0]?.id);
      return [Object.values(state.cards).filter((card) => card.zone === "sharkeyDeck").length, state.encounterDeck.length];
    };
    expect(sizes(1, "Normal")).toEqual([5, 40]);
    expect(sizes(2, "Normal")[0]).toBe(5);
    expect(sizes(1, "Easy")[0]).toBe(5);
    expect(sizes(1, "Easy")[1]).toBeLessThan(sizes(1, "Normal")[1]!);
  });
});
