// Rules: rr.response, rr.action, rr.cost, rr.cancel (data/rules/entries.json).
// The table kit of the player-card tests of The Gap of Rohan (303071 to 303083): the stand-in cards, the table builder and the helpers the test files share. Importing it registers the `beforeAll` that loads the printed cards,
// so a test file imports it once, at the top.
import { beforeAll, expect } from "vitest";

import type { Effect } from "../../src/catalog/boundary.ts";
import { definePrinted } from "../../src/rules/core/printed.ts";
import { starterBase } from "../scenarios/a-shadow-of-the-past/starter-scene.ts";
import { loadPrinted } from "../harness/catalog.ts";
import { type Run, type Table, send } from "../harness/scene.ts";
import { playCost } from "../../src/rules/player/attach.ts";
import { paymentsFor } from "../harness/auto-player.ts";
import { combat, passAll, playerTableFor, sendUnledgered, triggers } from "../harness/player-table.ts";

export const BARLIMAN = "303071";
export const NOB = "303072";
export const HARRY = "303073";
export const BOB = "303074";
export const PONY = "303075";
export const HALFPINT = "303076";
export const FORAGER = "303077";
export const PINT = "303078";
export const STADDLER = "303079";
export const PROTECTOR = "303080";
export const STOUT = "303081";
export const GIFT = "303082";
export const ARCHET = "303083";
// Real cards the tests play: A Lesson in Caution lowers a threat; Frodo's pal "Test of Will"-like helpers are not needed.
export const LESSON = "301004";
// Desperate Alliance gives control of a hero, with its attachments, to another player.
export const ALLIANCE = "132010";
// Steward of Gondor adds 2 resources to the hero it is attached to: the player card effect that Seasoned Forager bars.
export const STEWARD = "01026";
// Grim Resolve: "Ready all character cards in play", a real ready effect.
export const GRIM = "01025";
// Stand-ins. Heroes: a Bree hero of Spirit (unique) and one of Tactics, a Dwarf of Leadership, a Hobbit of Lore with 3 printed Willpower, one with only 1. Allies: a unique Bree ally, a Dúnedain ally, a Pony ally, a Hobbit ally. Attachments: two Item attachments, an
// attachment with no trait, a Mount. Enemies: a Brute (Attack 2, Defense 0, 9 hit points) and a Lurker far from engagement. A treachery whose shadow effect gives +3 Attack, and one whose shadow effect deals 1 damage to the defending character.
export const BREEHERO = "breehero";
export const WARDEN = "warden";
export const DWARF = "dwarf";
export const SCHOLAR = "scholar";
export const HOBBIT = "hobbit";
export const BREEALLY = "breeally";
export const GUARD = "guard";
export const PONYALLY = "ponyally";
export const ITEM = "item";
export const ITEM2 = "item2";
export const CHARM = "charm";
export const MOUNT = "mount";
export const CARD = "card";
export const BRUTE = "brute";
export const LURKER = "lurker";
export const WEAK = "weak";
export const BOOST = "boost";
export const STING = "sting";
// Weary Lands: "Shadow: Deal 1 damage to the defending character." (a real card, whose damage is a shadow effect, not combat damage).
export const WEARY = "21027";

/** The shadow effects of the stand-in shadow cards: the Boost gives +3 Attack, and the Sting +1 Attack. */
export const boostShadow: Effect = { id: "boost:shadow:1", cardCode: BOOST, lines: ["fixture:A:1"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "attack", amount: 3, until: "endOfAttack", target: "attacker" }] };
export const stingShadow: Effect = { id: "sting:shadow:1", cardCode: STING, lines: ["fixture:A:2"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfAttack", target: "attacker" }] };

export let base: Awaited<ReturnType<typeof starterBase>>;
const built = playerTableFor(() => base);
/** The table on the records and the stand-in shadow effects. */
export const table = (effects: readonly Effect[], scene: Parameters<typeof built>[1] = {}, resources = 6): Table => built([...effects, boostShadow, stingShadow], scene, resources);

beforeAll(async () => {
  const starter = await starterBase();
  const cards = new Map([...starter.cards, ...(await loadPrinted([BARLIMAN, NOB, HARRY, BOB, PONY, HALFPINT, FORAGER, PINT, STADDLER, PROTECTOR, STOUT, GIFT, ARCHET, LESSON, STEWARD, GRIM, WEARY, ALLIANCE]))]);
  const hero = (code: string, name: string, sphere: "leadership" | "tactics" | "spirit" | "lore", traits: string[], willpower = 1) => cards.set(code, definePrinted({ code, name, type: "hero", sphere, threat: 7, willpower, attack: 1, defense: 1, health: 3, isUnique: true, traits }));
  hero(BREEHERO, "Bree Hero", "spirit", ["Bree"], 2);
  hero(WARDEN, "Warden", "tactics", ["Dúnedain"], 1);
  hero(DWARF, "Dwarf", "leadership", ["Dwarf"], 1);
  hero(SCHOLAR, "Scholar", "lore", ["Scholar"], 3);
  hero(HOBBIT, "Hobbit Hero", "lore", ["Hobbit"], 1);
  cards.set(BREEALLY, definePrinted({ code: BREEALLY, name: "Bree Ally", type: "ally", sphere: "lore", cost: 1, willpower: 1, attack: 1, defense: 1, health: 2, isUnique: true, traits: ["Bree"] }));
  cards.set(GUARD, definePrinted({ code: GUARD, name: "Guard", type: "ally", sphere: "tactics", cost: 1, willpower: 0, attack: 1, defense: 1, health: 2, traits: ["Bree"] }));
  cards.set(PONYALLY, definePrinted({ code: PONYALLY, name: "Pony Ally", type: "ally", sphere: "lore", cost: 1, willpower: 0, attack: 0, defense: 0, health: 1, traits: ["Creature", "Pony"] }));
  cards.set(ITEM, definePrinted({ code: ITEM, name: "Trinket", type: "attachment", sphere: "lore", cost: 2, traits: ["Item"] }));
  cards.set(ITEM2, definePrinted({ code: ITEM2, name: "Keepsake", type: "attachment", sphere: "lore", cost: 2, traits: ["Item"] }));
  cards.set(CHARM, definePrinted({ code: CHARM, name: "Charm", type: "attachment", sphere: "lore", cost: 2, traits: ["Condition"] }));
  cards.set(MOUNT, definePrinted({ code: MOUNT, name: "Steed", type: "attachment", sphere: "lore", cost: 1, traits: ["Mount"] }));
  cards.set(BRUTE, definePrinted({ code: BRUTE, name: "Brute", type: "enemy", threat: 1, engagementCost: 50, attack: 2, defense: 0, health: 9 }));
  cards.set(WEAK, definePrinted({ code: WEAK, name: "Weakling", type: "enemy", threat: 1, engagementCost: 50, attack: 1, defense: 0, health: 9 }));
  cards.set(LURKER, definePrinted({ code: LURKER, name: "Lurker", type: "enemy", threat: 2, engagementCost: 50, attack: 2, defense: 1, health: 9 }));
  cards.set(BOOST, definePrinted({ code: BOOST, name: "Boost", type: "treachery" }));
  cards.set(STING, definePrinted({ code: STING, name: "Sting", type: "treachery" }));
  base = { ...starter, cards };
});

export const used = (run: Run, tab: Table, cardId: string, effectId: string, payments?: { heroId: string; amount: number }[]): Run => send(run, { type: "Trigger", cardId, effectId, ...(payments ? { payments } : {}) }, tab.ctx);

/** The effect ids offered while the Response windows that follow last, every seat passing in turn (a card offered to any seat is listed); the run ends at the first window that is no Response window. */
export function offeredLater(run: Run, tab: Table): { offered: string[]; run: Run } {
  const offered = new Set<string>();
  let next = run;
  for (let guard = 0; guard < 12 && next.state.window?.kind === "response"; guard += 1) {
    for (const id of triggers(next.state, tab)) offered.add(id);
    next = sendUnledgered(next, { type: "Pass" }, tab.ctx);
  }
  return { offered: [...offered], run: next };
}

/** The run goes on, every window passed, to the defense window of the next enemy attack: the first enemy is chosen when the player is asked which attacks first. */
export function toDefense(run: Run, tab: Table): Run {
  let next = passAll(run, tab.ctx, { responses: true });
  for (let guard = 0; guard < 3 && next.state.window?.kind === "chooseEnemy"; guard += 1) {
    next = passAll(sendUnledgered(next, { type: "ChooseEnemy", enemyId: next.state.window.options[0] ?? "" }, tab.ctx), tab.ctx, { responses: true });
  }
  expect(next.state.window?.kind).toBe("defense");
  return next;
}

/** The combat phase of the table up to the defense window of its first attack (`toDefense`). */
export const firstDefense = (tab: Table, state = tab.state): Run => toDefense(combat(state, tab), tab);

/** The resources the card `cardId` costs to play on `hostId` (an attachment's cost can depend on its host). */
export const costOn = (run: Run, tab: Table, cardId: string, hostId?: string): number => playCost(run.state, cardId, 0, tab.ctx, hostId ?? null) ?? 0;

/** Plays the card from hand on `hostId`, paying the cost that host sets (the harness `play` pays the cost with no host). */
export function playOn(run: Run, tab: Table, cardId: string, hostId: string): Run {
  const payments = paymentsFor(run.state, tab.ctx, 0, cardId, costOn(run, tab, cardId, hostId)) ?? [];
  return sendUnledgered(run, { type: "PlayCard", cardId, payments, hostId }, tab.ctx);
}

/** The payments for playing the event `cardId` from hand (its cost, read as the engine reads it). */
export const paymentsOf = (run: Run, tab: Table, cardId: string, seat = 0): { heroId: string; amount: number }[] => paymentsFor(run.state, tab.ctx, seat, cardId, playCost(run.state, cardId, seat, tab.ctx, null) ?? 0) ?? [];
