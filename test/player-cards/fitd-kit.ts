// Rules: rr.action, rr.response, rr.limits, rr.doomed, rr.multiple-defenders (data/rules/entries.json).
// The table kit of the player-card tests of Fangs in the Dark (309037 to 309050; A Long-extended Party, fan-made: docs/brief.md, Fan-made content): the printed cards of the pack, the stand-ins and the table builder. Importing it registers the
// `beforeAll` that loads the printed cards, so a test file imports it once, at the top.
import { beforeAll } from "vitest";

import type { Effect } from "../../src/catalog/boundary.ts";
import { definePrinted } from "../../src/rules/core/printed.ts";
import { loadPrinted } from "../harness/catalog.ts";
import { playerTableFor } from "../harness/player-table.ts";
import { type Run, type Table, send } from "../harness/scene.ts";
import { starterBase } from "../scenarios/a-shadow-of-the-past/starter-scene.ts";

export const WILHELM = "309037";
export const SARUMAN = "309038";
export const DWELLER = "309039";
export const MAN_OF_MOUNTAIN = "309040";
export const KING = "309041";
export const SENTRY = "309042";
export const EDRIK = "309043";
export const ARMY = "309044";
export const LORD = "309045";
export const WALL_A = "309046";
export const WALL_B = "309047";
export const THE_WHITE = "309048";
export const OATH = "309049";
export const TOWER = "309050";
// Stand-ins. The Foe stays where it is put; the Brute engages the player; the Isengard ally has the trait; the Artifact is an attachment with the trait.
export const FOE = "foe";
export const BRUTE = "brute";
export const CARD = "card";
export const ISENGARD_ALLY = "isengardally";
export const OATHBREAKER = "oathbreaker";
export const ARTIFACT = "artifact";
export const PALANTIR = "06090";
export const STAFF_ATTACHMENT = "staffattachment";
export const CONDITION = "conditionattachment";
export const ISTARI_HERO = "istarihero";
export const WARRIOR = "warrior";
export const HEALER = "healer";

export let base: Awaited<ReturnType<typeof starterBase>>;

export const table = playerTableFor(() => base);

beforeAll(async () => {
  const starter = await starterBase();
  const cards = new Map([...starter.cards, ...(await loadPrinted([WILHELM, SARUMAN, DWELLER, MAN_OF_MOUNTAIN, KING, SENTRY, EDRIK, ARMY, LORD, WALL_A, WALL_B, THE_WHITE, OATH, TOWER, PALANTIR]))]);
  cards.set("stage", definePrinted({ code: "stage", name: "Stage", type: "quest", questPoints: 5 }));
  cards.set(FOE, definePrinted({ code: FOE, name: "Foe", type: "enemy", threat: 2, engagementCost: 50, attack: 1, defense: 2, health: 9 }));
  cards.set(BRUTE, definePrinted({ code: BRUTE, name: "Brute", type: "enemy", threat: 2, engagementCost: 50, attack: 3, defense: 1, health: 5, traits: ["Orc"] }));
  cards.set(CARD, definePrinted({ code: CARD, name: "Card", type: "event", sphere: "leadership", cost: 0 }));
  cards.set(ISENGARD_ALLY, definePrinted({ code: ISENGARD_ALLY, name: "Isengard Ally", type: "ally", sphere: "neutral", cost: 1, willpower: 0, attack: 1, defense: 1, health: 3, traits: ["Isengard"] }));
  cards.set(OATHBREAKER, definePrinted({ code: OATHBREAKER, name: "Oathbreaker", type: "ally", sphere: "neutral", cost: 1, willpower: 0, attack: 1, defense: 1, health: 3, traits: ["Oathbreaker"] }));
  cards.set(ARTIFACT, definePrinted({ code: ARTIFACT, name: "Artifact", type: "attachment", sphere: "neutral", cost: 0, traits: ["Artifact"] }));
  cards.set(STAFF_ATTACHMENT, definePrinted({ code: STAFF_ATTACHMENT, name: "Staff Attachment", type: "attachment", sphere: "neutral", cost: 0, traits: ["Staff"] }));
  cards.set(CONDITION, definePrinted({ code: CONDITION, name: "Condition Attachment", type: "attachment", sphere: "neutral", cost: 0, traits: ["Condition"] }));
  cards.set(ISTARI_HERO, definePrinted({ code: ISTARI_HERO, name: "Istari Hero", type: "hero", sphere: "lore", threat: 9, willpower: 2, attack: 1, defense: 1, health: 3, traits: ["Istari"], isUnique: true }));
  cards.set(WARRIOR, definePrinted({ code: WARRIOR, name: "Warrior", type: "hero", sphere: "tactics", threat: 7, willpower: 1, attack: 2, defense: 1, health: 3, traits: ["Warrior"] }));
  cards.set(HEALER, definePrinted({ code: HEALER, name: "Healer", type: "hero", sphere: "spirit", threat: 6, willpower: 1, attack: 1, defense: 1, health: 3, traits: ["Isengard"] }));
  const stage = starter.definition.stages[0]?.code;
  const printed = stage ? cards.get(stage) : undefined;
  if (stage && printed) cards.set(stage, { ...printed, questPoints: 5 });
  base = { ...starter, cards };
});

export const trigger = (run: Run, tab: Table, cardId: string, effectId: string, payments?: { heroId: string; amount: number }[]): Run => send(run, { type: "Trigger", cardId, effectId, ...(payments ? { payments } : {}) }, tab.ctx);

export const withScene = (effects: readonly Effect[], scene: Parameters<typeof table>[1] = {}, resources = 6): Table => table(effects, scene, resources);
