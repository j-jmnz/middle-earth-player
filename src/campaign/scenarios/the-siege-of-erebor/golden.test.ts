// Rules: rr.setup, rr.winning-the-game, rr.player-elimination, rr.threat-elimination-level, ltp.scoring, alep.multiple-stages, alep.west-and-east, alep.abandoning-a-main-quest, docs/scenarios/alep-standalone-scenarios/the-siege-of-erebor.md (data/rules/entries.json).
import { describe, expect } from "vitest";

import { EREBOR_GOLDENS, playGolden, ereborWorld, type EreborDecks, type EreborGolden } from "../../../../test/scenarios/the-siege-of-erebor/game.ts";
import { loadAnyScenario, loadCampaign } from "../../../../scripts/data/load-scenarios.ts";
import { goldenSuite } from "../../../../test/harness/golden-suite.ts";

const cycle = loadCampaign("alep-standalone-scenarios");
const erebor = loadAnyScenario("the-siege-of-erebor");

// A permanent golden: whole standalone games of The Siege of Erebor played by the auto-player (test/scenarios/the-siege-of-erebor/game.ts) on fixed seeds, through a win and through each way to lose.
// A cycle has no Campaign Mode, so a win settles at once with a score and nothing earned. The wins are true solo and two-handed (the players at different stages for some rounds) on Easy and Normal: the players stay ahead of the
// damage on the four main quests until Hold the North holds 8 progress tokens with fewer enemies in play than stages. The losses are Erebor abandoned, every player's threat at 50 (heroes too small to quest) and every hero
// destroyed. Update the snapshot only when the change is meant.
describe("The Siege of Erebor golden", () => {
  goldenSuite<EreborGolden, EreborDecks>({
    title: "The Siege of Erebor",
    file: new URL("./golden.json", import.meta.url).pathname,
    campaign: cycle,
    scenario: erebor,
    standalone: true,
    goldens: EREBOR_GOLDENS,
    world: ereborWorld,
    play: playGolden,
    opening: {
      title: "opens with four stages in a line, Erebor (5) to The Eastern Defenses (2), side B up, Hold the North and Eastern Assault in play outside them and the players at the first stage",
      check(state, golden) {
        const siege = state.siege;
        expect(siege?.stages.map((stage) => stage.num), golden.name).toEqual([5, 4, 3, 2]);
        expect(siege?.stages.map((stage) => state.cards[stage.quest ?? ""]?.code), golden.name).toEqual(["502005", "502004", "502003", "502002"]);
        expect(siege?.stages.every((stage) => state.cards[stage.quest ?? ""]?.face === "B"), golden.name).toBe(true);
        expect(state.separate, golden.name).toBe(true);
        const codeZone = (code: string) => Object.values(state.cards).find((card) => card.code === code)?.zone;
        expect(codeZone("502006"), golden.name).toBe("modeCard");
        expect(codeZone("502007"), golden.name).toBe("modeCard");
        // The Riverlands' active location is the extra Desolation of Smaug; Erebor and Dale hold Iron Hills Reinforcements.
        expect(state.cards[siege?.stages[2]?.active ?? ""]?.code, golden.name).toBe("502023");
        expect(Object.values(state.cards).find((card) => card.code === "502007")?.face, golden.name).toBe(golden.difficulty === "Easy" ? "B" : "A");
      },
    },
    wins: "wins when Hold the North holds 8 progress tokens and fewer enemies are in play than stages, settles at once with a score and earns nothing",
    won(state, golden) {
      const north = Object.values(state.cards).find((card) => card.code === "502006");
      expect(north?.progress, golden.name).toBeGreaterThanOrEqual(8);
      // Erebor stands and every player is alive.
      expect(state.siege?.stages[0]?.gone, golden.name).toBeUndefined();
      expect(state.seats.slice(0, golden.seatCount).every((seat) => !seat.eliminated), golden.name).toBe(true);
    },
    lost(state, golden) {
      const seats = state.seats.slice(0, golden.seatCount);
      if (golden.decks === "weak") expect(seats.every((seat) => seat.threat >= 50), golden.name).toBe(true);
      else if (golden.decks === "brittle") expect(seats.every((seat) => seat.eliminated), golden.name).toBe(true);
      else expect(state.lossReason, golden.name).toContain("Erebor");
    },
  });
});
