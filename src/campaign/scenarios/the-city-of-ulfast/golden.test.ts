// Rules: vom.setup-the-city-of-ulfast, vom.strategy-tip-the-city-of-ulfast, rr.setup, rr.engaged, rr.winning-the-game, rr.player-elimination, rr.threat-elimination-level (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import { ULFAST_GOLDENS, playGolden, ulfastWorld, type UlfastDecks, type UlfastGolden } from "../../../../test/scenarios/the-city-of-ulfast/game.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { loadAnyScenario, loadCampaign } from "../../../../scripts/data/load-scenarios.ts";
import { goldenSuite } from "../../../../test/harness/golden-suite.ts";

const cycle = loadCampaign("vengeance-of-mordor");
const ulfast = loadAnyScenario("the-city-of-ulfast");

const STAGE_1 = "22050";
const STAGE_4 = "22053";
const GUARD = "22037";
const cardsOf = (state: ScenarioState, code: string) => Object.values(state.cards).filter((card) => card.code === code);

// A permanent golden: whole standalone games of The City of Ulfast played by the auto-player (test/scenarios/the-city-of-ulfast/game.ts) on fixed seeds, through a win and through each way to lose.
// A cycle has no Campaign Mode, so a win settles at once with a score and nothing earned. The games pin the path from data/ through stage 1A's Setup (City Guard in the staging area, a different location of each
// player's choice), the stages' advance, City Guard considered engaged with the players whose threat reaches its engagement cost, and stage 4B: it is defeated only when City Guard's damage reaches its hit
// points (it is Indestructible and stays in the staging area), and that wins. The wins are true solo and two-handed, on Normal and Easy; the losses are the players' threat at 50 and every hero destroyed.
// Update the snapshot only when the change is meant.
describe("The City of Ulfast golden", () => {
  goldenSuite<UlfastGolden, UlfastDecks>({
    title: "The City of Ulfast",
    file: new URL("./golden.json", import.meta.url).pathname,
    campaign: cycle,
    scenario: ulfast,
    standalone: true,
    goldens: ULFAST_GOLDENS,
    world: ulfastWorld,
    play: playGolden,
    opening: {
      title: "starts on stage 1B with City Guard and a different location of each player in the staging area",
      check(state, golden) {
        expect(state.cards[state.questStage ?? ""], golden.name).toMatchObject({ code: STAGE_1, face: "B" });
        expect(cardsOf(state, GUARD).map((card) => card.zone), golden.name).toEqual(["staging"]);
        const places = Object.values(state.cards).filter((card) => card.zone === "staging" && ulfast.cards.some((entry) => entry.code === card.code && entry.searched));
        expect(places.length, golden.name).toBe(golden.seatCount);
        expect(new Set(places.map((card) => card.code)).size, golden.name).toBe(golden.seatCount);
      },
    },
    wins: "ends on stage 4B when City Guard's damage reaches its hit points (it stays in the staging area, Indestructible), settles at once with a score and earns nothing",
    won(state, golden, world) {
      expect(state.stageCleared, golden.name).toBe(true);
      expect(state.cards[state.questStage ?? ""]?.code, golden.name).toBe(STAGE_4);
      const guards = cardsOf(state, GUARD);
      expect(guards.length, golden.name).toBe(1);
      expect(guards[0]?.damage ?? 0, golden.name).toBeGreaterThanOrEqual(world.cards.get(GUARD)?.health ?? Infinity);
      expect(world.cards.get(GUARD)?.health, golden.name).toBeGreaterThan(0);
    },
    lost(state, golden) {
      const seats = state.seats.slice(0, golden.seatCount);
      expect(seats.every((seat) => seat.eliminated), golden.name).toBe(true);
      if (golden.decks === "weak") expect(seats.every((seat) => seat.threat >= 50), golden.name).toBe(true);
      else expect(seats.every((seat) => seat.threat < 50), golden.name).toBe(true);
    },
    checks() {
      it("covers the wins and losses it names: seats, both difficulties and each way to lose", () => {
        const won = ULFAST_GOLDENS.filter((golden) => golden.outcome === "won");
        expect(won.filter((golden) => golden.seatCount === 1).length).toBeGreaterThanOrEqual(1);
        expect(won.filter((golden) => golden.seatCount === 2).length).toBeGreaterThanOrEqual(2);
        expect(new Set(won.map((golden) => golden.difficulty))).toEqual(new Set(["Normal", "Easy"]));
        const lost = ULFAST_GOLDENS.filter((golden) => golden.outcome === "lost");
        expect(lost.some((golden) => golden.decks === "weak")).toBe(true);
        expect(lost.some((golden) => golden.decks === "brittle")).toBe(true);
      });
    },
  });
});
