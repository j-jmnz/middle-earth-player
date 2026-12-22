// Rules: rr.action, rr.response, rr.limits (data/rules/entries.json).
// The table kit of the player-card tests of Strange News in Bree (308001 to 308011; A Long-extended Party, fan-made: docs/brief.md, Fan-made content): the printed cards of the pack, the stand-ins and the table builder. Importing it registers the
// `beforeAll` that loads the printed cards, so a test file imports it once, at the top.
import { beforeAll } from "vitest";

import type { Effect } from "../../src/catalog/boundary.ts";
import { definePrinted } from "../../src/rules/core/printed.ts";
import type { ScenarioState } from "../../src/rules/core/state.ts";
import { fixtureDefinition } from "../../src/rules/core/test-fixture.ts";
import { reduce, startScenario } from "../../src/rules/engine/reduce.ts";
import { loadPrinted } from "../harness/catalog.ts";
import { playerTableFor } from "../harness/player-table.ts";
import { type Run, type Table, send } from "../harness/scene.ts";
import { starterBase } from "../scenarios/a-shadow-of-the-past/starter-scene.ts";

export const ALATAR = "308001";
export const PALLANDO = "308002";
export const LUIN = "308003";
export const VARIAG = "308004";
export const RACER = "308005";
export const EAST_HELPER = "308006";
export const STAFF = "308007";
export const EMISSARY = "308008";
export const CANNOT_PASS = "308009";
export const PERSUASION = "308010";
export const RODS = "308011";
export const BORN_ALOFT = "02029";
export const CORSAIR = "corsairship";
// Stand-ins. The Foe is an enemy that stays where it is put; the Brute has its highest printed attribute (Attack 3) and engages the player; the Spell is an event with the Spell trait.
export const FOE = "foe";
export const TAKING_INITIATIVE = "04002";
export const BRUTE = "brute";
export const CARD = "card";
export const EASTERLING = "easterling";
export const EASTER_HERO = "easterhero";
export const SIDE = "side";
export const PLACE = "place";
export const WARRIOR = "warrior";
export const LEADER = "leader";
export const SPELL_ATTACHMENT = "spellattachment";

export let base: Awaited<ReturnType<typeof starterBase>>;

export const table = playerTableFor(() => base);

beforeAll(async () => {
  const starter = await starterBase();
  const cards = new Map([...starter.cards, ...(await loadPrinted([ALATAR, PALLANDO, LUIN, VARIAG, RACER, EAST_HELPER, STAFF, EMISSARY, CANNOT_PASS, PERSUASION, RODS, TAKING_INITIATIVE, BORN_ALOFT]))]);
  cards.set("stage", definePrinted({ code: "stage", name: "Stage", type: "quest", questPoints: 5 }));
  cards.set(FOE, definePrinted({ code: FOE, name: "Foe", type: "enemy", threat: 2, engagementCost: 50, attack: 1, defense: 2, health: 9 }));
  cards.set(BRUTE, definePrinted({ code: BRUTE, name: "Brute", type: "enemy", threat: 2, engagementCost: 50, attack: 3, defense: 1, health: 2, traits: ["Orc"] }));
  cards.set(CORSAIR, definePrinted({ code: CORSAIR, name: "Corsair Ship", type: "enemy", ship: "enemy", threat: 2, engagementCost: 50, attack: 3, defense: 1, health: 3, traits: ["Corsair", "Ship"] }));
  cards.set(CARD, definePrinted({ code: CARD, name: "Card", type: "event", sphere: "leadership", cost: 0 }));
  cards.set(EASTERLING, definePrinted({ code: EASTERLING, name: "Easterling", type: "ally", sphere: "neutral", cost: 1, willpower: 0, attack: 1, defense: 1, health: 3, traits: ["Easterling"] }));
  cards.set(EASTER_HERO, definePrinted({ code: EASTER_HERO, name: "Easter Hero", type: "hero", sphere: "tactics", threat: 8, willpower: 1, attack: 2, defense: 1, health: 4, traits: ["Easterling"], isUnique: true }));
  cards.set(SIDE, definePrinted({ code: SIDE, name: "Side", type: "player-side-quest", sphere: "spirit", cost: 0, questPoints: 8 }));
  cards.set(PLACE, definePrinted({ code: PLACE, name: "Place", type: "location", threat: 1, questPoints: 5 }));
  cards.set(WARRIOR, definePrinted({ code: WARRIOR, name: "Warrior", type: "hero", sphere: "tactics", threat: 7, willpower: 1, attack: 2, defense: 1, health: 3, traits: ["Warrior"] }));
  cards.set(LEADER, definePrinted({ code: LEADER, name: "Leader", type: "hero", sphere: "leadership", threat: 7, willpower: 1, attack: 1, defense: 1, health: 3, traits: ["Noble"], isUnique: true }));
  cards.set(SPELL_ATTACHMENT, definePrinted({ code: SPELL_ATTACHMENT, name: "Spell attachment", type: "attachment", sphere: "lore", cost: 0, traits: ["Spell"] }));
  // The scene's first quest stage prints 5 quest points here, so that a test can place progress on it and leave points over.
  const stage = starter.definition.stages[0]?.code;
  const printed = stage ? cards.get(stage) : undefined;
  if (stage && printed) cards.set(stage, { ...printed, questPoints: 5 });
  base = { ...starter, cards };
});

export const trigger = (run: Run, tab: Table, cardId: string, effectId: string, payments?: { heroId: string; amount: number }[]): Run => send(run, { type: "Trigger", cardId, effectId, ...(payments ? { payments } : {}) }, tab.ctx);

export const withScene = (effects: readonly Effect[], scene: Parameters<typeof table>[1] = {}, resources = 6): Table => table(effects, scene, resources);

// A game of the fixture quest as it starts: the heroes and the deck of one player, the opening hand kept so that the Setup lines of the heroes resolve.
export function started(effects: readonly Effect[], heroes: readonly string[], deck: readonly string[], seed = 4): { state: ScenarioState; ctx: { effects: readonly Effect[]; cards: typeof base.cards } } {
  const ctx = { effects, cards: base.cards };
  let state = startScenario({ seatCount: 1, seed, threatModifier: 0, definition: fixtureDefinition(["stage"]), seats: [{ heroes: [...heroes], deck: [...deck] }], encounterDeck: [], questDeck: ["stage"] }, ctx);
  for (let guard = 0; guard < 6 && state.window?.kind === "mulligan"; guard += 1) {
    const kept = reduce(state, { type: "Keep" }, ctx);
    if (kept.ok) state = kept.state;
  }
  return { state, ctx };
}
