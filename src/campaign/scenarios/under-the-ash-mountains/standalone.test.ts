// Rules: vom.setup-under-the-ash-mountains, rr.setup (data/rules/entries.json).
// What is Under the Ash Mountains's own in the standalone game: no Nightmare deck, and the Setup (decks of at most 40 cards, Torech Gorgor Patrol and the side quest found in the encounter deck in the staging area, a different
// location of each other player; the second Patrol is in the encounter deck on Normal only). The cycle checks (a part of its cycle, no campaign card, playable, scored and recorded as a standalone run with nothing earned, the loss
// reasons) are the golden suite's (test/harness/golden-suite.ts, standalone: true).
import { describe, expect, it } from "vitest";

import { expectOk } from "../../../rules/core/test-fixture.ts";
import { reduce, startScenario } from "../../../rules/engine/reduce.ts";

import { loadAnyScenario } from "../../../../scripts/data/load-scenarios.ts";
import { mountainsStart, mountainsWorld } from "../../../../test/scenarios/under-the-ash-mountains/game.ts";

const mountains = loadAnyScenario("under-the-ash-mountains");

const PATROL = "22099";
const SIDE_QUESTS = ["22092", "22093", "22094", "21065"];

async function opened(seatCount: 1 | 2, difficulty: "Easy" | "Normal") {
  const { ctx } = await mountainsWorld();
  let state = startScenario(mountainsStart(seatCount, 1, difficulty), ctx);
  while (state.window?.kind === "mulligan") state = expectOk(reduce(state, { type: "Keep" }, ctx)).state;
  for (let guard = 0; guard < 40 && state.window?.kind === "choose"; guard += 1) state = expectOk(reduce(state, { type: "Choose", optionId: state.window.options[0] ?? "" }, ctx)).state;
  return { state, ctx };
}

describe("Under the Ash Mountains in the vengeance-of-mordor cycle", () => {
  it("has no Nightmare deck to deal", () => {
    expect(mountains.nightmare).toBeUndefined();
  });

  it("22106:A:1 stages one Torech Gorgor Patrol, reveals one side quest and adds a different location for each other player, on Easy and Normal, one and two players", async () => {
    for (const seatCount of [1, 2] as const) {
      for (const difficulty of ["Easy", "Normal"] as const) {
        const { state, ctx } = await opened(seatCount, difficulty);
        const label = `${seatCount} ${difficulty}`;
        const cards = Object.values(state.cards);
        expect(cards.filter((card) => card.code === PATROL && card.zone === "staging").length, label).toBe(1);
        expect(cards.filter((card) => card.code === PATROL).length, label).toBe(difficulty === "Easy" ? 1 : 2);
        expect(cards.filter((card) => SIDE_QUESTS.includes(card.code) && card.zone === "staging").length, label).toBe(1);
        const places = cards.filter((card) => card.zone === "staging" && ctx.cards.get(card.code)?.type === "location");
        expect(new Set(places.map((card) => card.code)).size, label).toBe(seatCount - 1);
        expect(places.length, label).toBe(seatCount - 1);
      }
    }
  });
});
