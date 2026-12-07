// Rules: TODO name the rule ids the scenario implements (data/rules/entries.json).
import { describe, expect } from "vitest";

import { ERELAS_GOLDENS, playGolden, erelasWorld, type ErelasDecks, type ErelasGolden } from "../../../../test/scenarios/ambush-at-erelas/game.ts";
import { loadAnyScenario, loadCampaign } from "../../../../scripts/data/load-scenarios.ts";
import { goldenSuite } from "../../../../test/harness/golden-suite.ts";

const cycle = loadCampaign("oaths-of-the-rohirrim");
const erelas = loadAnyScenario("ambush-at-erelas");

// A permanent golden: whole standalone games of Ambush at Erelas played by the auto-player (test/scenarios/ambush-at-erelas/game.ts) on fixed seeds, through a win and through each way to lose.
// A cycle has no Campaign Mode, so a win settles at once with a score and nothing earned. TODO: say what the games cover. Update the snapshot only when the change is meant.
//
// Open until the goldens are chosen: the suite is skipped, so it writes no golden.json. To finish it, fill ERELAS_GOLDENS, change `describe.skip` to `describe`, fill the TODOs below, run this file
// (it writes golden.json) and uncomment this scenario's two lines in test/harness/golden-registry.ts (its test fails on a golden.json that is not listed).
describe.skip("Ambush at Erelas golden (open: scaffold)", () => {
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
      title: "TODO: starts with (the staging area, the cards set aside, the encounter deck, the quest stage)",
      check(state, golden) {
        // TODO: the opening the Setup leaves.
        expect(state.questStage, golden.name).toBeTruthy();
      },
    },
    wins: "TODO: wins when ..., settles with a score and earns nothing",
    won(state) {
      // TODO: the stage the game ended on.
      expect(state.stageCleared).toBe(true);
    },
  });
});
