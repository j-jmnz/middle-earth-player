// Rules: ltp.quest-advancement, rr.setup, rr.surge (data/rules/entries.json). The first quest card shows side A while its own Setup resolves: the text printed on
// side B (here "The first enemy revealed gains surge") works from the flip, so it does not reach the cards the Setup reveals, and it does for the next card revealed.
import { describe, expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { definePrinted } from "../../core/printed.ts";
import { codes, expectOk, fixtureDefinition } from "../../core/test-fixture.ts";
import { reduce, startScenario } from "../../engine/reduce.ts";
import type { ScenarioState } from "../../core/state.ts";

const filler = codes("f", 20);
const wolves = codes("w", 4);
const cards = new Map([
  ["qs", definePrinted({ code: "qs", name: "Stage", type: "quest", questPoints: 5 })],
  ["hero", definePrinted({ code: "hero", name: "Hero", type: "hero", sphere: "tactics", threat: 9, willpower: 2, attack: 2, defense: 2, health: 4 })],
  ...filler.map((code) => [code, definePrinted({ code, name: code, type: "event", sphere: "neutral", cost: 0 })] as const),
  ...wolves.map((code) => [code, definePrinted({ code, name: "Wolf", type: "enemy", threat: 1, engagementCost: 30, attack: 2, defense: 1, health: 3, traits: ["Creature"] })] as const),
]);
const effects: Effect[] = [
  { id: "qs:setup:1", cardCode: "qs", lines: ["qs:A:1"], timing: "setup", instructions: [{ verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "RevealEncounter" }] }] },
  { id: "qs:forced:1", cardCode: "qs", lines: ["qs:B:1"], timing: "forced", trigger: "revealed", byEncounterDeck: true, subject: { type: "enemy", control: "any" }, limit: "oncePerPhase", instructions: [{ verb: "GrantSurgeToSubject" }] },
];
const ctx = { effects, cards };

// The game at the first round, the opening hand kept and the Setup done.
function begun(): ScenarioState {
  const dealt = startScenario({ seatCount: 1, seed: 5, threatModifier: 0, definition: fixtureDefinition(["qs"]), seats: [{ heroes: ["hero"], deck: filler }], encounterDeck: wolves, questDeck: ["qs"] }, ctx);
  return expectOk(reduce(dealt, { type: "Keep" }, ctx)).state;
}

describe("the first quest card's Setup resolves while it shows side A", () => {
  it("qs:A:1 the enemy the Setup reveals does not gain surge from side B: one card is revealed for the one player", () => {
    const state = begun();
    expect(state.cards[state.questStage ?? ""]?.face).toBe("B");
    expect(state.staging).toHaveLength(1);
    expect(state.encounterDeck).toHaveLength(wolves.length - 1);
  });
});
