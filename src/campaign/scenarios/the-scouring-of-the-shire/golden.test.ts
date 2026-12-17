// Rules: rr.setup, rr.winning-the-game, rr.player-elimination, rr.threat-elimination-level, rr.quest-advancement, ltp.scoring, alep.sharkey-deck, alep.saga-rules-the-scouring-of-the-shire, docs/scenarios/alep-standalone-scenarios/the-scouring-of-the-shire.md (data/rules/entries.json).
import { describe, expect } from "vitest";

import { SHIRE_GOLDENS, playGolden, shireWorld, type ShireDecks, type ShireGolden } from "../../../../test/scenarios/the-scouring-of-the-shire/game.ts";
import { loadAnyScenario, loadCampaign } from "../../../../scripts/data/load-scenarios.ts";
import { goldenSuite } from "../../../../test/harness/golden-suite.ts";

const cycle = loadCampaign("alep-standalone-scenarios");
const shire = loadAnyScenario("the-scouring-of-the-shire");

// A permanent golden: whole standalone games of The Scouring of the Shire played by the auto-player (test/scenarios/the-scouring-of-the-shire/game.ts) on fixed seeds, through a win and through each way to lose.
// A cycle has no Campaign Mode, so a win settles at once with a score and nothing earned. The wins are true solo and two-handed on Normal and solo on Easy: Frodo Baggins is the first player's hero, the players quest to 12 progress on
// Escorted "Prisoners", travel to and explore Three-farthing Stone, raise the Shire, destroy every Ruffian together at the Battle of Bywater, then choose Gríma's Choice, which discards Saruman, and defeat The Very Last Stroke.
// The losses are every player's threat at 50 (heroes too small to quest), every hero destroyed and Frodo Baggins leaving play. Update the snapshot only when the change is meant.
describe("The Scouring of the Shire golden", () => {
  goldenSuite<ShireGolden, ShireDecks>({
    title: "The Scouring of the Shire",
    file: new URL("./golden.json", import.meta.url).pathname,
    campaign: cycle,
    scenario: shire,
    standalone: true,
    goldens: SHIRE_GOLDENS,
    world: shireWorld,
    play: playGolden,
    opening: {
      title: "opens with Frodo Baggins in front of the first player's heroes, Many Partings as the stage, the five Sharkey cards in their own deck, Saruman, the Gate, the Stone and the eight side quests set aside and an empty staging area",
      check(state, golden) {
        const cards = Object.values(state.cards);
        expect(state.cards[state.questStage ?? ""]?.code, golden.name).toBe("500001");
        const hero = state.cards[state.seats[0]?.heroes[0] ?? ""];
        expect(hero?.code, golden.name).toBe("500006");
        expect(hero?.controller, golden.name).toBe(0);
        expect(cards.filter((card) => card.zone === "sharkeyDeck").map((card) => card.code).sort(), golden.name).toEqual(["500010", "500011", "500012", "500013", "500014"]);
        expect(state.setAside.map((id) => state.cards[id]?.code).sort(), golden.name).toEqual(["500007", "500008", "500009", "500015", "500016", "500017", "500018", "500019", "500020", "500021", "500022"]);
        expect(state.staging, golden.name).toHaveLength(0);
        expect(state.questDeck.map((id) => state.cards[id]?.code), golden.name).toEqual(["500002", "500003", "500004", "500005"]);
        expect(state.encounterDeck.some((id) => /^5000(1[0-4])$/.test(state.cards[id]?.code ?? "")), golden.name).toBe(false);
      },
    },
    wins: "wins when The Very Last Stroke is defeated (Gríma's Choice discards Saruman first), settles at once with a score and earns nothing",
    won(state, golden) {
      expect(state.cards[state.questStage ?? ""]?.code, golden.name).toBe("500005");
      expect(state.stageCleared, golden.name).toBe(true);
      // Saruman left play and Frodo Baggins is still in it.
      const saruman = Object.values(state.cards).find((card) => card.code === "500007");
      expect(saruman?.zone, golden.name).toBe("encounterDiscard");
      expect(Object.values(state.cards).find((card) => card.code === "500006")?.zone, golden.name).toBe("heroes");
      // Three-farthing Stone was explored on the way.
      expect(Object.values(state.cards).find((card) => card.code === "500009")?.zone, golden.name).toBe("victory");
    },
    lost(state, golden) {
      const seats = state.seats.slice(0, golden.seatCount);
      if (golden.decks === "frodo") expect(state.lossReason, golden.name).toContain("Frodo Baggins");
      else if (golden.decks === "weak") expect(seats.every((seat) => seat.threat >= 50), golden.name).toBe(true);
      else expect(seats.every((seat) => seat.eliminated), golden.name).toBe(true);
    },
  });
});
