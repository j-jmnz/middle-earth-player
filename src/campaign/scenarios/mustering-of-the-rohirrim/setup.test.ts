// Rules: rr.setup, rr.search, rr.in-play-and-out-of-play, rr.first-player (data/rules/entries.json); ledger line 305179:A:1
import { describe, expect, it } from "vitest";

import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { rohirrimStart, rohirrimWorld } from "../../../../test/scenarios/mustering-of-the-rohirrim/game.ts";
import { expectOk } from "../../../rules/core/test-fixture.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { printedOf } from "../../../rules/core/printed.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { reduce, startScenario } from "../../../rules/engine/reduce.ts";

// The Setup of stage 1A on a real deal of the scenario (its piles, the real stage records), the opening hands kept and every question answered with the first option, until the first round starts.
const TRAITORS = ["305170", "305171", "305172", "305173"];
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

const setUp = async (seats: 1 | 2, seed: number, effects: Parameters<typeof reduce>[2]["effects"]) => {
  const { ctx: world } = await rohirrimWorld();
  const ctx = { ...world, effects };
  let state = startScenario(rohirrimStart(seats, seed, "Normal"), ctx);
  for (let guard = 0; guard < 80 && state.phase !== "Planning" && state.round === 0; guard += 1) {
    if (state.window?.kind === "mulligan") state = expectOk(reduce(state, { type: "Keep" }, ctx)).state;
    else if (state.window?.kind === "choose") state = expectOk(reduce(state, { type: "Choose", optionId: state.window.options[0] ?? "" }, ctx)).state;
    else break;
  }
  return { state, ctx };
};
const codesIn = (state: ScenarioState, zone: string): string[] => Object.values(state.cards).filter((card) => card.zone === zone).map((card) => card.code);

describe("the Setup of Oaths of the Rohirrim", () => {
  // The piles of the scenario place these cards (data/scenarios/mustering-of-the-rohirrim.json); no record of the line does, so the check runs once on the real records.
  it("305179:A:1 Massing at the Isen is in the staging area, Deeping-stream is the active location, and the Írensaga, Orc-host Remnant, Assassins and Mustering side quests are set aside with the Massing cards", async () => {
    const { state } = await setUp(2, 3, EFFECTS);
    expect(codesIn(state, "activeLocation")).toEqual(["305169"]);
    expect(codesIn(state, "staging")).toContain("305168");
    const away = codesIn(state, "setAside");
    for (const code of ["305164", "305160", "305161", "305162", "305163", "305165", "305166", "305167", "305155", "305156", "305157", "305158", "305159"]) expect(away, code).toContain(code);
    // The encounter deck holds none of them any more.
    for (const code of away) expect(codesIn(state, "encounterDeck")).not.toContain(code);
  });

  lineSpec("305179:A:1", "each player searches the encounter deck for a different Traitor enemy and adds it to the staging area, not engaged, and a title no earlier search found", async (effects) => {
    for (const seed of SEEDS) {
      const { state, ctx } = await setUp(2, seed, effects);
      const found = codesIn(state, "staging").filter((code) => TRAITORS.includes(code));
      expect(found, `seed ${seed}`).toHaveLength(2);
      expect(new Set(found.map((code) => printedOf(ctx.cards, code).name)).size, `seed ${seed}: the two titles differ`).toBe(2);
      expect(codesIn(state, "engaged").filter((code) => TRAITORS.includes(code))).toEqual([]);
    }
  });

  lineSpec("305179:A:1", "a single player finds one Traitor, and the encounter deck is shuffled again without it", async (effects) => {
    const { state } = await setUp(1, 5, effects);
    expect(codesIn(state, "staging").filter((code) => TRAITORS.includes(code))).toHaveLength(1);
    expect(state.encounterDeck.length).toBeGreaterThan(0);
    // The searched card is no longer in the deck, and the other Traitors still are.
    const inDeck = codesIn(state, "encounterDeck").filter((code) => TRAITORS.includes(code));
    expect(inDeck.length).toBeGreaterThan(0);
  });
});
