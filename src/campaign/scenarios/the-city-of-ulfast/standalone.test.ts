// Rules: vom.setup-the-city-of-ulfast (data/rules/entries.json).
// What is The City of Ulfast's own in the standalone game: no Nightmare deck, and the Setup, the same on Easy and Normal (City Guard in the staging area, a different location of each player in the staging area, the quest on stage 1B).
// The cycle checks (a part of its cycle, no campaign card, playable, scored and recorded as a standalone run with nothing earned, the loss reasons) are the golden suite's (test/harness/golden-suite.ts, standalone: true).
import { describe, expect, it } from "vitest";

import { expectOk } from "../../../rules/core/test-fixture.ts";
import { reduce, startScenario } from "../../../rules/engine/reduce.ts";

import { loadAnyScenario } from "../../../../scripts/data/load-scenarios.ts";
import { ulfastStart, ulfastWorld } from "../../../../test/scenarios/the-city-of-ulfast/game.ts";

const ulfast = loadAnyScenario("the-city-of-ulfast");

async function opened(seatCount: 1 | 2, difficulty: "Easy" | "Normal") {
  const { ctx } = await ulfastWorld();
  let state = startScenario(ulfastStart(seatCount, 1, difficulty), ctx);
  while (state.window?.kind === "mulligan") state = expectOk(reduce(state, { type: "Keep" }, ctx)).state;
  for (let guard = 0; guard < 40 && state.window?.kind === "choose"; guard += 1) state = expectOk(reduce(state, { type: "Choose", optionId: state.window.options[0] ?? "" }, ctx)).state;
  return state;
}
const zonesOf = (state: Awaited<ReturnType<typeof opened>>, code: string) => Object.values(state.cards).filter((card) => card.code === code).map((card) => card.zone);

describe("The City of Ulfast in the vengeance-of-mordor cycle", () => {
  it("has no Nightmare deck to deal", () => {
    expect(ulfast.nightmare).toBeUndefined();
  });

  it("22050:A:1 stages City Guard and adds a different location for each player, on Easy and Normal, one and two players", async () => {
    const locations = new Set(ulfast.cards.filter((card) => card.searched).map((card) => card.code));
    for (const seatCount of [1, 2] as const) {
      for (const difficulty of ["Easy", "Normal"] as const) {
        const state = await opened(seatCount, difficulty);
        const label = `${seatCount} ${difficulty}`;
        expect(zonesOf(state, "22037"), label).toEqual(["staging"]);
        expect(state.cards[state.questStage ?? ""], label).toMatchObject({ code: "22050", face: "B" });
        const added = Object.values(state.cards).filter((card) => card.zone === "staging" && locations.has(card.code));
        expect(added.length, label).toBe(seatCount);
        expect(new Set(added.map((card) => card.code)).size, label).toBe(seatCount);
      }
    }
  });
});
