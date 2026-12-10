// Rules: rr.setup, rr.search, rr.first-player, rr.objective-cards, rr.in-player-order (data/rules/entries.json); ledger line 306207:A:1 (docs/scenarios/oaths-of-the-rohirrim/blood-in-the-isen.md, Setup; alep.setup-blood-in-the-isen).
import { describe, expect, it } from "vitest";

import { resolve } from "../../../../test/harness/card-spec.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { lineDefault, lineSpec } from "../../../../test/harness/line-spec.ts";
import { idOf } from "../../../../test/harness/scene-kit.ts";
import { bloodisenStart, bloodisenWorld } from "../../../../test/scenarios/blood-in-the-isen/game.ts";
import { ISEN } from "../../../../test/scenarios/blood-in-the-isen/moments.ts";
import { expectOk } from "../../../rules/core/test-fixture.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { reduce, startScenario } from "../../../rules/engine/reduce.ts";

// The Setup of Crossing the Fords on a real deal of the scenario (its piles, the real stage records) and on a table built for the search: the piles place the cards, each other player searches the encounter deck alone for an enemy.
const ENEMIES = ["306196", "306197", "306198", "306199", "300033", "300034", "300035", "300036"];
const codesIn = (state: ScenarioState, zone: string): string[] => Object.values(state.cards).filter((card) => card.zone === zone).map((card) => card.code);

type Dealt = { state: ScenarioState; asked: (readonly string[])[] };
// The deal, the opening hands kept, and every choice of the Setup answered with the first option, until the first round starts.
const deal = async (seats: 1 | 2, seed: number, effects: Parameters<typeof reduce>[2]["effects"]): Promise<Dealt> => {
  const { ctx: world } = await bloodisenWorld();
  const ctx = { ...world, effects };
  let state = startScenario(bloodisenStart(seats, seed, "Normal"), ctx);
  const asked: (readonly string[])[] = [];
  for (let guard = 0; guard < 40 && state.phase !== "Planning" && state.round === 0; guard += 1) {
    if (state.window?.kind === "mulligan") state = expectOk(reduce(state, { type: "Keep" }, ctx)).state;
    else if (state.window?.kind === "choose") {
      asked.push(state.window.options);
      state = expectOk(reduce(state, { type: "Choose", optionId: state.window.options[0] ?? "" }, ctx)).state;
    } else break;
  }
  return { state, asked };
};

describe("the Setup of Crossing the Fords", () => {
  // The piles place Ealdwulf, the objective, Grimrede and West Bank: the record holds the search and the shuffle only, so this part of the line holds with or without it.
  lineDefault("306207:A:1", "true solo: Ealdwulf is set aside, the Fords objective lies in the staging area on Narrow Crossing, with Grimrede and West Bank, and no player searches", async (effects) => {
    const { state, asked } = await deal(1, 5, effects);
    expect(codesIn(state, "setAside")).toContain("306192");
    expect(codesIn(state, "staging").sort()).toEqual(expect.arrayContaining(["306193", "306194", "306195"]));
    expect(state.cards[idOf(state, "306193")]?.face).toBe("up");
    expect(codesIn(state, "staging").filter((code) => ENEMIES.includes(code))).toEqual([]);
    expect(asked).toEqual([]);
  });

  lineSpec("306207:A:1", "two-handed: the second player searches the encounter deck for an enemy and adds it to the staging area (not revealed), and the deck is one card shorter", async (effects) => {
    const { state } = await deal(2, 5, effects);
    const found = codesIn(state, "staging").filter((code) => ENEMIES.includes(code));
    expect(found).toHaveLength(1);
    expect(codesIn(state, "setAside")).toContain("306192");
    const alone = await deal(1, 5, effects);
    expect(alone.state.encounterDeck.length - state.encounterDeck.length).toBe(1);
  });

  lineSpec("306207:A:1", "the search is of the encounter deck alone: an enemy in the discard pile is not found, one in the deck is", (effects) => {
    const done = playedLayout(ISEN, { stage: "306207", side: "A", seats: 2, deck: ["306196", "treachery"], discard: ["300034"] }, [resolve("306207", "setup")], effects);
    const { state } = done.run;
    expect(codesIn(state, "staging")).toContain("306196");
    expect(codesIn(state, "encounterDiscard")).toEqual(["300034"]);
  });

  // A false case: with one player no search is made, with the records or without them.
  it("306207:A:1 a player alone searches for nothing: the enemies stay in the deck", () => {
    const done = playedLayout(ISEN, { stage: "306207", side: "A", deck: ["306196", "treachery"] }, [resolve("306207", "setup")]);
    expect(codesIn(done.run.state, "staging")).not.toContain("306196");
  });
});
