// Rules: alep.cave, alep.search-this-cave, alep.clues, rr.cost, rr.travel, rr.action, rr.reveal, rr.the-word-choose, rr.surge (data/rules/entries.json); ledger lines 304130:A:2 to 304141:A:2 (data/printed/oaths-of-the-rohirrim.json).
import { describe, expect } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { atTravel, caveOf, takeAction, triggersOf } from "../../../../test/harness/caves/travel-kit.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { idOf, type Layout, zoneOf } from "../../../../test/harness/scene-kit.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";

// The Travel Actions of the twelve caves, taken with real intents in the Travel phase's action window (test/harness/caves/travel-kit.ts). Each cave holds a clue: Forgotten Shade 304119 (it names Dead End, 304131) unless the cave is Dead End itself (304118 names Fork).
// A search shows as the clue in the staging area, a damage token on the cave it names and the costs paid; a cost that cannot be paid leaves the action unoffered (rr.cost). Each test starts its title with the line id it covers (`lineSpec` runs it on the records and again without
// those of the line, and fails a test that holds both ways). The stand-in heroes dh1 and dh2 belong to the first seat (threat 28); `event` is a neutral event, `ally` a cost 1 ally, `attachment` a cost 0 attachment.
const HERE = (code: string, clue = "304119", extra: Partial<NonNullable<Layout["caves"]>> = {}): NonNullable<Layout["caves"]> => ({ at: [code], clues: { [code]: clue }, ...extra });
const at = (code: string, layout: Layout = {}, clue = "304119", extra: Partial<NonNullable<Layout["caves"]>> = {}): Layout => ({ ...layout, caves: HERE(code, clue, extra) });
const searched = (state: ScenarioState, clue = "304119", named = "304131"): void => {
  expect(state.cards[idOf(state, clue)]?.zone).toBe("staging");
  expect(caveOf(state, named)?.damage).toBe(1);
};
const untouched = (state: ScenarioState, named = "304131"): void => expect(caveOf(state, named)?.damage).toBe(0);
const all = (effects: readonly Effect[], layout: Layout, code: string, answers: readonly string[] = []) => takeAction(atTravel(layout, effects), code, answers);
const offered = (effects: readonly Effect[], layout: Layout, code: string): boolean => triggersOf(atTravel(layout, effects), code).length > 0;

describe("the Travel Actions of the caves", () => {
  lineSpec("304130:A:2", "Fork discards the ally or attachment with the highest printed cost to search, and is not offered when you control none", (effects) => {
    const state = all(effects, at("304130", { play: ["ally", "attachment"] }), "304130").state;
    expect(state.cards[idOf(state, "ally")]?.zone).toBe("discard");
    expect(state.cards[idOf(state, "attachment")]?.zone).toBe("play");
    searched(state);
    expect(offered(effects, at("304130"), "304130")).toBe(false);
  });

  lineSpec("304131:A:2", "Dead End removes every event of your hand and discard pile from the game to search, with none to remove as well", (effects) => {
    const state = all(effects, at("304131", { hand: ["event", "ally"], discard: [] }, "304118"), "304131").state;
    expect(state.cards[idOf(state, "event")]?.zone).toBe("removed");
    expect(state.cards[idOf(state, "ally")]?.zone).toBe("hand");
    searched(state, "304118", "304130");
    const none = all(effects, at("304131", { hand: ["ally"] }, "304118"), "304131").state;
    searched(none, "304118", "304130");
  });

  lineSpec("304132:A:2", "Tunnel exhausts each ready character you control to search, and is not offered when none is ready", (effects) => {
    const state = all(effects, at("304132"), "304132").state;
    expect([state.cards[idOf(state, "dh1")]?.exhausted, state.cards[idOf(state, "dh2")]?.exhausted]).toEqual([true, true]);
    searched(state);
    expect(offered(effects, at("304132", { exhaustedCards: ["dh1", "dh2"] }), "304132")).toBe(false);
  });

  lineSpec("304133:A:2", "Jewelled Cavern discards all resources from each of your heroes' pools to search, with no resource as well", (effects) => {
    const state = all(effects, at("304133", { heroResources: 3 }), "304133").state;
    expect([state.cards[idOf(state, "dh1")]?.resources, state.cards[idOf(state, "dh2")]?.resources]).toEqual([0, 0]);
    searched(state);
    searched(all(effects, at("304133"), "304133").state);
  });

  lineSpec("304134:A:2", "Vast Cave removes 8 progress from its cave to search, and is not offered with fewer than 8", (effects) => {
    const state = all(effects, at("304134", {}, "304119", { progress: { "304134": 9 } }), "304134").state;
    expect(caveOf(state, "304134")?.progress).toBe(1);
    searched(state);
    expect(offered(effects, at("304134", {}, "304119", { progress: { "304134": 7 } }), "304134")).toBe(false);
  });

  lineSpec("304135:A:2", "Crossroads raises your threat by 3 to search, once for each search", (effects) => {
    const first = all(effects, at("304135"), "304135").state;
    expect(first.seats[0]?.threat).toBe(31);
    searched(first);
    // A second use after the first search: the cave has no clue left, so the action is not offered again.
    expect(triggersOf({ ...atTravel(at("304135"), effects), run: { state: first, steps: [] } }, "304135")).toHaveLength(0);
  });

  lineSpec("304136:A:2", "Dark Pit reveals an encounter card to search, and is not offered with an empty encounter deck", (effects) => {
    const state = all(effects, at("304136", { deck: ["f0", "f0"] }), "304136").state;
    expect(state.encounterDeck.length).toBe(1);
    expect(Object.values(state.cards).filter((card) => card.code === "f0" && card.zone === "staging")).toHaveLength(1);
    searched(state);
    expect(offered(effects, at("304136", { deck: [] }), "304136")).toBe(false);
  });

  lineSpec("304137:A:2", "Locked Door names a type and sphere and discards a card at random: a match searches, and the damage token and the advance come with it", (effects) => {
    const damaged = Array.from({ length: 12 }, (_, at) => String(304130 + at)).filter((code) => code !== "304131" && code !== "304141");
    const match = all(effects, at("304137", { hand: ["event"], setAside: ["304111"] }, "304119", { damage: damaged }), "304137", ["event", "neutral"]).state;
    expect(match.cards[idOf(match, "event")]?.zone).toBe("discard");
    searched({ ...match, cards: { ...match.cards, [idOf(match, "304131")]: { ...match.cards[idOf(match, "304131")]!, damage: 1 } } });
    expect(match.questStage != null ? match.cards[match.questStage]?.code : null).toBe("304143");
    const miss = all(effects, at("304137", { hand: ["event"] }), "304137", ["ally", "neutral"]).state;
    expect(miss.cards[idOf(miss, "event")]?.zone).toBe("discard");
    expect(miss.cards[idOf(miss, "304119")]?.zone).not.toBe("staging");
    untouched(miss);
    expect(offered(effects, at("304137"), "304137")).toBe(false);
  });

  lineSpec("304138:A:2", "Secret Passage removes 6 progress to search or to move up to 2 caves away, and is not offered when neither can be done", (effects) => {
    const layout = at("304138", {}, "304119", { progress: { "304138": 6 } });
    const search = all(effects, layout, "304138", ["search"]).state;
    expect(caveOf(search, "304138")?.progress).toBe(0);
    searched(search);
    const move = all(effects, layout, "304138", ["move", "304130"]).state;
    expect(move.caves?.at[0]).toBe(idOf(move, "304130"));
    untouched(move);
    // No clue and the Horn barring every move: no option can resolve, so the 6 progress are not spent.
    const stuck = at("304138", { staging: ["304111"] }, "304119", { progress: { "304138": 6 }, clues: {} });
    expect(offered(effects, stuck, "304138")).toBe(false);
  });

  lineSpec("304139:A:2", "Guarded Hall engages the topmost enemy of the encounter discard pile to search, and is not offered with no enemy there", (effects) => {
    const state = all(effects, at("304139", { discard: ["f3", "treachery"] }), "304139").state;
    expect(state.cards[idOf(state, "f3")]?.zone).toBe("engaged");
    expect(state.pendingAttack).toBeFalsy();
    searched(state);
    expect(offered(effects, at("304139", { discard: ["treachery"] }), "304139")).toBe(false);
  });

  lineSpec("304140:A:2", "Stairwell discards an encounter attachment to the encounter discard pile", (effects) => {
    const state = all(effects, at("304140", { attached: [{ code: "attachment", to: "dh1", encounter: true }] }), "304140").state;
    expect(zoneOf(state, "attachment")).toBe("encounterDiscard");
  });

  lineSpec("304140:A:2", "Stairwell discards 1 attachment from each character you control with one, then searches", (effects) => {
    const state = all(effects, at("304140", { attached: [{ code: "attachment", to: "dh1" }, { code: "attachment", to: "dh1" }, { code: "attachment", to: "dh2" }] }), "304140").state;
    expect(Object.values(state.cards).filter((card) => card.code === "attachment" && card.zone === "discard")).toHaveLength(2);
    searched(state);
  });

  lineSpec("304141:A:2", "Cave Opening raises your threat by 1 for each clue in play to search", (effects) => {
    const state = all(effects, at("304141", {}, "304119", { clues: { "304141": "304119", "304133": "304118", "304134": "304118" } }), "304141").state;
    expect(state.seats[0]?.threat).toBe(31);
    searched(state);
  });
});
