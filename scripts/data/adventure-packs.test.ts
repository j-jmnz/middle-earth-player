// Rules: alep.steeds, alep.frostbite, alep.setup-the-aldburg-plot, alep.setup-fire-on-the-eastemnet, alep.setup-the-gap-of-rohan, alep.setup-the-glittering-caves, alep.setup-mustering-of-the-rohirrim, alep.setup-blood-in-the-isen (data/rules/entries.json).
// The six Adventure Packs of A Long-extended Party as data (docs/scenarios/oaths-of-the-rohirrim.md): their cards carry the publisher, the Steeds and Frostbite tokens
// and the Cave type are read, and each scenario builds with Hall of Beorn's Normal and Easy counts. The ledger holds their printed lines; a scenario is playable once its engine half is done (src/campaign/playable.ts), which this test does not read.
import { describe, expect, it } from "vitest";

import { PLAYABLE_SCENARIOS } from "../../src/campaign/playable.ts";
import { loadCards } from "./load-cards.ts";
import { loadAnyScenario } from "./load-scenarios.ts";

const cards = loadCards();
const PACKS = {
  TAP: { prefix: "301", total: 37 },
  FotE: { prefix: "302", total: 33 },
  TGoR: { prefix: "303", total: 30 },
  TGC: { prefix: "304", total: 43 },
  MotR: { prefix: "305", total: 38 },
  BitI: { prefix: "306", total: 28 },
} as const;
const inPack = (pack: string) => cards.filter((card) => card.printings.some((printing) => printing.pack === pack));

const SCENARIOS = {
  "the-aldburg-plot": { normal: 46, easy: 37, sets: ["The Aldburg Plot", "Faithless Rohirrim", "Rohan Encampment"], stages: 3 },
  "fire-on-the-eastemnet": { normal: 42, easy: 37, sets: ["Fire on the Eastemnet", "Orc-host"], stages: 3 },
  "the-gap-of-rohan": { normal: 42, easy: 31, sets: ["The Gap of Rohan", "Faithless Rohirrim", "Rohan Weather"], stages: 4 },
  "the-glittering-caves": { normal: 49, easy: 42, sets: ["The Glittering Caves", "Exploring the Caves", "Search for the Horn", "Dunlending Warriors"], stages: 2 },
  "mustering-of-the-rohirrim": { normal: 53, easy: 41, sets: ["Mustering of the Rohirrim", "Rohan Lands", "Rohan Weather"], stages: 3 },
  "blood-in-the-isen": { normal: 46, easy: 28, sets: ["Blood in the Isen", "Dunlending Warriors"], stages: 3 },
} as const;

describe("the Adventure Pack cards", () => {
  it.each(Object.entries(PACKS))("%s has the code its prefix and the collector number give, the publisher as origin and no RingsDB picture path", (pack, want) => {
    const list = inPack(pack);
    expect(list).toHaveLength(want.total);
    for (const card of list) {
      expect(card.code, card.name).toBe(`${want.prefix}${String(card.printings[0]?.number).padStart(3, "0")}`);
      // The set version comes from the printed ledger (origin.ts, stampCardOrigins), so it joins the origin when the ledger is read.
      expect(card.origin?.publisher, card.name).toBe("alep");
      expect(card.imagesrc, card.name).toBeNull();
    }
  });

  it("read Steeds X (alep.steeds) on seven Fire on the Eastemnet cards, a per player value on three, and Frostbite X (alep.frostbite) on four The Gap of Rohan cards", () => {
    const steeds = inPack("FotE").filter((card) => card.keywords?.steeds !== undefined);
    expect(steeds.map((card) => `${card.name} ${card.keywords?.steeds}${card.keywords?.steedsPerPlayer ? " per player" : ""}`).sort()).toEqual([
      "Eastemnet Pasture 1 per player",
      "Entwash Crossings 3",
      "Hidden Orc Camp 1",
      "Open Meadows 2",
      "Pillaged Stables 4",
      "Poachers in the Night 3 per player",
      "Relentless Forces 3 per player",
    ]);
    const frostbite = inPack("TGoR").filter((card) => card.keywords?.frostbite !== undefined);
    expect(frostbite.map((card) => `${card.name} ${card.keywords?.frostbite}`).sort()).toEqual(["A Dangerous Pursuit 2", "Biting Winds 2", "Giving Chase 1", "Recapture the Traitor 3"]);
    // Only these two packs print them.
    const own = new Set([...steeds, ...frostbite].map((card) => card.code));
    expect(cards.filter((card) => !own.has(card.code) && (card.keywords?.steeds !== undefined || card.keywords?.frostbite !== undefined))).toEqual([]);
  });

  it("read the twelve Exploring the Caves cards of The Glittering Caves as the Cave type", () => {
    const caves = cards.filter((card) => card.type === "cave");
    expect(caves).toHaveLength(12);
    expect(new Set(caves.map((card) => card.encounterSet))).toEqual(new Set(["Exploring the Caves"]));
    expect(caves.every((card) => card.printings.some((printing) => printing.pack === "TGC"))).toBe(true);
  });
});

describe("the Adventure Pack scenarios", () => {
  it.each(Object.entries(SCENARIOS))("builds %s with Hall of Beorn's Normal and Easy counts, its encounter sets and the publisher as origin", (id, want) => {
    const scenario = loadAnyScenario(id);
    expect(scenario.origin).toEqual({ publisher: "alep" });
    expect(scenario.encounterSets.map((set) => set.name)).toEqual(want.sets);
    const dealt = scenario.cards.filter((card) => card.pile !== "quest");
    expect(dealt.reduce((sum, card) => sum + card.normal, 0)).toBe(want.normal);
    expect(dealt.reduce((sum, card) => sum + card.easy, 0)).toBe(want.easy);
    expect(scenario.cards.filter((card) => card.pile === "quest")).toHaveLength(want.stages);
  });

  it("marks the enemies a Setup searches for as searched, so they leave the encounter deck's own total", () => {
    // Blood in the Isen and Mustering of the Rohirrim stage enemies by the Setup's search steps (alep.setup-blood-in-the-isen, alep.setup-mustering-of-the-rohirrim).
    for (const id of ["blood-in-the-isen", "mustering-of-the-rohirrim"]) {
      const staged = loadAnyScenario(id).cards.filter((card) => card.pile === "staging");
      expect(staged.length, id).toBeGreaterThan(0);
      expect(staged.some((card) => card.searched === true), id).toBe(true);
    }
  });

  it("are not playable: their ledger and engine half are not built (The Aldburg Plot, built, is)", () => {
    for (const id of Object.keys(SCENARIOS).filter((one) => one !== "the-aldburg-plot" && one !== "fire-on-the-eastemnet" && one !== "the-gap-of-rohan" && one !== "the-glittering-caves" && one !== "mustering-of-the-rohirrim" && one !== "blood-in-the-isen")) expect(PLAYABLE_SCENARIOS.includes(id), id).toBe(false);
  });
});
