// Rules: rr.action, rr.response, rr.limits (data/rules/entries.json).
// The table kit of the player-card tests of The Shire's Reckoning (307001 to 307023; A Long-extended Party, fan-made: docs/brief.md, Fan-made content): the printed cards of the pack, the stand-ins, the table builder and `started`. Importing it
// registers the `beforeAll` that loads the printed cards, so a test file imports it once, at the top.
import { beforeAll } from "vitest";

import type { Effect } from "../../src/catalog/boundary.ts";
import { definePrinted } from "../../src/rules/core/printed.ts";
import type { ScenarioState } from "../../src/rules/core/state.ts";
import { fixtureDefinition } from "../../src/rules/core/test-fixture.ts";
import { reduce, startScenario } from "../../src/rules/engine/reduce.ts";
import { loadPrinted } from "../harness/catalog.ts";
import { playerTableFor } from "../harness/player-table.ts";
import { type Run, type Scene, type Table, send } from "../harness/scene.ts";
import { starterBase } from "../scenarios/a-shadow-of-the-past/starter-scene.ts";

export const ELENA = "307001";
export const TOM = "307002";
export const GOLDBERRY = "307003";
export const LOBELIA = "307004";
export const PARTY = "307005";
export const SLUMBER = "307006";
export const SLAYING = "307007";
export const LYRE = "307008";
export const BILBO = "307009";
export const HEY_DOL = "307010";
export const FATTY = "307011";
export const BELL = "307012";
export const DAUGHTER = "307013";
export const FRODO = "307014";
export const WALKING_SONG = "307015";
export const SING = "307016";
export const LAMENTER = "307017";
export const SPOONS = "307018";
export const BURGLAR = "307019";
export const HORN = "307020";
export const SECRET = "307021";
export const RIDDLE = "307022";
export const CREATURE = "307023";
// Stand-ins: enemies that stay where they are put (the Weak has engagement cost 50 and a Threat of 2), an Ent card, a plain event and attachment, a Mount, a Hobbit hero and a location.
export const WEAK = "weak";
export const ENT = "ent";
export const CARD = "card";
export const ITEM = "item";
export const MOUNT = "mount";
export const HOBBIT = "hobbit";
export const PLACE = "place";
export const PLAIN = "plain";
// A card that prints flavor text (the catalog's hasFlavor), for Bilbo Baggins; CARD prints none.
export const FLAVOR = "flavor";
export const WARRIOR = "warrior";
export const SPIRIT = "spirit";
export const GEAR = "gear";
export const PRESENT = "present";
export const TREACHERY = "treachery";
// The Birthday-present stand-in: an attachment with a Guarded record (the app's own are encounter-guarded treasures).
export const PRESENT_RECORD: Effect = { id: "present:constant:1", cardCode: PRESENT, lines: ["present:A:1"], timing: "constant", instructions: [{ verb: "Guarded", types: ["enemy"] }] };
export const FOE1 = "foe1";
export const BILBO_HERO = "02001";

export let base: Awaited<ReturnType<typeof starterBase>>;

export const table = playerTableFor(() => base);

beforeAll(async () => {
  const starter = await starterBase();
  const cards = new Map([...starter.cards, ...(await loadPrinted([BILBO_HERO, ELENA, TOM, GOLDBERRY, LOBELIA, PARTY, SLUMBER, SLAYING, LYRE, BILBO, HEY_DOL, FATTY, BELL, DAUGHTER, FRODO, WALKING_SONG, SING, LAMENTER, SPOONS, BURGLAR, HORN, SECRET, RIDDLE, CREATURE]))]);
  cards.set("stage", definePrinted({ code: "stage", name: "Stage", type: "quest", questPoints: 5 }));
  cards.set(WEAK, definePrinted({ code: WEAK, name: "Weak", type: "enemy", threat: 2, engagementCost: 50, attack: 1, defense: 2, health: 9 }));
  cards.set(ENT, definePrinted({ code: ENT, name: "Ent", type: "ally", sphere: "spirit", cost: 1, willpower: 1, attack: 1, defense: 1, health: 3, traits: ["Ent"] }));
  cards.set(CARD, definePrinted({ code: CARD, name: "Card", type: "event", sphere: "leadership", cost: 0 }));
  cards.set(ITEM, definePrinted({ code: ITEM, name: "Item", type: "attachment", sphere: "leadership", cost: 2, traits: ["Item"] }));
  cards.set(MOUNT, definePrinted({ code: MOUNT, name: "Mount", type: "attachment", sphere: "lore", cost: 0, traits: ["Mount"] }));
  cards.set(HOBBIT, definePrinted({ code: HOBBIT, name: "Hobbit", type: "hero", sphere: "lore", threat: 9, willpower: 1, attack: 1, defense: 1, health: 3, traits: ["Hobbit"], isUnique: true }));
  cards.set(PLACE, definePrinted({ code: PLACE, name: "Place", type: "location", threat: 1, questPoints: 5 }));
  cards.set(WARRIOR, definePrinted({ code: WARRIOR, name: "Warrior", type: "hero", sphere: "tactics", threat: 7, willpower: 1, attack: 2, defense: 1, health: 3, traits: ["Warrior"] }));
  cards.set(SPIRIT, definePrinted({ code: SPIRIT, name: "Spirit", type: "hero", sphere: "spirit", threat: 6, willpower: 1, attack: 1, defense: 1, health: 3 }));
  cards.set(PRESENT, definePrinted({ code: PRESENT, name: "Present", type: "attachment", sphere: "neutral", cost: 0, traits: ["Item"] }));
  cards.set(TREACHERY, definePrinted({ code: TREACHERY, name: "Treachery", type: "treachery" }));
  cards.set(GEAR, definePrinted({ code: GEAR, name: "Gear", type: "attachment", sphere: "leadership", cost: 0, keywords: { restricted: true } }));
  cards.set(FOE1, definePrinted({ code: FOE1, name: "Foe", type: "enemy", threat: 1, engagementCost: 50, attack: 1, defense: 1, health: 9 }));
  cards.set(FLAVOR, definePrinted({ code: FLAVOR, name: "Flavor", type: "event", sphere: "leadership", cost: 0, hasFlavor: true }));
  cards.set(PLAIN, definePrinted({ code: PLAIN, name: "Plain", type: "attachment", sphere: "leadership", cost: 0 }));
  base = { ...starter, cards };
});

export const trigger = (run: Run, tab: Table, cardId: string, effectId: string, payments?: { heroId: string; amount: number }[]): Run => send(run, { type: "Trigger", cardId, effectId, ...(payments ? { payments } : {}) }, tab.ctx);

export const withScene = (effects: readonly Effect[], scene: Scene = {}, resources = 6): Table => table(effects, scene, resources);

// A game of the fixture quest as it starts: the heroes and the deck of one player, the opening hand kept so that the Setup lines of the heroes resolve.
export function started(effects: readonly Effect[], heroes: readonly string[], deck: readonly string[], seed = 4, encounterDeck: readonly string[] = []): { state: ScenarioState; ctx: { effects: readonly Effect[]; cards: typeof base.cards } } {
  const ctx = { effects, cards: base.cards };
  let state = startScenario({ seatCount: 1, seed, threatModifier: 0, definition: fixtureDefinition(["stage"]), seats: [{ heroes: [...heroes], deck: [...deck] }], encounterDeck: [...encounterDeck], questDeck: ["stage"] }, ctx);
  for (let guard = 0; guard < 6 && state.window?.kind === "mulligan"; guard += 1) {
    const kept = reduce(state, { type: "Keep" }, ctx);
    if (kept.ok) state = kept.state;
  }
  return { state, ctx };
}
