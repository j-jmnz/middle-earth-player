// Rules: rr.setup, rr.winning-the-game, rr.player-elimination, rr.threat-elimination-level, rr.quest-advancement, ltp.scoring, alep.wolf-deck; docs/scenarios/fell-summer/sundown-on-the-shire.md (data/rules/entries.json).
import { describe, expect } from "vitest";

import type { ScenarioState } from "../../../rules/core/state.ts";
import { SUNDOWN_GOLDENS, playGolden, sundownWorld, type SundownDecks, type SundownGolden } from "../../../../test/scenarios/sundown-on-the-shire/game.ts";
import { loadAnyScenario, loadCampaign } from "../../../../scripts/data/load-scenarios.ts";
import { goldenSuite } from "../../../../test/harness/golden-suite.ts";

const cycle = loadCampaign("fell-summer");
const sundown = loadAnyScenario("sundown-on-the-shire");

const CHICKENS = ["307067", "307068", "307069", "307070", "307071"];
const codesOf = (state: ScenarioState, ids: readonly string[]) => ids.map((id) => state.cards[id]?.code);
const inPlay = (state: ScenarioState, codes: readonly string[]) => Object.values(state.cards).filter((card) => codes.includes(card.code) && card.zone !== "setAside");
const stageCode = (state: ScenarioState) => state.cards[state.questStage ?? ""]?.code;

// A permanent golden: whole standalone games of Sundown on the Shire played by the auto-player (test/scenarios/sundown-on-the-shire/game.ts) on fixed seeds, through each way to win and to lose.
// A cycle has no Campaign Mode, so a win settles at once with a score and nothing earned. The wins are Packleader defeated as stage 3 ends and stage 4B defeated, each true solo and two-handed; the losses are a Chicken that leaves
// play on stage 1B and on stage 2B, Night on stage 1B, threat 50 and every hero destroyed. Update the snapshot only when the change is meant.
describe("Sundown on the Shire golden", () => {
  goldenSuite<SundownGolden, SundownDecks>({
    title: "Sundown on the Shire",
    file: new URL("./golden.json", import.meta.url).pathname,
    campaign: cycle,
    scenario: sundown,
    standalone: true,
    goldens: SUNDOWN_GOLDENS,
    world: sundownWorld,
    play: playGolden,
    opening: {
      title: "opens on stage 1 with Morning in the staging area, Packleader, Woody End and Sunset set aside, the Wolf deck built and one Chicken for each player",
      check(state, golden) {
        expect(stageCode(state), golden.name).toBe("307099");
        expect(codesOf(state, state.staging), golden.name).toContain("307065");
        for (const code of ["307063", "307064", "307066"]) expect(codesOf(state, state.setAside), golden.name).toContain(code);
        expect(state.piles?.wolfDeck?.length, golden.name).toBeGreaterThan(0);
        expect(inPlay(state, CHICKENS).map((card) => card.controller).sort(), golden.name).toEqual(Array.from({ length: golden.seatCount }, (_, seat) => seat));
      },
    },
    wins: (golden) => (golden.policy?.hunt ? "wins with Packleader defeated at the end of stage 3" : "wins when stage 4B is defeated") + ", settles at once with a score and earns nothing",
    won(state, golden) {
      expect(stageCode(state), golden.name).toBe(golden.policy?.hunt ? "307101" : "307102");
      expect(codesOf(state, state.victory).includes("307063"), golden.name).toBe(Boolean(golden.policy?.hunt));
    },
    lost(state, golden) {
      const seats = state.seats.slice(0, golden.seatCount);
      if (golden.lossReason === "Night is in play") expect(codesOf(state, state.staging), golden.name).toContain("307066");
      else if (golden.lossReason === "No seats remain") expect(golden.decks === "weak" ? seats.every((seat) => seat.threat >= 50) : seats.every((seat) => seat.heroes.length === 0), golden.name).toBe(true);
      else expect(stageCode(state), golden.name).toBe(golden.name.endsWith("stage 1") ? "307099" : "307100");
    },
  });
});
