// Rules: vom.setup-the-land-of-sorrow, rr.setup (data/rules/entries.json).
// What is The Land of Sorrow's own in the standalone game: no Nightmare deck, and the Setup (the Camps staged, a Captive guarded by each, a Warden under each, and one location of the encounter deck added to the staging area
// for each player but the first; Easy deals fewer encounter cards). The cycle checks (a part of its cycle, no campaign card, playable, scored and recorded as a standalone run with nothing earned, the loss reasons) are the
// golden suite's (test/harness/golden-suite.ts, standalone: true).
import { describe, expect, it } from "vitest";

import { expectOk } from "../../../rules/core/test-fixture.ts";
import { reduce, startScenario } from "../../../rules/engine/reduce.ts";

import { loadAnyScenario } from "../../../../scripts/data/load-scenarios.ts";
import { sorrowStart, sorrowWorld } from "../../../../test/scenarios/the-land-of-sorrow/game.ts";

const sorrow = loadAnyScenario("the-land-of-sorrow");

const CAMPS = ["22121", "22122", "22123"];
const CAPTIVES = ["22124", "22125", "22126"];
const WARDENS = ["22118", "22119", "22120"];

async function opened(seatCount: 1 | 2, difficulty: "Easy" | "Normal") {
  const { ctx } = await sorrowWorld();
  let state = startScenario(sorrowStart(seatCount, 1, difficulty), ctx);
  while (state.window?.kind === "mulligan") state = expectOk(reduce(state, { type: "Keep" }, ctx)).state;
  for (let guard = 0; guard < 40 && state.window?.kind === "choose"; guard += 1) state = expectOk(reduce(state, { type: "Choose", optionId: state.window.options[0] ?? "" }, ctx)).state;
  return { state, ctx };
}

describe("The Land of Sorrow in the vengeance-of-mordor cycle", () => {
  it("has no Nightmare deck to deal", () => {
    expect(sorrow.nightmare).toBeUndefined();
  });

  it("22135:A:1 stages the three Camps with a Captive each and a Warden under each, and adds a location for each other player, on Easy and Normal, one and two players", async () => {
    for (const seatCount of [1, 2] as const) {
      for (const difficulty of ["Easy", "Normal"] as const) {
        const { state, ctx } = await opened(seatCount, difficulty);
        const label = `${seatCount} ${difficulty}`;
        const cards = Object.values(state.cards);
        const camps = cards.filter((card) => CAMPS.includes(card.code));
        expect(camps.map((card) => card.zone), label).toEqual(["staging", "staging", "staging"]);
        expect(new Set(camps.map((camp) => state.cards[camp.host ?? ""]?.code)), label).toEqual(new Set(CAPTIVES));
        expect(cards.filter((card) => WARDENS.includes(card.code) && card.zone === "under").length, label).toBe(3);
        const places = cards.filter((card) => card.zone === "staging" && ctx.cards.get(card.code)?.type === "location" && !CAMPS.includes(card.code));
        expect(places.length, label).toBe(seatCount - 1);
      }
    }
  });

  it("deals fewer encounter cards on Easy than on Normal", async () => {
    const normal = await opened(1, "Normal");
    const easy = await opened(1, "Easy");
    const dealt = (state: typeof normal.state) => Object.values(state.cards).filter((card) => card.zone === "encounterDeck" || card.zone === "encounterDiscard" || card.zone === "staging").length;
    expect(dealt(easy.state)).toBeLessThan(dealt(normal.state));
  });
});
