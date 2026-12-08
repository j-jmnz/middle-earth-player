// Rules: rr.cancel, rr.response, rr.action (data/rules/entries.json).
// The table kit of the player-card tests of The Aldburg Plot (301001 to 301011): the stand-in cards, the table builder and the helpers both test files read. Importing it registers the `beforeAll` that loads the printed cards,
// so a test file imports it once, at the top.
import { beforeAll } from "vitest";

import type { Effect } from "../../../src/catalog/boundary.ts";
import { definePrinted } from "../../../src/rules/core/printed.ts";
import type { ScenarioState } from "../../../src/rules/core/state.ts";
import { fixtureDefinition } from "../../../src/rules/core/test-fixture.ts";
import { reduce, startScenario } from "../../../src/rules/engine/reduce.ts";
import { SIDE_CARDS } from "../../../src/rules/families/sidequests/fixture.ts";
import { starterBase } from "../a-shadow-of-the-past/starter-scene.ts";
import { loadPrinted } from "../../harness/catalog.ts";
import { type Run, type Scene, type Table, begin, send } from "../../harness/scene.ts";
import { playerTableFor } from "../../harness/player-table.ts";

export const FATTY = "301001";
export const WIDFAST = "301002";
export const LILY = "301003";
export const LESSON = "301004";
export const THERE = "301005";
export const SHIRRIFF = "301006";
export const WEEP = "301007";
export const FEAR = "301008";
export const HORN = "301009";
export const TOM = "301010";
export const GAVIN = "301011";
// A stand-in enemy that is non-unique with Threat 2, Attack 2 and Defense 1 (engagement cost 50: it stays in the staging area), a unique one, and an Orc of the same Trait as the Goblin in the victory display.
export const LURKER = "lurker";
export const UNIQUE = "unique";
export const ORC = "orc";
export const GOBLIN = "goblin";
export const HOBBIT = "hobbit";
export const CREATURE = "creature";
export const SAGE = "sage";
export const GRIEF = "grief";
export const SCOUT = "scout";
export const WARRIOR = "warrior";
export const SPIRIT = "spirit";
export const BOOST = "boost";
export const BRUTE = "brute";
export const PLACE = "place";
export const ROAD = "road";
export const DOCK = "dock";
export const PAL = "pal";
export const CARD = "card";

export let base: Awaited<ReturnType<typeof starterBase>>;

// A treachery whose shadow effect gives the attacker +3 Attack (a fixture record, line fixture:A:1).
export const boostShadow: Effect = { id: "boost:shadow:1", cardCode: BOOST, lines: ["fixture:A:1"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "attack", amount: 3, until: "endOfAttack", target: "attacker" }] };

const plain = playerTableFor(() => base);
export const table = (effects: readonly Effect[], scene: Scene = {}, resources = 6): Table => plain([...effects, boostShadow], scene, resources);

beforeAll(async () => {
  const starter = await starterBase();
  const cards = new Map([...starter.cards, ...(await loadPrinted([FATTY, WIDFAST, LILY, LESSON, THERE, SHIRRIFF, WEEP, FEAR, HORN, TOM, GAVIN]))]);
  cards.set(LURKER, definePrinted({ code: LURKER, name: "Lurker", type: "enemy", threat: 2, engagementCost: 50, attack: 2, defense: 1, health: 9 }));
  cards.set(UNIQUE, definePrinted({ code: UNIQUE, name: "Unique", type: "enemy", isUnique: true, threat: 2, engagementCost: 50, attack: 2, defense: 1, health: 9 }));
  cards.set(ORC, definePrinted({ code: ORC, name: "Orc", type: "enemy", threat: 1, engagementCost: 50, attack: 1, defense: 1, health: 9, traits: ["Orc"] }));
  cards.set(GOBLIN, definePrinted({ code: GOBLIN, name: "Goblin", type: "enemy", threat: 1, engagementCost: 50, attack: 1, defense: 1, health: 9, traits: ["Goblin", "Orc"] }));
  cards.set(HOBBIT, definePrinted({ code: HOBBIT, name: "Hobbit Ally", type: "ally", sphere: "lore", cost: 1, willpower: 1, attack: 2, defense: 3, health: 2, traits: ["Hobbit"] }));
  cards.set(CREATURE, definePrinted({ code: CREATURE, name: "Hunting Hound", type: "ally", sphere: "lore", cost: 3, willpower: 1, attack: 1, defense: 1, health: 2, traits: ["Creature"] }));
  cards.set(SAGE, definePrinted({ code: SAGE, name: "Sage", type: "hero", sphere: "lore", threat: 5, willpower: 1, attack: 1, defense: 1, health: 3, traits: ["Noldor"] }));
  cards.set(WARRIOR, definePrinted({ code: WARRIOR, name: "Warrior", type: "hero", sphere: "tactics", threat: 6, willpower: 1, attack: 2, defense: 1, health: 3, traits: ["Warrior"] }));
  cards.set(SPIRIT, definePrinted({ code: SPIRIT, name: "Spirit", type: "hero", sphere: "spirit", threat: 5, willpower: 1, attack: 1, defense: 1, health: 3 }));
  cards.set(SCOUT, definePrinted({ code: SCOUT, name: "Scout", type: "hero", sphere: "tactics", threat: 6, willpower: 1, attack: 1, defense: 1, health: 3, traits: ["Scout"] }));
  cards.set(GRIEF, definePrinted({ code: GRIEF, name: "Grief", type: "treachery" }));
  cards.set(BOOST, definePrinted({ code: BOOST, name: "Boost", type: "treachery" }));
  cards.set(BRUTE, definePrinted({ code: BRUTE, name: "Brute", type: "enemy", threat: 1, engagementCost: 50, attack: 2, defense: 0, health: 9 }));
  cards.set(PLACE, definePrinted({ code: PLACE, name: "Place", type: "location", threat: 1, questPoints: 3 }));
  cards.set(ROAD, definePrinted({ code: ROAD, name: "Road", type: "location", threat: 1, questPoints: 2 }));
  cards.set(DOCK, definePrinted({ code: DOCK, name: "Dock", type: "location", threat: 1, questPoints: 2 }));
  base = { ...starter, cards };
});

export const trigger = (run: Run, tab: Table, cardId: string, effectId: string, payments?: { heroId: string; amount: number }[]): Run => send(run, { type: "Trigger", cardId, effectId, ...(payments ? { payments } : {}) }, tab.ctx);

// The quest phase from the commit step: nothing commits, Pass reveals the encounter deck's top card (the staging step) and stops where the engine asks for a Response.
export function revealed(tab: Table, state = tab.state): Run {
  const open = { ...state, phase: "Quest" as const, boundaryPhase: "Quest" as const, mode: "questCommit" as const, window: { kind: "pass" as const }, activeSeat: 0 };
  return send(begin(open), { type: "Pass" }, tab.ctx);
}

// A game of the fixture quest as it starts: the heroes and the deck of one player, the opening hand kept so that the Setup lines of the heroes resolve (src/rules/families/sidequests/setup.ts).
export function started(effects: readonly Effect[], heroes: readonly string[], deck: readonly string[], seed = 4): { state: ScenarioState; ctx: { effects: readonly Effect[]; cards: typeof base.cards } } {
  const ctx = { effects, cards: new Map([...SIDE_CARDS, ...base.cards]) };
  let state = startScenario({ seatCount: 1, seed, threatModifier: 0, definition: fixtureDefinition(["stage"]), seats: [{ heroes: [...heroes], deck: [...deck] }], encounterDeck: [], questDeck: ["stage"] }, ctx);
  for (let guard = 0; guard < 6 && state.window?.kind === "mulligan"; guard += 1) {
    const kept = reduce(state, { type: "Keep" }, ctx);
    if (kept.ok) state = kept.state;
  }
  return { state, ctx };
}
