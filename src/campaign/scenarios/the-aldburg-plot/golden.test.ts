// Rules: rr.setup, rr.winning-the-game, rr.player-elimination, rr.threat-elimination-level, rr.quest-advancement, ltp.scoring (data/rules/entries.json).
import { describe, expect } from "vitest";

import type { ScenarioState } from "../../../rules/core/state.ts";

import { PLOT_GOLDENS, playGolden, plotWorld, type PlotDecks, type PlotGolden } from "../../../../test/scenarios/the-aldburg-plot/game.ts";
import { loadAnyScenario, loadCampaign } from "../../../../scripts/data/load-scenarios.ts";
import { goldenSuite } from "../../../../test/harness/golden-suite.ts";

const cycle = loadCampaign("oaths-of-the-rohirrim");
const plot = loadAnyScenario("the-aldburg-plot");
const zoneOf = (state: ScenarioState, code: string) => Object.values(state.cards).filter((card) => card.code === code).map((card) => card.zone);
// The eight double-sided cards 301018 to 301025: a Clue objective is one shown on its B side and attached to a hero.
const CLUE_CODES = ["301018", "301019", "301020", "301021", "301022", "301023", "301024", "301025"];
const cluesHeld = (state: ScenarioState) => Object.values(state.cards).filter((card) => CLUE_CODES.includes(card.code) && card.face === "B" && card.zone === "attached").length;

// A permanent golden: whole standalone games of The Aldburg Plot played on the scenario's own policy (test/scenarios/the-aldburg-plot/game.ts) on fixed seeds. A cycle has no Campaign Mode, so a win settles at once with a score and earns nothing.
// The wins use the allied decks (a stand-in ally to defend with, as The Horse Lord's Ire's do): Garrison Barracks and The Horse's Tail are explored, the side quests they add are defeated and the enemies they add are defeated, so 4 Clues are held at the end of a round
// (stage 2B), and stage 3B is defeated at the end of a round. The losses are every player's threat at 50 (solo, heroes too small to quest) and every hero dead (two-handed). Update the snapshot only when the change is meant.
describe("The Aldburg Plot golden", () => {
  goldenSuite<PlotGolden, PlotDecks>({
    title: "The Aldburg Plot",
    file: new URL("./golden.json", import.meta.url).pathname,
    campaign: cycle,
    scenario: plot,
    standalone: true,
    goldens: PLOT_GOLDENS,
    world: plotWorld,
    play: playGolden,
    opening: {
      title: "starts at Evil Under the Moon with Garrison Barracks and The Horse's Tail in the staging area, the Clue cards and the side quests set aside, and the enemy the Setup search added in the staging area",
      check(state, golden) {
        expect(state.cards[state.questStage ?? ""]?.code, golden.name).toBe("301035");
        expect(zoneOf(state, "301022"), golden.name).toEqual(["staging"]);
        expect(zoneOf(state, "301023"), golden.name).toEqual(["staging"]);
        for (const code of ["301012", "301014", "301017", "301019", "301020", "301021", "301024", "301025"]) expect(zoneOf(state, code), `${golden.name} ${code}`).toEqual(["setAside"]);
        expect(cluesHeld(state), golden.name).toBe(0);
      },
    },
    wins: "wins when the players defeat stage 3B at the end of a round, settles at once with a score and earns nothing",
    won(state, golden) {
      // Stage 3B: its quest points drop by 5 for each Clue the players hold.
      expect(state.cards[state.questStage ?? ""]?.code, golden.name).toBe("301037");
      expect(cluesHeld(state), golden.name).toBeGreaterThanOrEqual(1);
      // 301018:A:3: the golden that travels to the location Spreading Inferno guards and explores it ends with the Inferno turned over to its Clue side and attached to a hero (only that Forced effect turns it).
      if (golden.inferno) {
        const inferno = Object.values(state.cards).find((card) => card.code === "301018");
        expect([inferno?.face, inferno?.zone], golden.name).toEqual(["B", "attached"]);
      }
    },
    lost(state, golden) {
      const seats = state.seats.slice(0, golden.seatCount);
      expect(seats.every((seat) => seat.eliminated), golden.name).toBe(true);
      // Threat at 50 for every seat, or every hero dead: the stand-in heroes' deck says which.
      const heroes = Object.values(state.cards).filter((card) => card.zone === "heroes");
      expect(golden.decks === "weak" ? seats.every((seat) => seat.threat >= 50) && heroes.length > 0 : heroes.length === 0, golden.name).toBe(true);
    },
  });
});
