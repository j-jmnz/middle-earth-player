// Rules: rr.setup, rr.winning-the-game, rr.player-elimination, rr.threat-elimination-level, alep.looter-x, alep.loot-piles, ltp.scoring (data/rules/entries.json).
import { describe, expect } from "vitest";

import type { ScenarioState } from "../../../rules/core/state.ts";

import { ERELAS_GOLDENS, playGolden, erelasWorld, type ErelasDecks, type ErelasGolden } from "../../../../test/scenarios/ambush-at-erelas/game.ts";
import { loadAnyScenario, loadCampaign } from "../../../../scripts/data/load-scenarios.ts";
import { goldenSuite } from "../../../../test/harness/golden-suite.ts";

const cycle = loadCampaign("oaths-of-the-rohirrim");
const erelas = loadAnyScenario("ambush-at-erelas");
const zoneOf = (state: ScenarioState, code: string) => Object.values(state.cards).filter((card) => card.code === code).map((card) => card.zone);

// A permanent golden: whole standalone games of Ambush at Erelas played by the auto-player (test/scenarios/ambush-at-erelas/game.ts) on fixed seeds. A cycle has no Campaign Mode, so a win settles at once with a score and nothing earned.
// The wins are one true solo game and two-handed games on Normal and Easy: the players destroy enemies until Drive Them Away holds 1 + 2 per player resource tokens, it advances to Ambush!, and destroying the Brigand Ringleader wins the game.
// The losses are the two ways to lose, true solo and two-handed: every player's threat at 50 (heroes too small to quest) and every hero dead (heroes too brittle to survive the Brigands' attacks). The opening, the causes, a replay
// and the scoring are checked for each. Update the snapshot only when the change is meant.
describe("Ambush at Erelas golden", () => {
  goldenSuite<ErelasGolden, ErelasDecks>({
    title: "Ambush at Erelas",
    file: new URL("./golden.json", import.meta.url).pathname,
    campaign: cycle,
    scenario: erelas,
    standalone: true,
    goldens: ERELAS_GOLDENS,
    world: erelasWorld,
    play: playGolden,
    opening: {
      title: "starts at Drive Them Away with the Brigand Ringleader set aside, Plundered Goods and an enemy for each player in the staging area, and no resource token on the stage",
      check(state, golden) {
        expect(state.cards[state.questStage ?? ""]?.code, golden.name).toBe("300086");
        expect(state.cards[state.questStage ?? ""]?.resources ?? 0, golden.name).toBe(0);
        expect(zoneOf(state, "300047"), golden.name).toEqual(["setAside"]);
        expect(zoneOf(state, "300048"), golden.name).toEqual(["staging"]);
        const enemies = state.staging.filter((id) => ["300049", "300050", "300051", "300052"].includes(state.cards[id]?.code ?? ""));
        expect(enemies.length, golden.name).toBe(golden.seatCount);
        // Each player's search found a different enemy.
        expect(new Set(enemies.map((id) => state.cards[id]?.code)).size, golden.name).toBe(golden.seatCount);
      },
    },
    wins: "ends when the Brigand Ringleader is destroyed on Ambush!, settles at once with a score and earns nothing",
    won(state, golden) {
      expect(state.cards[state.questStage ?? ""]?.code, golden.name).toBe("300087");
      expect(zoneOf(state, "300047"), golden.name).toEqual(["victory"]);
      expect(state.seats.slice(0, golden.seatCount).some((seat) => !seat.eliminated), golden.name).toBe(true);
    },
    lost(state, golden) {
      const seats = state.seats.slice(0, golden.seatCount);
      expect(seats.every((seat) => seat.eliminated), golden.name).toBe(true);
      // Threat at 50 for every seat, or every hero dead: the stand-in heroes' deck says which.
      const heroes = Object.values(state.cards).filter((card) => card.zone === "heroes");
      expect(golden.decks === "weak" ? seats.every((seat) => seat.threat >= 50) && heroes.length > 0 : heroes.length === 0, golden.name).toBe(true);
    },
  });
});
