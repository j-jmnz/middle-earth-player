// Rules: rr.setup, rr.winning-the-game, rr.player-elimination, rr.threat-elimination-level, ltp.scoring, docs/scenarios/alep-standalone-scenarios/alep-the-hobbit.md (data/rules/entries.json).
import { describe, expect } from "vitest";

import { HOBBIT_GOLDENS, playGolden, hobbitWorld, type HobbitDecks, type HobbitGolden } from "../../../../test/scenarios/alep-the-hobbit/game.ts";
import { loadAnyScenario, loadCampaign } from "../../../../scripts/data/load-scenarios.ts";
import { goldenSuite } from "../../../../test/harness/golden-suite.ts";

const cycle = loadCampaign("alep-standalone-scenarios");
const hobbit = loadAnyScenario("alep-the-hobbit");

// A permanent golden: whole standalone games of The Hobbit played by the auto-player (test/scenarios/alep-the-hobbit/game.ts) on fixed seeds, through a win and through each way to lose.
// A cycle has no Campaign Mode, so a win settles at once with a score and nothing earned. The wins are true solo and two-handed; the losses are fewer than three Riddles, threat 50, every hero destroyed and Bilbo Baggins leaving play. Update the snapshot only when the change is meant.
describe("The Hobbit golden", () => {
  goldenSuite<HobbitGolden, HobbitDecks>({
    title: "The Hobbit",
    file: new URL("./golden.json", import.meta.url).pathname,
    campaign: cycle,
    scenario: hobbit,
    standalone: true,
    goldens: HOBBIT_GOLDENS,
    world: hobbitWorld,
    play: playGolden,
    opening: {
      title: "opens at the first stage, We Must Away (503001), with one boon (503008) in the Boons area",
      check(state, golden) {
        expect(state.cards[state.questStage ?? ""]?.code, golden.name).toBe("503001");
        expect(Object.values(state.cards).filter((card) => card.zone === "boonsArea").map((card) => card.code), golden.name).toEqual(["503008"]);
      },
    },
    wins: "wins when the last stage, Waylaid and Home (503006), is cleared with Bilbo Baggins in play, settles at once with a score and earns nothing",
    won(state, golden) {
      expect(state.stageCleared, golden.name).toBe(true);
      expect(state.cards[state.questStage ?? ""]?.code, golden.name).toBe("503006");
      expect(Object.values(state.cards).some((card) => card.code === "503007" && card.zone === "heroes"), golden.name).toBe(true);
    },
    lost(state, golden) {
      if (golden.lossReason === "Bilbo Baggins left play") expect(Object.values(state.cards).some((card) => card.code === "503007" && card.zone === "heroes"), golden.name).toBe(false);
    },
  });
});
