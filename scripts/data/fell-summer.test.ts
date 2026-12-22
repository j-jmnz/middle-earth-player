// Rules: alep.setup-pies-for-the-party, alep.setup-sundown-on-the-shire, alep.setup-secrets-of-the-old-forest, alep.setup-strange-news-in-bree, alep.setup-fangs-in-the-dark, alep.setup-the-brandywine-pursuit (data/rules/entries.json).
// A Long-extended Party's Fell Summer as data (docs/scenarios/fell-summer.md): the four packs' cards carry the publisher, and each scenario builds with its Normal and Easy counts, its encounter sets, its second deck and
// the enemies and locations its Setup searches for. Playability is src/campaign/playable.ts, which this test does not read.
import { describe, expect, it } from "vitest";

import { loadCards } from "./load-cards.ts";
import { loadAnyScenario } from "./load-scenarios.ts";

const cards = loadCards();
const PACKS = { TSR: "307", SNiB: "308", FitD: "309", TBP: "310" } as const;

// `second` is the copies of the load list's second shared deck: the Wolf, Scheme, Bree-landers and River decks.
const SCENARIOS = {
  "pies-for-the-party": { normal: 43, easy: 35, sets: ["Pies for the Party", "Distractions", "Ruffians"], stages: 2, second: 0 },
  "sundown-on-the-shire": { normal: 49, easy: 42, sets: ["Sundown on the Shire", "Wolves", "Shire’s Edge", "Distractions"], stages: 4, second: 12 },
  "secrets-of-the-old-forest": { normal: 33, easy: 29, sets: ["Secrets of the Old Forest", "Drawing Attention"], stages: 3, second: 0 },
  "strange-news-in-bree": { normal: 51, easy: 46, sets: ["Strange News in Bree", "Drawing Attention", "Wolf-cult"], stages: 3, second: 6 },
  "fangs-in-the-dark": { normal: 53, easy: 47, sets: ["Fangs in the Dark", "Bree-landers", "Wolves", "Shire’s Edge"], stages: 3, second: 10 },
  "the-brandywine-pursuit": { normal: 46, easy: 38, sets: ["The Brandywine Pursuit", "Ruffians"], stages: 3, second: 8 },
} as const;

describe("the Fell Summer cards", () => {
  it.each(Object.entries(PACKS))("%s has the code its prefix and the collector number give, the publisher as origin and no picture path of a source", (pack, prefix) => {
    const list = cards.filter((card) => card.printings.some((printing) => printing.pack === pack));
    expect(list.filter((card) => card.encounterSet).length).toBeGreaterThan(0);
    for (const card of list) {
      expect(card.code, card.name).toBe(`${prefix}${String(card.printings[0]?.number).padStart(3, "0")}`);
      expect(card.origin?.publisher, card.name).toBe("alep");
      expect(card.imagesrc, card.name).toBeNull();
    }
  });

  it("keep both sides of a two-sided card", () => {
    const sides = ["307065", "307066", "308020", "308022", "308023", "309060", "310086"].map((code) => cards.find((card) => card.code === code));
    expect(sides.map((card) => [card?.name, Boolean(card?.back?.text)])).toEqual(["Morning", "Sunset", "Tribute to Gaur", "Bree Crowd", "Control the Town", "Girdley Island", "Drogo Baggins"].map((name) => [name, true]));
  });
});

describe("the Fell Summer scenarios", () => {
  it.each(Object.entries(SCENARIOS))("builds %s with its counts, encounter sets, second deck and the publisher as origin", (id, want) => {
    const scenario = loadAnyScenario(id);
    expect(scenario.origin).toEqual({ publisher: "alep" });
    expect(scenario.encounterSets.map((set) => set.name)).toEqual(want.sets);
    const dealt = scenario.cards.filter((card) => card.pile !== "quest");
    expect(dealt.reduce((sum, card) => sum + card.normal, 0)).toBe(want.normal);
    expect(dealt.reduce((sum, card) => sum + card.easy, 0)).toBe(want.easy);
    expect(dealt.filter((card) => card.pile === "encounterDeck2").reduce((sum, card) => sum + card.normal, 0)).toBe(want.second);
    expect(scenario.cards.filter((card) => card.pile === "quest")).toHaveLength(want.stages);
  });

  it("marks the cards a Setup searches for as searched: the Rascals, the Stalking Wolves and each player's location of the Old Forest", () => {
    const searched = (id: string) => loadAnyScenario(id).cards.filter((card) => card.searched === true).map((card) => cards.find((one) => one.code === card.code)?.name);
    expect(searched("pies-for-the-party")).toEqual(["Westfarthing Rascals"]);
    expect(searched("fangs-in-the-dark")).toEqual(["Stalking Wolf"]);
    expect(searched("secrets-of-the-old-forest")).toHaveLength(7);
  });

  it("puts the Bree-landers card and Wolfsbane Jack out of the staging area: they open the Bree-landers' play area", () => {
    const piles = loadAnyScenario("fangs-in-the-dark").cards.filter((card) => ["309051", "309052"].includes(card.code)).map((card) => card.pile);
    expect(piles).toEqual(["setAside", "setAside"]);
  });
});
