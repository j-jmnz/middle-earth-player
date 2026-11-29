// Rules: vom.setup-the-land-of-sorrow, rr.setup, rr.guarded, rr.objective-cards, rr.winning-the-game, rr.player-elimination, rr.threat-elimination-level (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import { SORROW_GOLDENS, playGolden, sorrowWorld, type SorrowDecks, type SorrowGolden } from "../../../../test/scenarios/the-land-of-sorrow/game.ts";
import { cardsUnder } from "../../../rules/core/zones.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { loadAnyScenario, loadCampaign } from "../../../../scripts/data/load-scenarios.ts";
import { goldenSuite } from "../../../../test/harness/golden-suite.ts";

const cycle = loadCampaign("vengeance-of-mordor");
const sorrow = loadAnyScenario("the-land-of-sorrow");

const STAGE_1 = "22135";
const STAGE_2 = "22136";
const CAMPS = ["22121", "22122", "22123"];
const CAPTIVES = ["22124", "22125", "22126"];
const WARDENS = ["22118", "22119", "22120"];
const cardsOf = (state: ScenarioState, codes: readonly string[]) => Object.values(state.cards).filter((card) => codes.includes(card.code));

// A permanent golden: whole standalone games of The Land of Sorrow played by the auto-player (test/scenarios/the-land-of-sorrow/game.ts) on fixed seeds, through a win and through each way to lose.
// A cycle has no Campaign Mode, so a win settles at once with a score and nothing earned. The games pin the path from data/ through stage 1A's Setup (the Camps in the staging area, a random Captive guarded by each and a random
// Warden under it), the Camps explored one by one (each Warden released, beaten and each Captive freed), stage 1B's advance on the third Captive, and stage 2B: the players win by defeating it with no Warden in play. The wins are
// true solo and two-handed on Normal, and true solo on Easy (Easy deals fewer encounter cards); the losses are Edrahil leaving play (the players take the first option at each choice, so a Cruelty of Mordor damages a Captive; Arador and Farin are pinned by spec rows), the
// players' threat reaching 50 and every hero destroyed. Update the snapshot only when the change is meant.
describe("The Land of Sorrow golden", () => {
  goldenSuite<SorrowGolden, SorrowDecks>({
    title: "The Land of Sorrow",
    file: new URL("./golden.json", import.meta.url).pathname,
    campaign: cycle,
    scenario: sorrow,
    standalone: true,
    goldens: SORROW_GOLDENS,
    world: sorrowWorld,
    play: playGolden,
    opening: {
      title: "starts on stage 1 with the three Camps in the staging area, each guarding a different Captive and holding a different Warden faceup under it, out of play, and the Captives and Wardens no longer set aside",
      check(state, golden) {
        expect(state.cards[state.questStage ?? ""], golden.name).toMatchObject({ code: STAGE_1 });
        const camps = cardsOf(state, CAMPS).filter((card) => card.zone === "staging");
        expect(camps, golden.name).toHaveLength(3);
        // Each Camp is attached to the Captive it guards.
        const guarded = camps.map((camp) => state.cards[camp.host ?? ""]?.code);
        expect(new Set(guarded), golden.name).toEqual(new Set(CAPTIVES));
        const under = camps.flatMap((camp) => cardsUnder(state, camp.id).map((id) => state.cards[id]));
        expect(new Set(under.map((card) => card?.code)), golden.name).toEqual(new Set(WARDENS));
        expect(under.every((card) => card?.face === "up"), golden.name).toBe(true);
        expect(cardsOf(state, WARDENS).some((card) => card.zone === "staging" || card.zone === "engaged"), golden.name).toBe(false);
        expect(cardsOf(state, CAPTIVES).every((card) => card.controller == null), golden.name).toBe(true);
      },
    },
    wins: "ends when the players defeat stage 2B with no Warden in play and the three Captives under their control, settles at once with a score and earns nothing",
    won(state, golden) {
      expect(state.stageCleared, golden.name).toBe(true);
      expect(state.lost, golden.name).toBeFalsy();
      expect(state.cards[state.questStage ?? ""]?.code, golden.name).toBe(STAGE_2);
      expect(cardsOf(state, WARDENS).every((card) => card.zone !== "staging" && card.zone !== "engaged"), golden.name).toBe(true);
      expect(cardsOf(state, CAPTIVES).every((card) => card.zone === "play"), golden.name).toBe(true);
      expect(state.seats.slice(0, golden.seatCount).some((seat) => !seat.eliminated), golden.name).toBe(true);
    },
    lost(state, golden) {
      const seats = state.seats.slice(0, golden.seatCount);
      if (golden.lossReason === "No seats remain") expect(seats.every((seat) => seat.eliminated), golden.name).toBe(true);
      if (golden.decks === "weak") expect(seats.every((seat) => seat.threat >= 50), golden.name).toBe(true);
      if (golden.decks === "strong") expect(cardsOf(state, CAPTIVES).some((card) => card.zone !== "play"), golden.name).toBe(true);
    },
    checks() {
      it("covers the wins and losses it names: seats, both difficulties and each way to lose", () => {
        const won = SORROW_GOLDENS.filter((golden) => golden.outcome === "won");
        expect(won.filter((golden) => golden.seatCount === 1).length).toBeGreaterThanOrEqual(1);
        expect(won.filter((golden) => golden.seatCount === 2).length).toBeGreaterThanOrEqual(1);
        expect(new Set(won.map((golden) => golden.difficulty))).toEqual(new Set(["Easy", "Normal"]));
        const lost = SORROW_GOLDENS.filter((golden) => golden.outcome === "lost");
        expect(lost.some((golden) => golden.decks === "weak")).toBe(true);
        expect(lost.some((golden) => golden.decks === "brittle")).toBe(true);
        expect(lost.some((golden) => golden.decks === "strong" && golden.lossReason?.endsWith("left play"))).toBe(true);
      });
    },
  });
});
