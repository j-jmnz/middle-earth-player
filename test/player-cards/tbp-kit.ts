// Rules: rr.action, rr.response, rr.attachment-cards, rr.threat-threat-dial (data/rules/entries.json).
// The table kit of the player-card tests of The Brandywine Pursuit (310074 to 310084; A Long-extended Party, fan-made: docs/brief.md, Fan-made content): the printed cards, the stand-ins and the table builder. Importing it registers the `beforeAll` that loads the printed cards, so a test file imports it once, at the top.
import { beforeAll } from "vitest";

import type { Effect } from "../../src/catalog/boundary.ts";
import { definePrinted } from "../../src/rules/core/printed.ts";
import { loadPrinted } from "../harness/catalog.ts";
import { playerTableFor } from "../harness/player-table.ts";
import { type Run, type Table, send } from "../harness/scene.ts";
import { starterBase } from "../scenarios/a-shadow-of-the-past/starter-scene.ts";

export const GHAN = "310074";
export const OSE = "310075";
export const DRU = "310076";
export const GATHERER = "310077";
export const DRU_BURI = "310078";
export const SEER = "310079";
export const HUNTER = "310080";
export const DARTS = "310081";
export const PUKEL = "310082";
export const STAFF = "310083";
// Celador (Children of Eorl), whose Response hears a Trap attaching to an enemy.
export const CELADOR = "300002";
export const BLADE = "04031";
export const MASTERS = "310084";
export const IMMUNE = "immunefoe";
// Stand-ins. The Foe stays where it is put (staging area); the locations differ in their Threat.
export const FOE = "foe";
export const TOUGH = "tough";
export const LOC3 = "loc3";
export const OBJECTIVE = "objectivecard";
export const LOC4 = "loc4";
export const LOC1 = "loc1";
export const LORE_ATT = "loreatt";
export const LORE_CARD = "lorecard";
export const WOSE = "wose";
export const LEADER = "leader";

export let base: Awaited<ReturnType<typeof starterBase>>;

export const table = playerTableFor(() => base);

beforeAll(async () => {
  const starter = await starterBase();
  const cards = new Map([...starter.cards, ...(await loadPrinted([GHAN, OSE, DRU, GATHERER, DRU_BURI, SEER, HUNTER, DARTS, PUKEL, STAFF, CELADOR, BLADE, MASTERS]))]);
  cards.set("stage", definePrinted({ code: "stage", name: "Stage", type: "quest", questPoints: 5 }));
  cards.set(FOE, definePrinted({ code: FOE, name: "Foe", type: "enemy", threat: 2, engagementCost: 50, attack: 1, defense: 2, health: 9, traits: ["Orc"] }));
  cards.set(TOUGH, definePrinted({ code: TOUGH, name: "Tough", type: "enemy", threat: 2, engagementCost: 50, attack: 1, defense: 2, health: 9, keywords: { toughness: 1 } }));
  cards.set(IMMUNE, definePrinted({ code: IMMUNE, name: "Immune Foe", type: "enemy", threat: 2, engagementCost: 50, attack: 1, defense: 3, health: 9, keywords: { immuneToPlayerCardEffects: true } }));
  cards.set(LOC1, definePrinted({ code: LOC1, name: "Loc One", type: "location", threat: 1, questPoints: 3 }));
  cards.set(OBJECTIVE, definePrinted({ code: OBJECTIVE, name: "Objective", type: "objective" }));
  cards.set(LOC3, definePrinted({ code: LOC3, name: "Loc Three", type: "location", threat: 3, questPoints: 3 }));
  cards.set(LOC4, definePrinted({ code: LOC4, name: "Loc Four", type: "location", threat: 4, questPoints: 3 }));
  cards.set(LORE_ATT, definePrinted({ code: LORE_ATT, name: "Lore Attachment", type: "attachment", sphere: "lore", cost: 1 }));
  cards.set(LORE_CARD, definePrinted({ code: LORE_CARD, name: "Lore Card", type: "ally", sphere: "lore", cost: 2, willpower: 1, attack: 1, defense: 1, health: 2 }));
  cards.set(WOSE, definePrinted({ code: WOSE, name: "Wose", type: "hero", sphere: "lore", threat: 8, willpower: 2, attack: 1, defense: 1, health: 3, traits: ["Wose"], isUnique: true }));
  cards.set(LEADER, definePrinted({ code: LEADER, name: "Leader", type: "hero", sphere: "leadership", threat: 7, willpower: 1, attack: 1, defense: 1, health: 3 }));
  const stage = starter.definition.stages[0]?.code;
  const printed = stage ? cards.get(stage) : undefined;
  if (stage && printed) cards.set(stage, { ...printed, questPoints: 5 });
  base = { ...starter, cards };
});

export const trigger = (run: Run, tab: Table, cardId: string, effectId: string): Run => send(run, { type: "Trigger", cardId, effectId }, tab.ctx);

export const withScene = (effects: readonly Effect[], scene: Parameters<typeof table>[1] = {}, resources = 6): Table => table(effects, scene, resources);
