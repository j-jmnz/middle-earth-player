// Rules: vom.setup-the-fortress-of-nurn, vom.power-of-mordor-deck-the-fortress-of-nurn, rr.setup (data/rules/entries.json).
// What is The Fortress of Nurn's own in the standalone game: no Nightmare deck, and the Setup (the Power of Mordor deck, Thane Ulchor and the four Storm the Castle side quests in the staging area, one Ulchor's Guard engaged
// with each player, a faceup Power of Mordor card under each side quest, 8 cards under the quest deck and each side quest), on Easy and Normal. The cycle checks (a part of its cycle, no campaign card, playable, scored and
// recorded as a standalone run with nothing earned, the loss reasons) are the golden suite's (test/harness/golden-suite.ts, standalone: true).
import { describe, expect, it } from "vitest";

import { expectOk } from "../../../rules/core/test-fixture.ts";
import { reduce, startScenario } from "../../../rules/engine/reduce.ts";

import { loadAnyScenario } from "../../../../scripts/data/load-scenarios.ts";
import { nurnStart, nurnWorld } from "../../../../test/scenarios/the-fortress-of-nurn/game.ts";

const nurn = loadAnyScenario("the-fortress-of-nurn");

async function opened(seatCount: 1 | 2, difficulty: "Easy" | "Normal") {
  const { ctx } = await nurnWorld();
  let state = startScenario(nurnStart(seatCount, 1, difficulty), ctx);
  while (state.window?.kind === "mulligan") state = expectOk(reduce(state, { type: "Keep" }, ctx)).state;
  return state;
}
const cardsOf = (state: Awaited<ReturnType<typeof opened>>, code: string) => Object.values(state.cards).filter((card) => card.code === code);
const STORM = ["22161", "22162", "22163", "22164"];
const POWER = ["21066", "21067", "21068", "21069", "21070"];

describe("The Fortress of Nurn in the vengeance-of-mordor cycle", () => {
  it("has no Nightmare deck to deal", () => {
    expect(nurn.nightmare).toBeUndefined();
  });

  it("22159:A:1 builds the Power of Mordor deck, stages Thane Ulchor and the four Storm the Castle cards, engages one Ulchor's Guard with each player and puts a faceup Power of Mordor card under each side quest, one and two players, Easy and Normal", async () => {
    for (const seatCount of [1, 2] as const) {
      for (const difficulty of ["Easy", "Normal"] as const) {
        const state = await opened(seatCount, difficulty);
        const label = `${seatCount} ${difficulty}`;
        expect(cardsOf(state, "22148").map((card) => card.zone), label).toEqual(["staging"]);
        for (const code of STORM) expect(cardsOf(state, code).map((card) => card.zone), `${label} ${code}`).toEqual(["staging"]);
        expect(cardsOf(state, "21058").filter((card) => card.zone === "engaged"), label).toHaveLength(seatCount);
        expect(cardsOf(state, "21058").filter((card) => card.zone === "setAside"), label).toHaveLength(difficulty === "Easy" ? 3 - seatCount : 4 - seatCount);
        const power = POWER.flatMap((code) => cardsOf(state, code));
        expect(power.filter((card) => card.zone === "under" && card.face === "up"), label).toHaveLength(4);
        expect(power.filter((card) => card.zone === "powerOfMordorDeck"), label).toHaveLength(1);
        expect(state.cards[state.questStage ?? ""], label).toMatchObject({ code: "22159", face: "B" });
      }
    }
  });
});
