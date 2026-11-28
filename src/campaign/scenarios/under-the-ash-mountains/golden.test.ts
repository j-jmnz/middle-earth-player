// Rules: vom.setup-under-the-ash-mountains, rr.setup, rr.winning-the-game, rr.running-out-of-cards, rr.player-elimination, rr.threat-elimination-level (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import { MOUNTAINS_GOLDENS, playGolden, mountainsWorld, type MountainsDecks, type MountainsGolden } from "../../../../test/scenarios/under-the-ash-mountains/game.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { questPointsOf } from "../../../rules/quest/quest.ts";
import { loadAnyScenario, loadCampaign } from "../../../../scripts/data/load-scenarios.ts";
import { goldenSuite } from "../../../../test/harness/golden-suite.ts";

const cycle = loadCampaign("vengeance-of-mordor");
const mountains = loadAnyScenario("under-the-ash-mountains");

const STAGE_1 = "22106";
const STAGE_2 = "22107";
const PATROL = "22099";
const SIDE_QUESTS = ["22092", "22093", "22094", "21065"];
const cardsOf = (state: ScenarioState, code: string) => Object.values(state.cards).filter((card) => card.code === code);

// A permanent golden: whole standalone games of Under the Ash Mountains played by the auto-player (test/scenarios/under-the-ash-mountains/game.ts) on fixed seeds, through a win and through each way to lose.
// A cycle has no Campaign Mode, so a win settles at once with a score and nothing earned. The games pin the path from data/ through stage 1A's Setup (decks trimmed to 40 cards, Torech Gorgor Patrol and the side quest found in the
// encounter deck in the staging area, a different location of each other player), the Patrol (one in the staging pile and, on Normal only, one in the encounter deck), the end of the round discard of 22106:B:2, and stage 2B:
// the players win by defeating it. The wins are true solo and two-handed, on Normal and Easy; the losses are the decks running out and every hero destroyed. The players' threat never reaches 50 before a deck is empty,
// so no game pins that loss. Update the snapshot only when the change is meant.
describe("Under the Ash Mountains golden", () => {
  goldenSuite<MountainsGolden, MountainsDecks>({
    title: "Under the Ash Mountains",
    file: new URL("./golden.json", import.meta.url).pathname,
    campaign: cycle,
    scenario: mountains,
    standalone: true,
    goldens: MOUNTAINS_GOLDENS,
    world: mountainsWorld,
    play: playGolden,
    opening: {
      title: "starts on stage 1 with Torech Gorgor Patrol, a side quest and a different location of each other player in the staging area, and no deck over 40 cards",
      check(state, golden, world) {
        expect(state.cards[state.questStage ?? ""], golden.name).toMatchObject({ code: STAGE_1 });
        const patrols = cardsOf(state, PATROL);
        expect(patrols.filter((card) => card.zone === "staging").length, golden.name).toBe(1);
        expect(patrols.length, golden.name).toBe(golden.difficulty === "Easy" ? 1 : 2);
        const sides = Object.values(state.cards).filter((card) => SIDE_QUESTS.includes(card.code) && card.zone === "staging");
        expect(sides.length, golden.name).toBe(1);
        const places = Object.values(state.cards).filter((card) => card.zone === "staging" && world.ctx.cards.get(card.code)?.type === "location");
        expect(places.length, golden.name).toBe(golden.seatCount - 1);
        expect(new Set(places.map((card) => card.code)).size, golden.name).toBe(golden.seatCount - 1);
        for (const seat of state.seats.slice(0, golden.seatCount)) expect(seat.deck.length, golden.name).toBeLessThanOrEqual(40);
      },
    },
    wins: "ends when the players defeat stage 2B, settles at once with a score and earns nothing",
    won(state, golden, world) {
      expect(state.stageCleared, golden.name).toBe(true);
      expect(state.lost, golden.name).toBeFalsy();
      const stage = state.cards[state.questStage ?? ""];
      expect(stage?.code, golden.name).toBe(STAGE_2);
      expect(stage?.progress ?? 0, golden.name).toBeGreaterThanOrEqual(stage ? (questPointsOf(state, stage, world.ctx.cards) ?? 0) : Infinity);
      expect(state.seats.slice(0, golden.seatCount).some((seat) => !seat.eliminated), golden.name).toBe(true);
    },
    lost(state, golden) {
      const seats = state.seats.slice(0, golden.seatCount);
      expect(seats.every((seat) => seat.eliminated), golden.name).toBe(true);
      expect(seats.every((seat) => seat.threat < 50), golden.name).toBe(true);
      if (golden.decks === "weak") expect(seats.every((seat) => seat.deck.length === 0), golden.name).toBe(true);
    },
    checks() {
      it("covers the wins and losses it names: seats, both difficulties and each way to lose", () => {
        const won = MOUNTAINS_GOLDENS.filter((golden) => golden.outcome === "won");
        expect(won.filter((golden) => golden.seatCount === 1).length).toBeGreaterThanOrEqual(1);
        expect(won.filter((golden) => golden.seatCount === 2).length).toBeGreaterThanOrEqual(2);
        expect(new Set(won.map((golden) => golden.difficulty))).toEqual(new Set(["Easy", "Normal"]));
        const lost = MOUNTAINS_GOLDENS.filter((golden) => golden.outcome === "lost");
        expect(lost.some((golden) => golden.decks === "weak")).toBe(true);
        expect(lost.some((golden) => golden.decks === "brittle")).toBe(true);
      });
    },
  });
});
