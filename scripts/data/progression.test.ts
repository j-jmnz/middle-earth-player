import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { PLAYABLE_SCENARIOS } from "../../src/campaign/playable.ts";
import { collectionSchema } from "../../src/catalog/collection.ts";
import { progressionSchema } from "../../src/campaign/progression/schema.ts";
import { campaignIndexSchema } from "../../src/catalog/scenario-data.ts";
import { loadCards } from "./load-cards.ts";
import { buildOriginalPath, buildRepackagedPath } from "./progression.ts";
import { PRODUCTS } from "./product-defs.ts";
import { REPACKAGED_RELEASES } from "./repackaged-releases.ts";
import { DATA_DIR } from "./paths.ts";

// data/progression.json (docs/brief.md, Progression): the original and the repackaged release order the progression mode follows.
const read = (file: string): unknown => JSON.parse(readFileSync(path.join(DATA_DIR, file), "utf8"));
const paths = progressionSchema.parse(read("progression.json"));
const original = paths.find((entry) => entry.id === "original");
const index = campaignIndexSchema.parse(read("campaigns/index.json"));
const collection = collectionSchema.parse(read("collection.json"));
const steps = original?.steps ?? [];
const official = steps.filter((step) => step.origin === undefined);
const fanMade = steps.filter((step) => step.origin !== undefined);
const stepsOf = (scenario: string): string[] => steps.filter((step) => step.scenarios.includes(scenario)).map((step) => step.id);

describe("the original path", () => {
  it("opens with the 2011 Core Set and its three quests in printed order", () => {
    expect(steps[0]).toMatchObject({ id: "core-set", packs: ["Core"], scenarios: ["passage-through-mirkwood", "journey-along-the-anduin", "escape-from-dol-guldur"], optional: false, saga: false });
  });

  it("holds every playable official scenario in exactly one step and no scenario in two", () => {
    const fanMadeCampaigns = new Set(index.filter((entry) => entry.origin !== undefined).map((entry) => entry.id));
    const fanMadeScenarios = new Set(
      [...fanMadeCampaigns].flatMap((id) => (JSON.parse(readFileSync(path.join(DATA_DIR, "campaigns", `${id}.json`), "utf8")) as { scenarios: string[] }).scenarios),
    );
    const playableOfficial = PLAYABLE_SCENARIOS.filter((id) => !fanMadeScenarios.has(id));
    expect(playableOfficial.filter((id) => stepsOf(id).length !== 1)).toEqual([]);
    const all = steps.flatMap((step) => step.scenarios);
    expect(all.filter((id, at) => all.indexOf(id) !== at)).toEqual([]);
    expect(steps.filter((step) => step.scenarios.length === 0)).toEqual([]);
  });

  it("holds every pack of an official switch at most once and names the others with a reason", () => {
    const held = steps.flatMap((step) => step.packs);
    expect(held.filter((code, at) => held.indexOf(code) !== at)).toEqual([]);
    const unplaced = original?.unplaced ?? [];
    const officialPacks = collection.flatMap((set) => set.packs);
    expect(officialPacks.filter((code) => !held.includes(code) && !unplaced.some((entry) => entry.pack === code))).toEqual([]);
    expect(unplaced.filter((entry) => held.includes(entry.pack))).toEqual([]);
    expect(unplaced.filter((entry) => entry.reason.length < 20)).toEqual([]);
    // The revised products and the Starter Decks are what the original path leaves out on purpose.
    expect(unplaced.map((entry) => entry.pack)).toEqual(expect.arrayContaining(["RevCore", "DoD", "EoL", "DoG", "RoR", "Starter"]));
  });

  it("lists the official steps in date order, then the fan-made ones in date order", () => {
    const dates = (list: typeof steps) => list.map((step) => step.released);
    expect(dates(official)).toEqual([...dates(official)].sort());
    expect(dates(fanMade)).toEqual([...dates(fanMade)].sort());
    expect(steps.slice(official.length)).toEqual(fanMade);
    expect(fanMade.length).toBeGreaterThan(0);
  });

  it("keeps step ids unique and takes only the packs that print a deck-legal card", () => {
    expect(new Set(steps.map((step) => step.id)).size).toBe(steps.length);
    const withCards = new Set(loadCards(DATA_DIR).filter((card) => card.deckLegal).flatMap((card) => card.printings.map((printing) => printing.pack)));
    expect(steps.flatMap((step) => step.packs).filter((code) => !withCards.has(code))).toEqual([]);
  });

  it("flags the Saga Expansions and the print-on-demand steps", () => {
    expect(steps.filter((step) => step.saga).map((step) => step.id)).toEqual([
      "the-hobbit-over-hill-and-under-hill",
      "the-hobbit-on-the-doorstep",
      "the-black-riders",
      "the-road-darkens",
      "the-treason-of-saruman",
      "the-land-of-shadow",
      "the-flame-of-the-west",
      "the-mountain-of-fire",
    ]);
    expect(steps.filter((step) => step.saga).every((step) => step.scenarios.length === 3 && step.packs.length === 1)).toBe(true);
    const optional = official.filter((step) => step.optional);
    expect(optional.map((step) => step.id)).toContain("the-hunt-for-the-dreadnaught");
    // A print-on-demand scenario adds player cards only where its pack prints one.
    expect(optional.filter((step) => step.packs.length > 0).map((step) => step.id)).toEqual(["the-hunt-for-the-dreadnaught"]);
    expect(official.filter((step) => !step.optional && !step.saga).every((step) => step.packs.length === 1)).toBe(true);
  });

  it("splits the saga campaigns into the products they were released in, at their own dates", () => {
    const ids = steps.map((step) => step.id);
    expect(steps.find((step) => step.id === "the-black-riders")?.scenarios).toEqual(["a-shadow-of-the-past", "a-knife-in-the-dark", "flight-to-the-ford"]);
    expect(steps.find((step) => step.id === "the-road-darkens")?.scenarios).toEqual(["the-ring-goes-south", "journey-in-the-dark", "breaking-of-the-fellowship"]);
    expect(steps.find((step) => step.id === "the-treason-of-saruman")?.scenarios).toEqual(["the-uruk-hai", "helms-deep", "the-road-to-isengard"]);
    // The Black Riders came out between Assault on Osgiliath and The Blood of Gondor, The Road Darkens between Trouble in Tharbad and The Nin-in-Eilph.
    expect(ids.indexOf("the-black-riders")).toBe(ids.indexOf("assault-on-osgiliath") + 1);
    expect(ids.indexOf("the-road-darkens")).toBe(ids.indexOf("trouble-in-tharbad") + 1);
  });

  it("dates The Dark of Mirkwood by its override, after every other official step", () => {
    expect(official.at(-1)).toMatchObject({ id: "the-dark-of-mirkwood", released: "2022-02-25", optional: true, scenarios: ["the-oath", "the-caves-of-nibin-dum"] });
  });

  it("fails the build for a pack that holds deck-legal cards and is in no step, without a reason", () => {
    const packs = [{ code: "Core", position: 1, cycle_position: 1, available: "2011-04-20" }, { code: "X", position: 1, cycle_position: 2, available: "2011-05-01" }];
    const cards = [{ deckLegal: true, printings: [{ pack: "X" }] }] as never;
    expect(() => buildOriginalPath({ packs, cards, campaigns: [], overrides: { progressionDates: [] }, knownPacks: ["X", ...(original?.unplaced ?? []).filter((entry) => !entry.reason.startsWith("The pack prints no")).map((entry) => entry.pack)] }, PRODUCTS)).toThrow(/hold deck-legal cards and are in no step/);
  });
});

describe("the repackaged path", () => {
  const repackaged = paths.find((entry) => entry.id === "repackaged");
  const line = repackaged?.steps ?? [];
  const boxes = line.slice(0, 8);
  const packsOf = (id: string): readonly string[] => line.find((step) => step.id === id)?.packs ?? [];
  const cards = loadCards(DATA_DIR).filter((card) => card.deckLegal);
  const codesIn = (packs: readonly string[]): string[] => cards.filter((card) => card.printings.some((printing) => packs.includes(printing.pack))).map((card) => card.code).sort();

  it("comes after the original path, which a new progression starts with", () => {
    expect(paths.map((entry) => entry.id)).toEqual(["original", "repackaged"]);
  });

  it("opens with the repackaged boxes at their release dates", () => {
    expect(boxes.map((step) => `${step.released} ${step.id}`)).toEqual([
      "2022-01-28 revised-core-set",
      "2022-02-25 the-dark-of-mirkwood",
      "2022-08-19 angmar-awakened",
      "2022-10-14 the-fellowship-of-the-ring",
      "2023-07-07 dream-chaser",
      "2023-10-06 the-two-towers",
      "2024-06-28 ered-mithrin",
      "2024-10-10 the-return-of-the-king",
    ]);
    expect(boxes.filter((step) => step.optional).map((step) => step.id)).toEqual(["the-dark-of-mirkwood"]);
    expect(boxes.filter((step) => step.saga).map((step) => step.id)).toEqual(["the-fellowship-of-the-ring", "the-two-towers", "the-return-of-the-king"]);
  });

  it("then holds every step no box reprints, as the original path has it and in its order", () => {
    const held = new Set(boxes.flatMap((step) => step.scenarios));
    expect(line.slice(8)).toEqual(steps.filter((step) => !step.scenarios.some((id) => held.has(id))));
    expect(line[8]?.id).toBe("the-hunt-for-gollum");
    const ids = line.map((step) => step.id);
    expect(ids.indexOf("khazad-dum")).toBeLessThan(ids.indexOf("heirs-of-numenor"));
  });

  it("holds every scenario of the original path once, a cycle's in printed order", () => {
    const all = line.flatMap((step) => step.scenarios);
    expect([...all].sort()).toEqual(steps.flatMap((step) => step.scenarios).sort());
    expect(line.find((step) => step.id === "angmar-awakened")?.scenarios).toEqual(steps.filter((step) => step.campaign === "angmar-awakened").flatMap((step) => step.scenarios));
  });

  it("adds a Hero Expansion's cards with its cycle's quests, and the Starter Decks' with the first step after them that every progression has", () => {
    expect(packsOf("angmar-awakened")).toEqual(["DoD", "EoL", "DoG", "RoR", "TLR", "WoE", "EfMG", "AtE", "ToR", "BoCD", "TDR"]);
    expect(packsOf("dream-chaser")).toEqual(["TGH", "FotS", "TitD", "TotD", "DR", "SoCH", "CoC"]);
    expect(line.filter((step) => step.packs.includes("DoD")).every((step) => !step.optional && !step.saga)).toBe(true);
  });

  it("names packs that hold the boxes' own cards", () => {
    expect(codesIn(["RevCore"])).toEqual(codesIn(["Core"]));
    expect(codesIn(packsOf("the-fellowship-of-the-ring"))).toEqual(codesIn(["TFotR"]));
    expect(codesIn(packsOf("the-two-towers"))).toEqual(codesIn(["TTwT"]));
    expect(codesIn(packsOf("the-return-of-the-king"))).toEqual(codesIn(["TRotK"]));
  });

  it("leaves no deck-legal card of the original path out", () => {
    expect(codesIn(line.flatMap((step) => step.packs))).toEqual(codesIn(steps.flatMap((step) => step.packs)));
  });

  it("fails the build for a box of player cards that no later step takes", () => {
    const inputs = { packs: [], cards: cards as never, campaigns: [], overrides: { progressionDates: [] }, knownPacks: [] };
    if (!original) throw new Error("no original path");
    expect(() => buildRepackagedPath(inputs, original, REPACKAGED_RELEASES.filter((release) => release.name === "Starter Decks"))).toThrow(/no step of the repackaged path takes the packs DoD/);
  });
});
