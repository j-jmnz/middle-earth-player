// Rules: vom.setup-challenge-of-the-wainriders, vom.the-circuit, vom.race-keyword, vom.racing-x-tests, rr.setup, rr.winning-the-game, rr.player-elimination, rr.threat-elimination-level (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import { WAINRIDERS_GOLDENS, playGolden, wainridersWorld, type WainridersDecks, type WainridersGolden } from "../../../../test/scenarios/challenge-of-the-wainriders/game.ts";
import { circuitOn, circuitView } from "../../../rules/families/mordor/circuit.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { loadAnyScenario, loadCampaign } from "../../../../scripts/data/load-scenarios.ts";
import { goldenSuite } from "../../../../test/harness/golden-suite.ts";

const cycle = loadCampaign("vengeance-of-mordor");
const wainriders = loadAnyScenario("challenge-of-the-wainriders");

const STAGE_1 = "22075";
const WAINRIDERS = "22064";
const CHALLENGERS = "22065";
const CHAMPION = "22066";
const cardsOf = (state: ScenarioState, code: string) => Object.values(state.cards).filter((card) => card.code === code);

// A permanent golden: whole standalone games of Challenge of the Wainriders played by the auto-player (test/scenarios/challenge-of-the-wainriders/game.ts) on fixed seeds, through a win and through each way to lose.
// A cycle has no Campaign Mode, so a win settles at once with a score and nothing earned. The games pin the path from data/ through stage 1A's Setup (the circuit, the two objectives and Wainrider Champion in the staging area, a
// different location of each other player), the racing tests of the six race stages with their failure effects, The Wainriders' damage and advance, and the end: The Challengers win only by going through the twelfth stage
// (two circuits) while The Wainriders have not. The wins are true solo and two-handed, on Normal and Easy; the losses are The Wainriders' second circuit, the players' threat at 50 and every hero destroyed.
// Update the snapshot only when the change is meant.
describe("Challenge of the Wainriders golden", () => {
  goldenSuite<WainridersGolden, WainridersDecks>({
    title: "Challenge of the Wainriders",
    file: new URL("./golden.json", import.meta.url).pathname,
    campaign: cycle,
    scenario: wainriders,
    standalone: true,
    goldens: WAINRIDERS_GOLDENS,
    world: wainridersWorld,
    play: playGolden,
    opening: {
      title: "starts on stage 1 with the circuit built, both objectives and Wainrider Champion in the staging area and a different location of each other player",
      check(state, golden, world) {
        expect(state.cards[state.questStage ?? ""], golden.name).toMatchObject({ code: STAGE_1, face: "B" });
        expect(circuitOn(state), golden.name).toBe(true);
        const view = circuitView(state, world.ctx);
        expect(view, golden.name).toMatchObject({ challengers: 0, wainriders: 0 });
        for (const code of [WAINRIDERS, CHALLENGERS, CHAMPION]) expect(cardsOf(state, code).map((card) => card.zone), `${golden.name} ${code}`).toEqual(["staging"]);
        const places = Object.values(state.cards).filter((card) => card.zone === "staging" && wainriders.cards.some((entry) => entry.code === card.code && entry.searched));
        expect(places.length, golden.name).toBe(golden.seatCount - 1);
        expect(new Set(places.map((card) => card.code)).size, golden.name).toBe(golden.seatCount - 1);
      },
    },
    wins: "ends when The Challengers go through their twelfth stage (two circuits) before The Wainriders, settles at once with a score and earns nothing",
    won(state, golden, world) {
      const view = circuitView(state, world.ctx);
      expect(state.stageCleared, golden.name).toBe(true);
      expect(state.lost, golden.name).toBeFalsy();
      expect(view?.challengers, golden.name).toBe(view ? view.laps * view.lap : -1);
      expect(view?.wainriders, golden.name).toBeLessThan(view ? view.laps * view.lap : 0);
    },
    lost(state, golden, world) {
      const seats = state.seats.slice(0, golden.seatCount);
      if (golden.decks === "weak") {
        expect(seats.every((seat) => seat.eliminated), golden.name).toBe(true);
        expect(seats.every((seat) => seat.threat >= 50), golden.name).toBe(true);
      } else if (golden.decks === "brittle") {
        expect(seats.every((seat) => seat.eliminated), golden.name).toBe(true);
        expect(seats.every((seat) => seat.threat < 50), golden.name).toBe(true);
      } else {
        const view = circuitView(state, world.ctx);
        expect(view?.wainriders, golden.name).toBe(view ? view.laps * view.lap : -1);
        expect(view?.challengers, golden.name).toBeLessThan(view ? view.laps * view.lap : 0);
        expect(seats.some((seat) => !seat.eliminated), golden.name).toBe(true);
      }
    },
    checks() {
      it("covers the wins and losses it names: seats, both difficulties and each way to lose", () => {
        const won = WAINRIDERS_GOLDENS.filter((golden) => golden.outcome === "won");
        expect(won.filter((golden) => golden.seatCount === 1).length).toBeGreaterThanOrEqual(1);
        expect(won.filter((golden) => golden.seatCount === 2).length).toBeGreaterThanOrEqual(2);
        expect(new Set(won.map((golden) => golden.difficulty))).toEqual(new Set(["Easy", "Normal"]));
        const lost = WAINRIDERS_GOLDENS.filter((golden) => golden.outcome === "lost");
        expect(lost.some((golden) => golden.lossReason?.startsWith("The Wainriders"))).toBe(true);
        expect(lost.some((golden) => golden.decks === "weak")).toBe(true);
        expect(lost.some((golden) => golden.decks === "brittle")).toBe(true);
      });
    },
  });
});
