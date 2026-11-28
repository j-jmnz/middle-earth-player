// Rules: vom.setup-challenge-of-the-wainriders, vom.the-circuit (data/rules/entries.json).
// What is Challenge of the Wainriders's own in the standalone game: no Nightmare deck, and the Setup, the same on Easy and Normal (the circuit built with the quest on stage 1, The Wainriders and The Challengers in the staging area, Wainrider Champion in the staging area,
// a different location of each other player in the staging area). The cycle checks (a part of its cycle, no campaign card, playable, scored and recorded as a standalone run with nothing earned, the loss reasons) are the golden suite's (test/harness/golden-suite.ts, standalone: true).
import { describe, expect, it } from "vitest";

import { circuitOn } from "../../../rules/families/mordor/circuit.ts";
import { expectOk } from "../../../rules/core/test-fixture.ts";
import { reduce, startScenario } from "../../../rules/engine/reduce.ts";

import { loadAnyScenario } from "../../../../scripts/data/load-scenarios.ts";
import { wainridersStart, wainridersWorld } from "../../../../test/scenarios/challenge-of-the-wainriders/game.ts";

const wainriders = loadAnyScenario("challenge-of-the-wainriders");

async function opened(seatCount: 1 | 2, difficulty: "Easy" | "Normal") {
  const { ctx } = await wainridersWorld();
  let state = startScenario(wainridersStart(seatCount, 1, difficulty), ctx);
  while (state.window?.kind === "mulligan") state = expectOk(reduce(state, { type: "Keep" }, ctx)).state;
  for (let guard = 0; guard < 40 && state.window?.kind === "choose"; guard += 1) state = expectOk(reduce(state, { type: "Choose", optionId: state.window.options[0] ?? "" }, ctx)).state;
  return state;
}
const zonesOf = (state: Awaited<ReturnType<typeof opened>>, code: string) => Object.values(state.cards).filter((card) => card.code === code).map((card) => card.zone);

describe("Challenge of the Wainriders in the vengeance-of-mordor cycle", () => {
  it("has no Nightmare deck to deal", () => {
    expect(wainriders.nightmare).toBeUndefined();
  });

  it("22075:A:1 builds the circuit, places the objectives and Wainrider Champion and adds a different location for each other player, on Easy and Normal, one and two players", async () => {
    const locations = new Set(wainriders.cards.filter((card) => card.searched).map((card) => card.code));
    for (const seatCount of [1, 2] as const) {
      for (const difficulty of ["Easy", "Normal"] as const) {
        const state = await opened(seatCount, difficulty);
        const label = `${seatCount} ${difficulty}`;
        expect(circuitOn(state), label).toBe(true);
        expect(state.cards[state.questStage ?? ""], label).toMatchObject({ code: "22075", face: "B" });
        for (const code of ["22064", "22065", "22066"]) expect(zonesOf(state, code), `${label} ${code}`).toEqual(["staging"]);
        const added = Object.values(state.cards).filter((card) => card.zone === "staging" && locations.has(card.code));
        expect(added.length, label).toBe(seatCount - 1);
        expect(new Set(added.map((card) => card.code)).size, label).toBe(seatCount - 1);
      }
    }
  });
});
