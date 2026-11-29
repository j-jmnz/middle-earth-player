// Rules: vom.setup-the-fortress-of-nurn, vom.storm-the-castle, vom.power-of-mordor-deck-the-fortress-of-nurn, rr.setup, rr.winning-the-game, rr.player-elimination, rr.threat-elimination-level (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import { NURN_GOLDENS, playGolden, nurnWorld, type NurnDecks, type NurnGolden } from "../../../../test/scenarios/the-fortress-of-nurn/game.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { loadAnyScenario, loadCampaign } from "../../../../scripts/data/load-scenarios.ts";
import { goldenSuite } from "../../../../test/harness/golden-suite.ts";

const cycle = loadCampaign("vengeance-of-mordor");
const nurn = loadAnyScenario("the-fortress-of-nurn");

const STAGE_1 = "22159";
const STAGE_2 = "22160";
const ULCHOR = "22148";
const GUARD = "21058";
const STORM = ["22161", "22162", "22163", "22164"];
const POWER = ["21066", "21067", "21068", "21069", "21070"];
const cardsOf = (state: ScenarioState, code: string) => Object.values(state.cards).filter((card) => card.code === code);

// A permanent golden: whole standalone games of The Fortress of Nurn played by the auto-player (test/scenarios/the-fortress-of-nurn/game.ts) on fixed seeds, through a win and through each way to lose.
// A cycle has no Campaign Mode, so a win settles at once with a score and nothing earned. TODO: say what the games cover. Update the snapshot only when the change is meant.
//
// Open until the goldens are chosen: the suite is skipped, so it writes no golden.json. To finish it, fill NURN_GOLDENS, change `describe.skip` to `describe`, fill the TODOs below, run this file
// (it writes golden.json) and uncomment this scenario's two lines in test/harness/golden-registry.ts (its test fails on a golden.json that is not listed).
// A permanent golden: whole standalone games of The Fortress of Nurn played by the auto-player (test/scenarios/the-fortress-of-nurn/game.ts) on fixed seeds, through a win and through each way to lose.
// A cycle has no Campaign Mode, so a win settles at once with a score and nothing earned. The games pin the path from data/ through stage 1A's Setup (the Power of Mordor deck, one Ulchor's Guard engaged with each player,
// Thane Ulchor and the four Storm the Castle side quests in the staging area, a faceup Power of Mordor card under each side quest), the Castle side quests that open stage 1B, and stage 2B: the players win by destroying
// Thane Ulchor, never by its progress alone. The wins are true solo and two-handed on Normal, and two-handed on Easy (Easy changes the encounter deck and sets aside 3 Ulchor's Guard, not 4); the losses are the players'
// threat at 50 and every hero destroyed. An empty Power of Mordor deck reveals nothing, so no game pins a loss for it. Update the snapshot only when the change is meant.
describe("The Fortress of Nurn golden", () => {
  goldenSuite<NurnGolden, NurnDecks>({
    title: "The Fortress of Nurn",
    file: new URL("./golden.json", import.meta.url).pathname,
    campaign: cycle,
    scenario: nurn,
    standalone: true,
    goldens: NURN_GOLDENS,
    world: nurnWorld,
    play: playGolden,
    opening: {
      title: "starts on stage 1B with Thane Ulchor and the four Storm the Castle side quests in the staging area, a faceup Power of Mordor card under each, one Ulchor's Guard engaged with each player and no deck over 50 cards",
      check(state, golden) {
        expect(state.cards[state.questStage ?? ""], golden.name).toMatchObject({ code: STAGE_1 });
        expect(cardsOf(state, ULCHOR).map((card) => card.zone), golden.name).toEqual(["staging"]);
        for (const code of STORM) expect(cardsOf(state, code).map((card) => card.zone), `${golden.name} ${code}`).toEqual(["staging"]);
        const faceup = Object.values(state.cards).filter((card) => card.zone === "under" && POWER.includes(card.code));
        expect(faceup, golden.name).toHaveLength(4);
        expect(new Set(faceup.map((card) => card.host)), golden.name).toEqual(new Set(STORM.flatMap((code) => cardsOf(state, code).map((card) => card.id))));
        expect(Object.values(state.cards).filter((card) => POWER.includes(card.code) && card.zone === "powerOfMordorDeck"), golden.name).toHaveLength(1);
        const engaged = cardsOf(state, GUARD).filter((card) => card.zone === "engaged");
        expect(engaged, golden.name).toHaveLength(golden.seatCount);
        for (const seat of state.seats.slice(0, golden.seatCount)) expect(seat.deck.length, golden.name).toBeLessThanOrEqual(50);
      },
    },
    wins: "ends when the players destroy Thane Ulchor on stage 2B (the stage holds the win, so its progress alone does not win), settles at once with a score and earns nothing",
    won(state, golden) {
      expect(state.stageCleared, golden.name).toBe(true);
      expect(state.lost, golden.name).toBeFalsy();
      expect(state.cards[state.questStage ?? ""], golden.name).toMatchObject({ code: STAGE_2 });
      expect(cardsOf(state, ULCHOR).map((card) => card.zone), golden.name).toEqual(["victory"]);
    },
    lost(state, golden) {
      const seats = state.seats.slice(0, golden.seatCount);
      expect(seats.every((seat) => seat.eliminated), golden.name).toBe(true);
      if (golden.decks === "weak") expect(seats.every((seat) => seat.threat >= 50), golden.name).toBe(true);
      else expect(seats.every((seat) => seat.threat < 50), golden.name).toBe(true);
    },
    checks({ game }) {
      it("covers the wins and losses it names: seats, both difficulties and each way to lose", () => {
        const won = NURN_GOLDENS.filter((golden) => golden.outcome === "won");
        expect(won.filter((golden) => golden.seatCount === 1).length).toBeGreaterThanOrEqual(1);
        expect(won.filter((golden) => golden.seatCount === 2).length).toBeGreaterThanOrEqual(2);
        expect(new Set(won.map((golden) => golden.difficulty))).toEqual(new Set(["Normal", "Easy"]));
        const lost = NURN_GOLDENS.filter((golden) => golden.outcome === "lost");
        expect(lost.some((golden) => golden.decks === "weak")).toBe(true);
        expect(lost.some((golden) => golden.decks === "brittle")).toBe(true);
      });

      it("22160:B:2 and 22160:B:3 a won game ended on stage 2B with Thane Ulchor destroyed", () => {
        for (const golden of NURN_GOLDENS.filter((item) => item.outcome === "won")) {
          const state = game(golden).state;
          expect(cardsOf(state, STAGE_2).length, golden.name).toBe(1);
          expect(cardsOf(state, ULCHOR)[0]?.zone, golden.name).toBe("victory");
        }
      });

      it("Easy sets aside one Ulchor's Guard fewer than Normal", () => {
        const count = (difficulty: string) => cardsOf(game(NURN_GOLDENS.find((golden) => golden.difficulty === difficulty && golden.seatCount === 2 && golden.outcome === "won")!).state, GUARD).length;
        expect(count("Normal")).toBe(count("Easy") + 1);
      });
    },
  });
});
