// Rules: rr.response, rr.action, rr.cost (data/rules/entries.json).
// The table kit of the player-card tests of Fire on the Eastemnet (302038 to 302051): the stand-in cards, the table builder and the helpers the test files share. Importing it registers the `beforeAll` that loads the printed cards,
// so a test file imports it once, at the top.
import { beforeAll } from "vitest";

import type { Effect } from "../../src/catalog/boundary.ts";
import { definePrinted } from "../../src/rules/core/printed.ts";
import { starterBase } from "../scenarios/a-shadow-of-the-past/starter-scene.ts";
import { loadPrinted } from "../harness/catalog.ts";
import { type Run, type Table, send } from "../harness/scene.ts";
import { playerTableFor } from "../harness/player-table.ts";

export const ALAGOS = "302038";
export const FAUNITH = "302039";
export const MESSENGER = "302040";
export const VETERAN = "302041";
export const CHIEFTAIN = "302042";
export const BOX = "302043";
export const HERBMASTER = "302044";
export const GRIP = "302045";
export const FANG = "302046";
export const WOLF = "302047";
export const ROOSTS = "302048";
export const BREATH = "302049";
export const CROWN = "302050";
export const FATE = "302051";
// Real cards the tests play: A Lesson in Caution lowers a threat, Flight of the Eagles shuffles the set-aside Eagle of the North (an Encounter card) into the encounter deck.
export const LESSON = "301004";
export const FLIGHT = "19032";
export const NORTH = "19035";
// Stand-ins: a Leadership hero, a Noble hero, an Eagle hero, a Noldor hero and a Lore hero that is no Noldor; an Eagle ally of cost 2 and one of cost 3; a Leadership Creature ally that is no Eagle, a Lore Creature ally no stand-in hero can match; a far enemy and two locations.
export const PAL = "pal";
export const NOBLE = "noble";
export const EAGLEHERO = "eaglehero";
export const SAGE = "sage";
export const SCHOLAR = "scholar";
export const EAGLE = "eagle";
export const BIGEAGLE = "bigeagle";
export const HOUND = "hound";
export const CRITTER = "critter";
export const LURKER = "lurker";
export const PLACE = "place";
export const ROAD = "road";
export const CARD = "card";
// A Restricted attachment with no "Attach to" line: it may go on any character.
export const SADDLE = "saddle";

export let base: Awaited<ReturnType<typeof starterBase>>;
export const table = playerTableFor(() => base);

beforeAll(async () => {
  const starter = await starterBase();
  const cards = new Map([...starter.cards, ...(await loadPrinted([ALAGOS, FAUNITH, MESSENGER, VETERAN, CHIEFTAIN, BOX, HERBMASTER, GRIP, FANG, WOLF, ROOSTS, BREATH, CROWN, FATE, LESSON, FLIGHT, NORTH]))]);
  cards.set(NOBLE, definePrinted({ code: NOBLE, name: "Noble", type: "hero", sphere: "leadership", threat: 7, willpower: 1, attack: 1, defense: 1, health: 3, traits: ["Noble"] }));
  cards.set(EAGLEHERO, definePrinted({ code: EAGLEHERO, name: "Eagle Hero", type: "hero", sphere: "tactics", threat: 8, willpower: 2, attack: 1, defense: 1, health: 3, traits: ["Eagle"] }));
  cards.set(SAGE, definePrinted({ code: SAGE, name: "Sage", type: "hero", sphere: "lore", threat: 5, willpower: 1, attack: 1, defense: 1, health: 3, traits: ["Noldor"] }));
  cards.set(SCHOLAR, definePrinted({ code: SCHOLAR, name: "Scholar", type: "hero", sphere: "lore", threat: 5, willpower: 1, attack: 1, defense: 1, health: 3, traits: ["Dwarf"] }));
  cards.set(EAGLE, definePrinted({ code: EAGLE, name: "Eagle Ally", type: "ally", sphere: "leadership", cost: 2, willpower: 1, attack: 1, defense: 1, health: 2, traits: ["Creature", "Eagle"] }));
  cards.set(BIGEAGLE, definePrinted({ code: BIGEAGLE, name: "Big Eagle", type: "ally", sphere: "leadership", cost: 3, willpower: 2, attack: 2, defense: 2, health: 3, isUnique: true, traits: ["Creature", "Eagle"] }));
  cards.set(CRITTER, definePrinted({ code: CRITTER, name: "Critter", type: "ally", sphere: "leadership", cost: 1, willpower: 1, attack: 1, defense: 1, health: 1, traits: ["Creature"] }));
  cards.set(HOUND, definePrinted({ code: HOUND, name: "Hunting Hound", type: "ally", sphere: "lore", cost: 3, willpower: 1, attack: 1, defense: 1, health: 2, traits: ["Creature"] }));
  cards.set(LURKER, definePrinted({ code: LURKER, name: "Lurker", type: "enemy", threat: 2, engagementCost: 50, attack: 2, defense: 1, health: 9 }));
  cards.set(PLACE, definePrinted({ code: PLACE, name: "Place", type: "location", threat: 1, questPoints: 3 }));
  cards.set(ROAD, definePrinted({ code: ROAD, name: "Road", type: "location", threat: 1, questPoints: 2, traits: ["Plains"] }));
  cards.set(SADDLE, definePrinted({ code: SADDLE, name: "Saddle", type: "attachment", sphere: "neutral", cost: 0, keywords: { restricted: true } }));
  base = { ...starter, cards };
});

export const used = (run: Run, tab: Table, cardId: string, effectId: string, payments?: { heroId: string; amount: number }[]): Run => send(run, { type: "Trigger", cardId, effectId, ...(payments ? { payments } : {}) }, tab.ctx);
export type { Effect };
