// Rules: vom.setup-wrath-and-ruin (data/rules/entries.json).
// What is Wrath and Ruin's own in the standalone game: no Nightmare deck, and the Setup, the same on Easy and Normal (Thane Ulchor and Gate of Dorwinion in the staging area, a copy of Makeshift Fortification the active location,
// a different non-unique location of each player in the staging area). The cycle checks (a part of its cycle, no campaign card, playable, scored and recorded as a standalone run with nothing earned, the loss reasons) are the golden
// suite's (test/harness/golden-suite.ts, standalone: true).
import { describe, expect, it } from "vitest";

import { expectOk } from "../../../rules/core/test-fixture.ts";
import { reduce, startScenario } from "../../../rules/engine/reduce.ts";

import { loadAnyScenario } from "../../../../scripts/data/load-scenarios.ts";
import { ruinStart, ruinWorld } from "../../../../test/scenarios/wrath-and-ruin/game.ts";

const ruin = loadAnyScenario("wrath-and-ruin");

async function opened(seatCount: 1 | 2, difficulty: "Easy" | "Normal") {
  const { ctx } = await ruinWorld();
  let state = startScenario(ruinStart(seatCount, 1, difficulty), ctx);
  while (state.window?.kind === "mulligan") state = expectOk(reduce(state, { type: "Keep" }, ctx)).state;
  for (let guard = 0; guard < 40 && state.window?.kind === "choose"; guard += 1) state = expectOk(reduce(state, { type: "Choose", optionId: state.window.options[0] ?? "" }, ctx)).state;
  return state;
}
const zonesOf = (state: Awaited<ReturnType<typeof opened>>, code: string) => Object.values(state.cards).filter((card) => card.code === code).map((card) => card.zone);

describe("Wrath and Ruin in the vengeance-of-mordor cycle", () => {
  it("has no Nightmare deck to deal", () => {
    expect(ruin.nightmare).toBeUndefined();
  });

  it("22025:A:1 stages Thane Ulchor and Gate of Dorwinion, makes Makeshift Fortification active and adds a different location for each player, on Easy and Normal, one and two players", async () => {
    for (const seatCount of [1, 2] as const) {
      for (const difficulty of ["Easy", "Normal"] as const) {
        const state = await opened(seatCount, difficulty);
        const label = `${seatCount} ${difficulty}`;
        expect(zonesOf(state, "22011"), label).toEqual(["staging"]);
        expect(zonesOf(state, "22014"), label).toEqual(["staging"]);
        expect(state.cards[state.activeLocation ?? ""], label).toMatchObject({ code: "22017", zone: "activeLocation" });
        expect(state.cards[state.questStage ?? ""], label).toMatchObject({ code: "22025", face: "B" });
        const added = Object.values(state.cards).filter((card) => card.zone === "staging" && card.code !== "22011" && card.code !== "22014");
        expect(added.length, label).toBeGreaterThanOrEqual(seatCount);
        expect(new Set(added.map((card) => card.code)).size, label).toBeGreaterThanOrEqual(seatCount);
      }
    }
  });
});
