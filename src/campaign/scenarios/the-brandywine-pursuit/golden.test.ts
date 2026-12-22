// Rules: rr.setup, rr.winning-the-game, rr.player-elimination, rr.threat-elimination-level, rr.quest-advancement, ltp.scoring, alep.river-deck; docs/scenarios/fell-summer/the-brandywine-pursuit.md (data/rules/entries.json).
import { describe, expect } from "vitest";

import type { ScenarioState } from "../../../rules/core/state.ts";
import type { ReduceContext } from "../../../rules/engine/reduce.ts";
import { PURSUIT_GOLDENS, playGolden, pursuitWorld, type PursuitDecks, type PursuitGolden } from "../../../../test/scenarios/the-brandywine-pursuit/game.ts";
import { loadAnyScenario, loadCampaign } from "../../../../scripts/data/load-scenarios.ts";
import { goldenSuite } from "../../../../test/harness/golden-suite.ts";

const cycle = loadCampaign("fell-summer");
const pursuit = loadAnyScenario("the-brandywine-pursuit");

const RAFT = "310085";
const DROGO = "310086";
const codesOf = (state: ScenarioState, ids: readonly string[]) => ids.map((id) => state.cards[id]?.code);
const cardsOf = (state: ScenarioState, code: string) => Object.values(state.cards).filter((card) => card.code.startsWith(code) && card.zone !== "setAside");
const stageCode = (state: ScenarioState) => state.cards[state.questStage ?? ""]?.code;
const enemies = (state: ScenarioState, ctx: ReduceContext) => [...state.staging, ...state.seats.flatMap((seat) => seat.engaged)].filter((id) => ctx.cards.get(state.cards[id]?.code ?? "")?.type === "enemy");

// A permanent golden: whole standalone games of The Brandywine Pursuit played by the auto-player (test/scenarios/the-brandywine-pursuit/game.ts) on fixed seeds, through each way to win and to lose.
// A cycle has no Campaign Mode, so a win settles at once with a score and nothing earned. Update the snapshot only when the change is meant.
describe("The Brandywine Pursuit golden", () => {
  goldenSuite<PursuitGolden, PursuitDecks>({
    title: "The Brandywine Pursuit",
    file: new URL("./golden.json", import.meta.url).pathname,
    campaign: cycle,
    scenario: pursuit,
    standalone: true,
    goldens: PURSUIT_GOLDENS,
    world: pursuitWorld,
    play: playGolden,
    opening: {
      title: "opens on stage 1 with Girdley Island Shores active, a Raft of 15 tokens for each player, Drogo with the first player, 1 Brigand a player in staging, the River deck built and Sarn Ford set aside",
      check(state, golden) {
        expect(stageCode(state), golden.name).toBe("310108");
        expect(state.cards[state.activeLocation ?? ""]?.code, golden.name).toBe("310088");
        expect(cardsOf(state, RAFT).map((card) => [card.controller, card.resources]).sort(), golden.name).toEqual(Array.from({ length: golden.seatCount }, (_, seat) => [seat, 15]));
        expect(cardsOf(state, DROGO).map((card) => card.controller), golden.name).toEqual([0]);
        expect(state.staging, golden.name).toHaveLength(golden.seatCount);
        expect(state.piles?.riverDeck, golden.name).toHaveLength(8);
        expect(codesOf(state, state.setAside), golden.name).toContain("310087");
      },
    },
    wins: "wins at Sarn Ford with no enemy left in play, settles at once with a score and earns nothing",
    won(state, golden, world) {
      expect(stageCode(state), golden.name).toBe("310110");
      expect(enemies(state, world.ctx), golden.name).toHaveLength(0);
    },
    lost(state, golden) {
      const seats = state.seats.slice(0, golden.seatCount);
      // Drowned on his Drowning side, or discarded from the Boating side.
      if (golden.lossReason === "Drogo Baggins left play") expect(cardsOf(state, DROGO).map((card) => [card.code, card.zone]), golden.name).toEqual([[golden.name.endsWith("drowns") ? `${DROGO}~back` : DROGO, "encounterDiscard"]]);
      else expect(golden.decks === "weak" ? seats.every((seat) => seat.threat >= 50) : seats.every((seat) => seat.heroes.length === 0), golden.name).toBe(true);
    },
  });
});
