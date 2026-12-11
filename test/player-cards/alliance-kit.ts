// Rules: rr.action, rr.cost, rr.traits (data/rules/entries.json).
// The table kit of the tests of The Last Alliance (300085; A Long-extended Party, fan-made: docs/brief.md, Fan-made content): stand-in heroes and allies with the traits Gondor and Ranger, three official cards whose text names a trait, and the table builder. Importing it registers the `beforeAll` that loads the printed cards.
import { beforeAll } from "vitest";

import type { Effect } from "../../src/catalog/boundary.ts";
import { definePrinted } from "../../src/rules/core/printed.ts";
import { updateCard } from "../../src/rules/core/state.ts";
import type { ScenarioState } from "../../src/rules/core/state.ts";
import { loadPrinted } from "../harness/catalog.ts";
import { playerTableFor } from "../harness/player-table.ts";
import { type Table, idsOf } from "../harness/scene.ts";
import { starterBase } from "../scenarios/a-shadow-of-the-past/starter-scene.ts";

export const ALLIANCE = "300085";
// Official cards: Light of Valinor (attach to a Noldor or Silvan hero), For Gondor! (all Gondor characters get +1 Defense), Citadel Custodian (cost lower by 1 for each Gondor ally in play).
export const LIGHT = "04107";
export const FOR_GONDOR = "01022";
export const CUSTODIAN = "05004";
// Stand-ins: heroes and allies of the two traits, and one with both.
export const G_HERO = "g-hero";
export const G_HERO_2 = "g-hero-2";
export const R_HERO = "r-hero";
export const SILVAN_HERO = "silvan-hero";
export const DUNEDAIN_HERO = "dunedain-hero";
export const BOTH_HERO = "both-hero";
export const G_ALLY = "g-ally";
export const G_ALLY_2 = "g-ally-2";
export const R_ALLY = "r-ally";
export const R_ALLY_2 = "r-ally-2";
export const G_FOE = "g-foe";
export const R_FOE = "r-foe";
export const R_PLACE = "r-place";
export const PAIR = ["Gondor", "Ranger"] as const;

export let base: Awaited<ReturnType<typeof starterBase>>;
export const table = playerTableFor(() => base);

const hero = (code: string, name: string, traits: string[], sphere: "leadership" | "lore" | "spirit" | "tactics" = "leadership") => definePrinted({ code, name, type: "hero", sphere, threat: 7, willpower: 1, attack: 1, defense: 1, health: 3, traits, isUnique: true });
const ally = (code: string, name: string, traits: string[], cost: number) => definePrinted({ code, name, type: "ally", sphere: "neutral", cost, willpower: 1, attack: 1, defense: 1, health: 2, traits });

beforeAll(async () => {
  const starter = await starterBase();
  const cards = new Map([...starter.cards, ...(await loadPrinted([ALLIANCE, LIGHT, FOR_GONDOR, CUSTODIAN]))]);
  cards.set(G_HERO, hero(G_HERO, "Gondor Hero", ["Gondor"]));
  cards.set(G_HERO_2, hero(G_HERO_2, "Gondor Hero Two", ["Gondor"]));
  cards.set(R_HERO, hero(R_HERO, "Ranger Hero", ["Ranger"], "tactics"));
  cards.set(SILVAN_HERO, hero(SILVAN_HERO, "Silvan Hero", ["Silvan"], "lore"));
  cards.set(DUNEDAIN_HERO, hero(DUNEDAIN_HERO, "Dunedain Hero", ["Dúnedain"], "spirit"));
  cards.set(BOTH_HERO, hero(BOTH_HERO, "Both Hero", ["Gondor", "Ranger"]));
  cards.set(G_ALLY, ally(G_ALLY, "Gondor Ally", ["Gondor"], 2));
  cards.set(G_ALLY_2, ally(G_ALLY_2, "Gondor Ally Two", ["Gondor"], 2));
  cards.set(R_ALLY, ally(R_ALLY, "Ranger Ally", ["Ranger"], 2));
  cards.set(R_ALLY_2, ally(R_ALLY_2, "Ranger Ally Two", ["Ranger"], 2));
  // Stand-ins for the conditions that read a Trait word: an enemy and a location with one of the two traits.
  cards.set(G_FOE, definePrinted({ code: G_FOE, name: "Gondor Foe", type: "enemy", threat: 1, engagementCost: 50, attack: 1, defense: 1, health: 3, traits: ["Gondor"] }));
  cards.set(R_FOE, definePrinted({ code: R_FOE, name: "Ranger Foe", type: "enemy", threat: 1, engagementCost: 50, attack: 1, defense: 1, health: 3, traits: ["Ranger"] }));
  cards.set(R_PLACE, definePrinted({ code: R_PLACE, name: "Ranger Place", type: "location", threat: 3, questPoints: 2, traits: ["Ranger"] }));
  base = { ...starter, cards };
});

/** The table with The Last Alliance in play on side B and the seat's pair set (`traitPairs`, as the Setup writes it from StartSeat.traits). */
export function withAlliance(effects: readonly Effect[], scene: Parameters<typeof table>[1] = {}, pair: readonly [string, string] = PAIR): Table {
  const tab = table(effects, { ...scene, allies: [{ code: ALLIANCE, seat: 0 }, ...(scene.allies ?? [])] });
  return { ...tab, state: { ...updateCard(tab.state, idsOf(tab, ALLIANCE), { face: "B" as const }), traitPairs: [pair] } as ScenarioState };
}
