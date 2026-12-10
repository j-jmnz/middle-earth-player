// Rules: rr.response, rr.action, rr.cost, rr.limits, rr.attachment-cards (data/rules/entries.json).
// The table kit of the player-card tests of Mustering of the Rohirrim (305144 to 305154): the stand-in cards, the table builder and the helpers the test files share. Importing it registers the `beforeAll`
// so a test file imports it once, at the top.
import { beforeAll } from "vitest";

import type { Effect } from "../../src/catalog/boundary.ts";
import { definePrinted } from "../../src/rules/core/printed.ts";
import { starterBase } from "../scenarios/a-shadow-of-the-past/starter-scene.ts";
import { loadPrinted } from "../harness/catalog.ts";
import { type Run, type Table, send } from "../harness/scene.ts";
import { offeredLater, passAll, playerTableFor } from "../harness/player-table.ts";

export { offeredLater };

export const ROWAN = "305144";
export const OSBERA = "305145";
export const OUTPOST = "305146";
export const LIE = "305147";
export const DOGS = "305148";
export const PONY = "305149";
export const BIRNA = "305150";
export const DESCENDANTS = "305151";
export const WELCOME = "305152";
export const SUBDUED = "305153";
export const HAT = "305154";
// A location of 3 quest points in the starter scene's encounter deck, and a second one.
export const HILL = "141036";
export const MARSH = "141037";
// Stand-ins. Heroes: a Beorning of Tactics (health 4), a Beorning of Leadership, a Hobbit of Leadership (the starter scene's `pal`), a Lore hero, a Warrior of Tactics, a Spirit hero (Mystic). Allies: a Beorning of cost 2, a unique Beorning of cost 3, a Scout of cost 1.
export const BEORN = "beorn";
export const BEORN2 = "beorn2";
export const PAL = "pal";
export const SAGE = "sage";
export const WARRIOR = "warrior";
export const MYSTIC = "mystic";
export const CUB = "cub";
export const ELDERBEAR = "elderbear";
export const SCOUT = "scout";
// An attachment of Leadership that goes on a location (Rowan hears it), one that goes on a hero, an event with a cost to pay, and the filler card of a deck.
export const SIGNPOST = "signpost";
export const RING = "ring";
export const TRINKET = "trinket";
// A boon attachment of Leadership (a campaign card, kept out of "your collection", ALeP FAQ 3.332).
export const BOON = "boonlet";
export const CARD = "card";
// Enemies: one that is damaged by the test and attacks, and a unique one.
export const FOE = "foe";
export const BRUTE = "brute";
// An action that spends 1 resource from a hero's pool for an effect (not a card play), as Beorn's Welcome hears.
export const SPEND = "spend";
// A Restricted attachment with no "Attach to" line. Enemies that hit hard and soft: an Ogre of Attack 4 and a Nip of Attack 1, both engaged at the scene.
export const MOUNT = "mount";
export const OGRE = "ogre";
export const NIP = "nip";
// An enemy considered engaged with every player while it waits in the staging area (the Watcher in the Water, rr.engaged).
export const WATCHER = "watcher";
// An action that heals 1 damage from a damaged enemy (no card does it in the pack: Subdued keeps its -4 after the damage is gone).
export const HEALER = "healer";
const standIns: readonly Effect[] = [
  { id: "healer:action:1", cardCode: HEALER, lines: ["fixture:A:6"], timing: "action", instructions: [{ verb: "Pick", pick: { type: "enemy", control: "any", damaged: true } }, { verb: "Heal", amount: 1, target: "picked" }] },
  { id: "watcher:constant:1", cardCode: WATCHER, lines: ["fixture:A:5"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "engagedWithAll", amount: 1, until: "whileSourceInPlay", target: "self" }] },
  { id: "signpost:constant:1", cardCode: SIGNPOST, lines: ["fixture:A:1"], timing: "constant", instructions: [{ verb: "AttachesTo", hosts: [{ type: "location", control: "any" }] }] },
  { id: "ring:constant:1", cardCode: RING, lines: ["fixture:A:2"], timing: "constant", instructions: [{ verb: "AttachesTo", hosts: [{ type: "hero", control: "any" }] }] },
  { id: "spend:action:1", cardCode: SPEND, lines: ["fixture:A:4"], timing: "action", cost: [{ kind: "resources", amount: 1, sphere: "tactics" }], instructions: [{ verb: "Ready" }] },
];

export let base: Awaited<ReturnType<typeof starterBase>>;
const built = playerTableFor(() => base);
/** The table on the records and the stand-in cards. */
export const table = (effects: readonly Effect[], scene: Parameters<typeof built>[1] = {}, resources = 6): Table => built([...effects, ...standIns], scene, resources);

beforeAll(async () => {
  const starter = await starterBase();
  const cards = new Map([...starter.cards, ...(await loadPrinted(["01036", "01054", "04108", "06134", "06142", "08034", "145011", ROWAN, OSBERA, OUTPOST, LIE, DOGS, PONY, BIRNA, DESCENDANTS, WELCOME, SUBDUED, HAT, HILL, MARSH]))]);
  const hero = (code: string, name: string, sphere: "leadership" | "tactics" | "spirit" | "lore", traits: string[], health = 3) => cards.set(code, definePrinted({ code, name, type: "hero", sphere, threat: 7, willpower: 1, attack: 2, defense: 1, health, isUnique: true, traits }));
  hero(BEORN, "Beorn Hero", "tactics", ["Beorning"], 4);
  hero(BEORN2, "Beorn Cousin", "leadership", ["Beorning"], 4);
  hero(SAGE, "Sage", "lore", []);
  hero(WARRIOR, "Warrior", "tactics", ["Warrior"]);
  hero(MYSTIC, "Mystic", "spirit", []);
  const ally = (code: string, name: string, cost: number, traits: string[], health: number, isUnique = false) => cards.set(code, definePrinted({ code, name, type: "ally", sphere: "tactics", cost, willpower: 1, attack: 1, defense: 1, health, isUnique, traits }));
  ally(CUB, "Bear Cub", 2, ["Beorning"], 3);
  ally(ELDERBEAR, "Elder Bear", 3, ["Beorning"], 4, true);
  ally(SCOUT, "Scout Ally", 1, ["Scout"], 2);
  cards.set(SIGNPOST, definePrinted({ code: SIGNPOST, name: "Signpost", type: "attachment", sphere: "leadership", cost: 0 }));
  cards.set(RING, definePrinted({ code: RING, name: "Ring Trinket", type: "attachment", sphere: "leadership", cost: 0 }));
  cards.set(BOON, definePrinted({ code: BOON, name: "Boonlet", type: "attachment", sphere: "leadership", cost: 0, campaignKind: "boon" }));
  cards.set(TRINKET, definePrinted({ code: TRINKET, name: "Trinket", type: "attachment", sphere: "lore", cost: 0 }));
  cards.set(SPEND, definePrinted({ code: SPEND, name: "Spender", type: "ally", sphere: "tactics", cost: 1, willpower: 1, attack: 1, defense: 1, health: 2 }));
  cards.set(MOUNT, definePrinted({ code: MOUNT, name: "Mount", type: "attachment", sphere: "neutral", cost: 0, keywords: { restricted: true } }));
  cards.set(OGRE, definePrinted({ code: OGRE, name: "Ogre", type: "enemy", threat: 1, engagementCost: 50, attack: 4, defense: 0, health: 9 }));
  cards.set(NIP, definePrinted({ code: NIP, name: "Nip", type: "enemy", threat: 1, engagementCost: 50, attack: 1, defense: 0, health: 9 }));
  cards.set(HEALER, definePrinted({ code: HEALER, name: "Healer", type: "ally", sphere: "lore", cost: 1, willpower: 1, attack: 1, defense: 1, health: 2 }));
  cards.set(WATCHER, definePrinted({ code: WATCHER, name: "Watcher", type: "enemy", threat: 1, engagementCost: 50, attack: 2, defense: 0, health: 9 }));
  cards.set(FOE, definePrinted({ code: FOE, name: "Foe", type: "enemy", threat: 1, engagementCost: 50, attack: 2, defense: 0, health: 9 }));
  cards.set(BRUTE, definePrinted({ code: BRUTE, name: "Brute", type: "enemy", threat: 1, engagementCost: 50, attack: 2, defense: 0, health: 9, isUnique: true }));
  base = { ...starter, cards };
});

export const used = (run: Run, tab: Table, cardId: string, effectId: string, payments?: { heroId: string; amount: number }[]): Run => send(run, { type: "Trigger", cardId, effectId, ...(payments ? { payments } : {}) }, tab.ctx);

/** Every window passed (the responses too) until the game asks for something else. */
export const passed = (run: Run, tab: Table): Run => passAll(run, tab.ctx, { responses: true });
