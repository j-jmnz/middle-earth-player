// Rules: alep.cave, alep.caves-adjacent-connected, alep.caves-map-setup, alep.clues, alep.search-this-cave (data/rules/entries.json).
// The two facts of The Glittering Caves that only the card pictures show (docs/scenarios/oaths-of-the-rohirrim/the-glittering-caves.md, Data from the pictures): the borders of each cave card whose
// artwork shows a path, and the cave each Search for the Horn card names in its bottom right corner. Both are read from the pictures into the ledger (`caveEdges`, `clueCave`) and carried into
// the cards' keywords (`caveEdges`, `clueCave` as the cave's code).
import { describe, expect, it } from "vitest";

import { loadCards } from "./load-cards.ts";
import { loadAnyScenario } from "./load-scenarios.ts";
import { keyOf, loadLedger } from "./printed/ledger.ts";

const byCode = new Map(loadCards().map((card) => [card.code, card]));
const ledger = loadLedger();

// N, E, S, W = the top, right, bottom and left border of the card face; the cave art is landscape and never turned.
const EDGES: Record<string, string> = {
  "304130": "NESW", // Fork
  "304131": "W", // Dead End
  "304132": "EW", // Tunnel
  "304133": "NESW", // Jewelled Cavern
  "304134": "NESW", // Vast Cave
  "304135": "NESW", // Crossroads
  "304136": "NES", // Dark Pit
  "304137": "NS", // Locked Door
  "304138": "NESW", // Secret Passage
  "304139": "NSW", // Guarded Hall
  "304140": "NEW", // Stairwell
  "304141": "ESW", // Cave Opening
};

// The clue card's code and the cave it names.
const CLUES: Record<string, string> = {
  "304118": "304130", // Forgotten Shade 1/12: Fork
  "304119": "304131", // Forgotten Shade 2/12: Dead End
  "304120": "304132", // Forgotten Shade 3/12: Tunnel
  "304121": "304133", // Radiant Caverns 4/12: Jewelled Cavern
  "304122": "304134", // Radiant Caverns 5/12: Vast Cave
  "304123": "304135", // Radiant Caverns 6/12: Crossroads
  "304124": "304139", // Killing with Fear 7/12: Guarded Hall
  "304125": "304140", // Killing with Fear 8/12: Stairwell
  "304126": "304141", // Killing with Fear 9/12: Cave Opening
  "304127": "304136", // Echoes in the Deep 10/12: Dark Pit
  "304128": "304138", // Echoes in the Deep 11/12: Secret Passage
  "304129": "304137", // Twisting Paths 12/12: Locked Door
};

describe("The Glittering Caves data read from the pictures", () => {
  it("records the path borders of each of the 12 cave cards in the ledger and in the card's keywords (alep.caves-adjacent-connected)", () => {
    const caves = loadAnyScenario("the-glittering-caves").cards.filter((card) => byCode.get(card.code)?.type === "cave");
    expect([...new Set(caves.map((card) => card.code))].sort()).toEqual(Object.keys(EDGES));
    for (const [code, edges] of Object.entries(EDGES)) {
      expect(ledger.byKey.get(keyOf(code, "A"))?.caveEdges, code).toEqual([...edges]);
      expect(byCode.get(code)?.keywords?.caveEdges, code).toEqual([...edges]);
    }
  });

  it("gives every cave at least one path, and not every cave a path on every border (the Setup's reachability loop is live)", () => {
    const shapes = Object.values(EDGES);
    expect(shapes.every((edges) => edges.length > 0)).toBe(true);
    expect(shapes.filter((edges) => edges.length < 4).length).toBeGreaterThan(0);
  });

  it("records the cave each of the 12 Search for the Horn cards names, one to one (alep.clues)", () => {
    expect(Object.values(CLUES).sort()).toEqual(Object.keys(EDGES));
    for (const [code, cave] of Object.entries(CLUES)) {
      const name = byCode.get(cave)?.name;
      expect(byCode.get(code)?.encounterSet, code).toBe("Search for the Horn");
      expect(ledger.byKey.get(keyOf(code, "A"))?.clueCave, code).toBe(name);
      expect(byCode.get(code)?.keywords?.clueCave, code).toBe(cave);
    }
  });

  it("carries the marks on no other card", () => {
    for (const card of byCode.values()) {
      if (card.code in EDGES) continue;
      expect(card.keywords?.caveEdges, card.code).toBeUndefined();
      if (card.code in CLUES) continue;
      expect(card.keywords?.clueCave, card.code).toBeUndefined();
    }
  });
});
