// The player cards of A Long-extended Party's later packs as data (docs/scenarios/alep-player-cards.md): the packs with no scenario yet carry only the cards the packs'
// RingsDB lists, and the standalone scenarios' packs all their cards, each with the publisher as origin. A card only its scenario deals or names stays in the data and is not deck-legal; an official card a pack lists
// again keeps its official record with no ALeP printing.
import { describe, expect, it } from "vitest";

import { loadCards } from "./load-cards.ts";

const cards = loadCards();
const inPack = (pack: string) => cards.filter((card) => card.printings.some((printing) => printing.pack === pack));

const PACKS = {
  // The five standalone scenarios are full products: every card their scenario deals is in the data and only the player cards are deck-legal.
  TSotS: { prefix: "500", total: 42, playable: [] },
  TNaA: { prefix: "501", total: 53, playable: ["501053"] },
  TSoEr: { prefix: "502", total: 34, playable: ["502993"] },
  TSR: { prefix: "307", total: 23, playable: Array.from({ length: 22 }, (_, i) => `3070${String(i + 1).padStart(2, "0")}`) },
  THo: { prefix: "503", total: 71, playable: ["503069"] },
  SNiB: { prefix: "308", total: 11, playable: Array.from({ length: 11 }, (_, i) => `3080${String(i + 1).padStart(2, "0")}`) },
  FitD: { prefix: "309", total: 14, playable: Array.from({ length: 14 }, (_, i) => `3090${String(i + 37)}`).filter((code) => code !== "309046" && code !== "309047") },
  TMoG: { prefix: "505", total: 62, playable: ["505001", "505002", "505003", "505004", "505062"] },
  TMoG2: { prefix: "506", total: 29, playable: [] },
  TBP: { prefix: "310", total: 11, playable: Array.from({ length: 11 }, (_, i) => `3100${String(i + 74)}`) },
} as const;

describe("the player cards of the later ALeP packs", () => {
  it.each(Object.entries(PACKS))("%s holds its cards with the publisher as origin, no RingsDB picture path and the deck-legal ones its list gives", (pack, want) => {
    const list = inPack(pack);
    expect(list).toHaveLength(want.total);
    for (const card of list) {
      expect(card.code.startsWith(want.prefix), card.name).toBe(true);
      expect(card.origin?.publisher, card.name).toBe("alep");
      expect(card.imagesrc, card.name).toBeNull();
      expect(card.printings, card.name).toHaveLength(1);
    }
    expect(
      list
        .filter((card) => card.deckLegal !== false)
        .map((card) => card.code)
        .sort(),
    ).toEqual([...want.playable].sort());
  });

  it("keeps Ring Wall A and B (Cannot be included in a deck), the treasures, the Thorin's Company contract, Master Burglar and the Hobbit heroes of a scenario out of the deck pool", () => {
    const out = cards.filter((card) => card.deckLegal === false && card.origin?.publisher === "alep").map((card) => card.code);
    for (const code of ["503007", "503008", "503023", "503070", "503071", "505009", "505018", "307023", "309046", "309047"]) expect(out, code).toContain(code);
  });

  it("reads Hungry Creature from its picture as an enemy", () => {
    expect(cards.find((card) => card.code === "307023")?.type).toBe("enemy");
  });

  it("reads the Player Objective type on the five objectives and Fulfil Your Oath as a player side quest", () => {
    const objectives = cards.filter((card) => card.type === "player-objective").map((card) => card.code);
    expect(objectives.sort()).toEqual(["307021", "308011", "309050", "310084"]);
    expect(cards.find((card) => card.code === "309049")?.type).toBe("player-side-quest");
  });

  it("keeps the official cards the ALeP packs list with no ALeP printing", () => {
    for (const code of ["04101", "02072", "19084", "131005", "08112", "12001"]) {
      const card = cards.find((entry) => entry.code === code);
      expect(card, code).toBeDefined();
      expect(card?.origin, code).toBeUndefined();
      expect(
        card?.printings.filter((printing) => Object.keys(PACKS).includes(printing.pack)),
        code,
      ).toEqual([]);
    }
  });
});
