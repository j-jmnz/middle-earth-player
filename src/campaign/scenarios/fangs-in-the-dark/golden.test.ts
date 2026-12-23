// Rules: rr.setup, rr.winning-the-game, rr.player-elimination, rr.threat-elimination-level, mec108.time-x, alep.bree-landers-player, alep.bree-landers-deck, docs/scenarios/fell-summer/fangs-in-the-dark.md (data/rules/entries.json).
import { describe, expect } from "vitest";

import { FANGS_GOLDENS, playGolden, fangsWorld, type FangsDecks, type FangsGolden } from "../../../../test/scenarios/fangs-in-the-dark/game.ts";
import { loadAnyScenario, loadCampaign } from "../../../../scripts/data/load-scenarios.ts";
import { goldenSuite } from "../../../../test/harness/golden-suite.ts";
import type { ScenarioState } from "../../../rules/engine/reduce.ts";

const cycle = loadCampaign("fell-summer");
const fangs = loadAnyScenario("fangs-in-the-dark");

const cardsOf = (state: ScenarioState, code: string) => Object.values(state.cards).filter((card) => card.code === code);
const zoneOf = (state: ScenarioState, code: string): string | undefined => cardsOf(state, code)[0]?.zone;
const codeOf = (state: ScenarioState, id: string | null | undefined): string | undefined => (id ? state.cards[id]?.code : undefined);
const counters = (state: ScenarioState): number => cardsOf(state, "309059")[0]?.resources ?? 0;

// A permanent golden: whole standalone games of Fangs in the Dark played by the scenario's policy (test/scenarios/fangs-in-the-dark/game.ts) on fixed seeds, through a win and through each way to lose.
// A cycle has no Campaign Mode, so a win settles at once with a score and nothing earned. The wins are true solo and two-handed, from the Setup through the three stages and Girdley Island to Orc-eyes and Pack Matriarch destroyed;
// the losses are Wolfsbane Jack leaving play, Follow the Trail running out on stage 1 and on stage 3, the threat limit and every hero dead. Update the snapshot only when the change is meant.
describe("Fangs in the Dark golden", () => {
  goldenSuite<FangsGolden, FangsDecks>({
    title: "Fangs in the Dark",
    file: new URL("./golden.json", import.meta.url).pathname,
    campaign: cycle,
    scenario: fangs,
    standalone: true,
    goldens: FANGS_GOLDENS,
    world: fangsWorld,
    play: playGolden,
    opening: {
      title: "starts on The Hunt Begins with Follow the Trail at 3 time counters and a Stalking Wolf for each player staged, Jack in the Bree-landers' seat and Girdley Island and Pack Matriarch set aside",
      check(state, golden) {
        const bree = state.ally!;
        expect(codeOf(state, state.questStage), golden.name).toBe("309071");
        expect(bree, golden.name).toBe(golden.seatCount);
        expect(state.seats[bree]!.heroes.map((id) => codeOf(state, id)), golden.name).toEqual(["309052"]);
        expect([zoneOf(state, "309059"), counters(state)], golden.name).toEqual(["staging", 3]);
        expect(state.staging.map((id) => codeOf(state, id)).filter((code) => code === "309062").length, golden.name).toBeGreaterThanOrEqual(golden.seatCount + 1);
        for (const code of ["309060", "309061"]) expect(zoneOf(state, code), `${golden.name}: ${code}`).toBe("setAside");
      },
    },
    wins: "wins on Caught in the Trap with Orc-eyes and Pack Matriarch in the victory display and Jack in play, settles with a score and earns nothing",
    won(state, golden) {
      expect(state.stageCleared, golden.name).toBe(true);
      expect(codeOf(state, state.questStage), golden.name).toBe("309073");
      for (const code of ["309060~back", "309061"]) expect(zoneOf(state, code), `${golden.name}: ${code}`).toBe("victory");
      expect(zoneOf(state, "309052"), golden.name).toBe("heroes");
    },
    lost(state, golden) {
      if (golden.lossReason === "Wolfsbane Jack left play") expect(zoneOf(state, "309052"), golden.name).not.toBe("heroes");
      if (golden.lossReason === "The last time counter was removed from Follow the Trail") expect(counters(state), golden.name).toBe(0);
      if (golden.decks === "weak" && golden.lossReason === "No seats remain") for (const seat of state.seats.slice(0, golden.seatCount)) expect(seat!.threat, golden.name).toBeGreaterThanOrEqual(50);
      if (golden.decks === "brittle") for (const seat of state.seats.slice(0, golden.seatCount)) expect([seat!.heroes.length, seat!.threat < 50], golden.name).toEqual([0, true]);
    },
  });
});
