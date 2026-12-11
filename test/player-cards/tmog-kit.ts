// Rules: rr.action, rr.response, rr.attachment-cards, rr.limits (data/rules/entries.json).
// The table kit of the player-card tests of The Mirror of Galadriel (505001 to 505004, 505062; A Long-extended Party, fan-made: docs/brief.md, Fan-made content): the printed cards, the stand-ins and the table builder. Importing it registers the `beforeAll` that loads the printed cards, so a test file imports it once, at the top.
import { beforeAll } from "vitest";

import type { Effect } from "../../src/catalog/boundary.ts";
import { definePrinted } from "../../src/rules/core/printed.ts";
import { loadPrinted } from "../harness/catalog.ts";
import { playerTableFor } from "../harness/player-table.ts";
import { type Run, type Table, send } from "../harness/scene.ts";
import { starterBase } from "../scenarios/a-shadow-of-the-past/starter-scene.ts";

export const SILVER_BELT = "505001";
export const PHIAL = "505002";
export const GOLDEN_HAIR = "505003";
export const SWORD_SHEATH = "505004";
export const GIFTS = "505062";
// Official attachments with host rules: a Lore character, Elrond only, a hero.
export const BURNING_BRAND = "02033";
export const VILYA = "04137";
export const GONDORIAN_SHIELD = "06005";
// The Black Rider (Attack 5) attacks with Green Hill Country (Shadow: +1 Attack) as its shadow card.
export const RIDER = "141039";
export const GREEN_HILL = "141036";
// Stand-ins. The Foe stays where it is put; the Brute engages the player; the Weapon is an attachment with the trait.
export const FOE = "foe";
export const BRUTE = "brute";
export const WEAK = "weak";
export const CARD = "card";
export const WEAPON = "weapon";
export const HOBBIT = "hobbit";
export const SILVAN = "silvan";
export const DWARF = "dwarf";
export const WARRIOR = "warrior";
export const LEADER = "leader";
export const ARCHER = "archer";
export const ALLY = "ally";
export const GALADRIEL = "galadriel";

export let base: Awaited<ReturnType<typeof starterBase>>;

export const table = playerTableFor(() => base);

beforeAll(async () => {
  const starter = await starterBase();
  const cards = new Map([...starter.cards, ...(await loadPrinted([SILVER_BELT, PHIAL, GOLDEN_HAIR, SWORD_SHEATH, GIFTS, RIDER, GREEN_HILL, BURNING_BRAND, VILYA, GONDORIAN_SHIELD]))]);
  cards.set("stage", definePrinted({ code: "stage", name: "Stage", type: "quest", questPoints: 5 }));
  cards.set(FOE, definePrinted({ code: FOE, name: "Foe", type: "enemy", threat: 2, engagementCost: 50, attack: 1, defense: 2, health: 9 }));
  cards.set(BRUTE, definePrinted({ code: BRUTE, name: "Brute", type: "enemy", threat: 2, engagementCost: 50, attack: 3, defense: 1, health: 5, traits: ["Orc"] }));
  cards.set(WEAK, definePrinted({ code: WEAK, name: "Weak", type: "enemy", threat: 1, engagementCost: 50, attack: 1, defense: 0, health: 1 }));
  cards.set(CARD, definePrinted({ code: CARD, name: "Card", type: "event", sphere: "leadership", cost: 0 }));
  cards.set(WEAPON, definePrinted({ code: WEAPON, name: "Weapon", type: "attachment", sphere: "neutral", cost: 0, traits: ["Weapon"] }));
  cards.set(HOBBIT, definePrinted({ code: HOBBIT, name: "Hobbit", type: "hero", sphere: "spirit", threat: 6, willpower: 1, attack: 1, defense: 1, health: 12, traits: ["Hobbit"], isUnique: true }));
  cards.set(SILVAN, definePrinted({ code: SILVAN, name: "Silvan", type: "hero", sphere: "lore", threat: 7, willpower: 1, attack: 1, defense: 1, health: 3, traits: ["Silvan"], isUnique: true }));
  cards.set(DWARF, definePrinted({ code: DWARF, name: "Dwarf", type: "hero", sphere: "tactics", threat: 9, willpower: 1, attack: 2, defense: 2, health: 4, traits: ["Dwarf"], isUnique: true }));
  cards.set(WARRIOR, definePrinted({ code: WARRIOR, name: "Warrior", type: "hero", sphere: "tactics", threat: 7, willpower: 1, attack: 2, defense: 1, health: 3, traits: ["Warrior"] }));
  cards.set(ARCHER, definePrinted({ code: ARCHER, name: "Archer", type: "hero", sphere: "tactics", threat: 7, willpower: 1, attack: 2, defense: 1, health: 3, keywords: { ranged: true } }));
  cards.set(LEADER, definePrinted({ code: LEADER, name: "Leader", type: "hero", sphere: "leadership", threat: 7, willpower: 1, attack: 1, defense: 1, health: 3 }));
  cards.set(GALADRIEL, definePrinted({ code: GALADRIEL, name: "Galadriel", type: "ally", sphere: "leadership", cost: 3, willpower: 2, attack: 1, defense: 1, health: 3, isUnique: true }));
  cards.set(ALLY, definePrinted({ code: ALLY, name: "Ally", type: "ally", sphere: "neutral", cost: 1, willpower: 0, attack: 1, defense: 1, health: 3 }));
  const stage = starter.definition.stages[0]?.code;
  const printed = stage ? cards.get(stage) : undefined;
  if (stage && printed) cards.set(stage, { ...printed, questPoints: 5 });
  base = { ...starter, cards };
});

export const trigger = (run: Run, tab: Table, cardId: string, effectId: string, payments?: { heroId: string; amount: number }[]): Run => send(run, { type: "Trigger", cardId, effectId, ...(payments ? { payments } : {}) }, tab.ctx);

export const withScene = (effects: readonly Effect[], scene: Parameters<typeof table>[1] = {}, resources = 6): Table => table(effects, scene, resources);
