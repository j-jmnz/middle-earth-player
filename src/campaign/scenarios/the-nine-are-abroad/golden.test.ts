// Rules: rr.setup, rr.winning-the-game, rr.player-elimination, rr.threat-elimination-level, rr.quest-advancement, ltp.scoring, alep.middle-earth-map, alep.exploring-middle-earth, alep.investigate-rumors, docs/scenarios/alep-standalone-scenarios/the-nine-are-abroad.md (data/rules/entries.json).
import { describe, expect } from "vitest";

import { ABROAD_GOLDENS, playGolden, abroadWorld, type AbroadDecks, type AbroadGolden } from "../../../../test/scenarios/the-nine-are-abroad/game.ts";
import { loadAnyScenario, loadCampaign } from "../../../../scripts/data/load-scenarios.ts";
import { goldenSuite } from "../../../../test/harness/golden-suite.ts";

const cycle = loadCampaign("alep-standalone-scenarios");
const abroad = loadAnyScenario("the-nine-are-abroad");

// A permanent golden: whole standalone games of The Nine are Abroad played by the auto-player (test/scenarios/the-nine-are-abroad/game.ts) on fixed seeds, through a win and through each way to lose.
// A cycle has no Campaign Mode, so a win settles at once with a score and nothing earned. The wins are true solo and two-handed on Normal and two-handed on Easy: the group lays the map and starts on the region
// that shares the most Traits with its heroes, moves to the regions the locations lie on, explores them and investigates rumors until a third token on a region brings a Nazgûl, then moves to the Witch-king (Chief of the Nine) and
// defeats it. The losses are every player's threat at 50 (heroes too small to quest) and every hero destroyed. Update the snapshot only when the change is meant.
describe("The Nine are Abroad golden", () => {
  goldenSuite<AbroadGolden, AbroadDecks>({
    title: "The Nine are Abroad",
    file: new URL("./golden.json", import.meta.url).pathname,
    campaign: cycle,
    scenario: abroad,
    standalone: true,
    goldens: ABROAD_GOLDENS,
    world: abroadWorld,
    play: playGolden,
    opening: {
      title: "opens with Search for the Nine as the stage, the ten Regions laid in a 3 by 4 map with the group on one, Shadows of Terror and Dúnedain Tracker in play, Chief of the Nine set aside and a location for each player in the staging area",
      check(state, golden) {
        const code = (id: string | null | undefined) => state.cards[id ?? ""]?.code;
        expect(code(state.questStage), golden.name).toBe("501011");
        expect(state.regions?.cells.map(code), golden.name).toEqual(["501001", "501002", "501003", "501004", "501005", "501006", undefined, "501007", "501008", undefined, "501009", "501010"]);
        expect(state.regions?.cells.filter((id) => id).every((id) => state.cards[id!]?.zone === "regionMap"), golden.name).toBe(true);
        expect(state.regions?.cells, golden.name).toContain(state.regions?.current);
        expect(Object.values(state.cards).filter((card) => card.code === "501014" || card.code === "501015").map((card) => card.zone), golden.name).toEqual(["play", "play"]);
        expect(state.setAside.map(code), golden.name).toEqual(["501013"]);
        // Each player found one of the seven non-unique locations (The Anduin River, Shores of Belegaer, Old North-South Road).
        expect(state.staging, golden.name).toHaveLength(golden.seatCount);
        expect(state.staging.every((id) => ["501040", "501041", "501042"].includes(code(id) ?? "")), golden.name).toBe(true);
        expect(state.encounterDeck.some((id) => /^50101[345]$/.test(code(id) ?? "")), golden.name).toBe(false);
      },
    },
    wins: "wins when no Nazgûl enemy is left in play after the Witch-king is defeated, settles at once with a score and earns nothing",
    won(state, golden, world) {
      expect(state.cards[state.questStage ?? ""]?.code, golden.name).toBe("501012");
      expect(state.stageCleared, golden.name).toBe(true);
      // Every Nazgûl left the staging area and the engaged zones, and Chief of the Nine left play with the Witch-king.
      const nazgul = Object.values(state.cards).filter((card) => (world.cards.get(card.code)?.traits ?? []).includes("Nazgûl"));
      expect(nazgul.length, golden.name).toBeGreaterThan(0);
      expect(nazgul.filter((card) => card.zone === "staging" || card.zone === "engaged"), golden.name).toEqual([]);
      expect(Object.values(state.cards).find((card) => card.code === "501013")?.zone, golden.name).toBe("encounterDiscard");
      expect(state.regions?.nazgul.length, golden.name).toBeGreaterThan(0);
    },
    lost(state, golden) {
      const seats = state.seats.slice(0, golden.seatCount);
      if (golden.decks === "weak") expect(seats.every((seat) => seat.threat >= 50), golden.name).toBe(true);
      else expect(seats.every((seat) => seat.eliminated), golden.name).toBe(true);
    },
  });
});
