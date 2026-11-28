// Rules: vom.setup-wrath-and-ruin, vom.controlling-locations, vom.losing-control-of-a-location, rr.setup, rr.winning-the-game, rr.player-elimination, rr.threat-elimination-level (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import { RUIN_GOLDENS, playGolden, ruinWorld, type RuinDecks, type RuinGolden } from "../../../../test/scenarios/wrath-and-ruin/game.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { controllerOf } from "../../../rules/families/pelargir/location-control.ts";
import { loadAnyScenario, loadCampaign } from "../../../../scripts/data/load-scenarios.ts";
import { goldenSuite } from "../../../../test/harness/golden-suite.ts";

const cycle = loadCampaign("vengeance-of-mordor");
const ruin = loadAnyScenario("wrath-and-ruin");

const STAGE_1 = "22025";
const STAGE_2 = "22026";
const ULCHOR = "22011";
const GATE = "22014";
const FORTIFICATION = "22017";
const cardsOf = (state: ScenarioState, code: string) => Object.values(state.cards).filter((card) => card.code === code);

// A permanent golden: whole standalone games of Wrath and Ruin played by the auto-player (test/scenarios/wrath-and-ruin/game.ts) on fixed seeds, through a win and through each way to lose.
// A cycle has no Campaign Mode, so a win settles at once with a score and nothing earned. The games pin the path from data/ through stage 1A's Setup (Thane Ulchor and Gate of Dorwinion in the staging area,
// Makeshift Fortification the active location, a location of each player's choice), the explored locations taken into the players' control, stage 1B's advance once they control more locations than the
// staging area holds, stage 2B's 12 progress (which does not defeat it), the travel to Gate of Dorwinion, its exploring (the first player takes control) and the win at the end of the round (22026:B:4). The wins are true solo and two-handed, on Normal and Easy; the losses are
// the players' threat at 50 and every hero destroyed. Update the snapshot only when the change is meant.
describe("Wrath and Ruin golden", () => {
  goldenSuite<RuinGolden, RuinDecks>({
    title: "Wrath and Ruin",
    file: new URL("./golden.json", import.meta.url).pathname,
    campaign: cycle,
    scenario: ruin,
    standalone: true,
    goldens: RUIN_GOLDENS,
    world: ruinWorld,
    play: playGolden,
    opening: {
      title: "starts on stage 1B with Thane Ulchor and Gate of Dorwinion in the staging area and Makeshift Fortification the active location",
      check(state, golden) {
        expect(state.cards[state.questStage ?? ""], golden.name).toMatchObject({ code: STAGE_1, zone: "questStage" });
        expect(cardsOf(state, ULCHOR).map((card) => card.zone), golden.name).toEqual(["staging"]);
        expect(cardsOf(state, GATE).map((card) => card.zone), golden.name).toEqual(["staging"]);
        expect(state.activeLocation && state.cards[state.activeLocation]?.code, golden.name).toBe(FORTIFICATION);
      },
    },
    wins: "ends at the end of a round in which a player controls Gate of Dorwinion, with stage 2B still the quest stage and holding 12 or more progress, settles at once with a score and earns nothing",
    won(state, golden) {
      expect(state.stageCleared, golden.name).toBe(true);
      expect(state.cards[state.questStage ?? ""]?.code, golden.name).toBe(STAGE_2);
      expect(state.cards[state.questStage ?? ""]?.progress, golden.name).toBeGreaterThanOrEqual(12);
      const gates = cardsOf(state, GATE);
      expect(gates.some((gate) => controllerOf(state, gate.id) != null), golden.name).toBe(true);
    },
    lost(state, golden) {
      const seats = state.seats.slice(0, golden.seatCount);
      expect(seats.every((seat) => seat.eliminated), golden.name).toBe(true);
      if (golden.decks === "weak") expect(seats.every((seat) => seat.threat >= 50), golden.name).toBe(true);
      else expect(seats.every((seat) => seat.threat < 50), golden.name).toBe(true);
    },
    checks() {
      it("covers the wins and losses it names: seats, both difficulties and each way to lose", () => {
        const won = RUIN_GOLDENS.filter((golden) => golden.outcome === "won");
        expect(won.filter((golden) => golden.seatCount === 1).length).toBeGreaterThanOrEqual(1);
        expect(won.filter((golden) => golden.seatCount === 2).length).toBeGreaterThanOrEqual(2);
        expect(new Set(won.map((golden) => golden.difficulty))).toEqual(new Set(["Normal", "Easy"]));
        const lost = RUIN_GOLDENS.filter((golden) => golden.outcome === "lost");
        expect(lost.some((golden) => golden.decks === "weak")).toBe(true);
        expect(lost.some((golden) => golden.decks === "brittle")).toBe(true);
      });
    },
  });
});
