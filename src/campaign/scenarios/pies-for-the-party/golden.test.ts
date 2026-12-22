// Rules: rr.winning-the-game, rr.player-elimination, rr.threat-elimination-level, rr.step-3-4, mec108.time-x; docs/scenarios/fell-summer/pies-for-the-party.md (data/rules/entries.json).
import { describe, expect } from "vitest";

import type { ScenarioState } from "../../../rules/core/state.ts";
import { PARTY_GOLDENS, playGolden, partyWorld, type PartyDecks, type PartyGolden } from "../../../../test/scenarios/pies-for-the-party/game.ts";
import { loadAnyScenario, loadCampaign } from "../../../../scripts/data/load-scenarios.ts";
import { goldenSuite } from "../../../../test/harness/golden-suite.ts";

const cycle = loadCampaign("fell-summer");
const party = loadAnyScenario("pies-for-the-party");

const FOODS = ["307052", "307053", "307054", "307055", "307056"];
const codesOf = (state: ScenarioState, ids: readonly string[]) => ids.map((id) => state.cards[id]?.code);
const stageCode = (state: ScenarioState) => state.cards[state.questStage ?? ""]?.code;
// The Food objectives that left the set-aside pile, one for each player, as the game left them.
const foods = (state: ScenarioState) => Object.values(state.cards).filter((card) => FOODS.includes(card.code) && card.zone !== "setAside");

// A permanent golden: whole standalone games of Pies for the Party played by the scenario's policy (test/scenarios/pies-for-the-party/game.ts) on fixed seeds, through a win and through each way to lose.
// A cycle has no Campaign Mode, so a win settles at once with a score and nothing earned. The wins are held to the end of stage 2B, true solo and two-handed; the losses are a last Food token in stage 1B, a token discarded in
// stage 2B, threat 50, every hero destroyed, and a two-handed game that takes both players. Update the snapshot only when the change is meant.
describe("Pies for the Party golden", () => {
  goldenSuite<PartyGolden, PartyDecks>({
    title: "Pies for the Party",
    file: new URL("./golden.json", import.meta.url).pathname,
    campaign: cycle,
    scenario: party,
    standalone: true,
    goldens: PARTY_GOLDENS,
    world: partyWorld,
    play: playGolden,
    opening: {
      title: "opens on stage 1 with 5 time counters, The East Road staged, The Party Tree set aside and each player engaged with a Rascals and holding a Food with 5 tokens",
      check(state, golden) {
        const seats = state.seats.slice(0, golden.seatCount);
        expect(stageCode(state), golden.name).toBe("307097");
        expect(state.cards[state.questStage ?? ""]?.resources, golden.name).toBe(5);
        expect(codesOf(state, state.staging), golden.name).toContain("307050");
        expect(codesOf(state, state.setAside), golden.name).toContain("307049");
        expect(seats.map((seat) => codesOf(state, seat.engaged)), golden.name).toEqual(seats.map(() => ["307051"]));
        expect(foods(state).map((card) => [card.controller, card.resources]).sort(), golden.name).toEqual(seats.map((_, seat) => [seat, 5]));
      },
    },
    wins: "wins at the end of the round in stage 2B with every Food full, settles at once with a score and earns nothing",
    won(state, golden) {
      expect(stageCode(state), golden.name).toBe("307098");
      expect(foods(state).map((card) => card.resources), golden.name).toEqual(Array.from({ length: golden.seatCount }, () => 5));
    },
    lost(state, golden) {
      const seats = state.seats.slice(0, golden.seatCount);
      expect(stageCode(state), golden.name).toBe(golden.way === "bakery" ? "307098" : "307097");
      if (golden.way === "bakery") expect(foods(state).map((card) => card.resources), golden.name).toEqual([4]);
      else expect(seats.every((seat) => seat.eliminated), golden.name).toBe(true);
      if (golden.way === "lastToken") expect(foods(state).map((card) => card.resources), golden.name).toEqual([0]);
      if (golden.way === "threat") expect(seats[0]?.threat, golden.name).toBeGreaterThanOrEqual(50);
      if (golden.way === "heroes") expect(seats[0]?.heroes, golden.name).toEqual([]);
      if (golden.seatCount === 2) {
        expect(seats[0]?.heroes, golden.name).toEqual([]);
        expect(foods(state).some((card) => card.zone === "play" && card.resources === 0), golden.name).toBe(true);
      }
    },
  });
});
