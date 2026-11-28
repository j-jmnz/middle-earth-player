// Rules: rr.forced, rr.shadow-effects, rr.reveal, rr.engaged, rr.travel, rr.damage, rr.cannot, rr.search, rr.running-out-of-cards, rr.player-elimination, rr.attacks-outside-the-combat-phase, rr.active-location, rr.quest-advancement (data/rules/entries.json).
// What a spec row cannot show about Under the Ash Mountains (vengeance-of-mordor part 7): the cards a deck discards or holds, the clock of the decks, an attack that goes on, the staging area's Threat, a cap over a round. Each title starts with its line id.
// The stand-in heroes have 2 Willpower, 2 Attack, 2 Defense and 6 hit points; a table opens on the quest phase on stage 1 (22106).
import { describe, expect, it } from "vitest";

import { destroyCard } from "../../../rules/core/destroy.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { UNATTRIBUTED } from "../../../rules/core/cause.ts";
import { placeDamage } from "../../../rules/core/damage.ts";
import { expireModifiers, flagged, updateCard } from "../../../rules/core/state.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { moveCard } from "../../../rules/core/zones.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { placeOnMainQuest, placeQuestProgress, stagingThreat } from "../../../rules/quest/quest.ts";
import { defeatSideQuest } from "../../../rules/families/sidequests/quest.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { fightEnemy, idOf, legalIntents, statOf, resolveRecords, send, tableFromLayout, where, type Layout } from "../../../../test/harness/scene-kit.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";

const ID = "under-the-ash-mountains";
const S1 = "22106";
const S2 = "22107";
const TUNNELS = "22092";
const HAUNT = "22093";
const DARKNESS = "22094";
const NAMELESS = "22095";
const TROLL = "22096";
const WEREWOLF = "22097";
const SPAWN = "22098";
const PATROL = "22099";
const CHASM = "22100";
const DEEPS = "22101";
const PASSAGE = "22102";
const SUPPLIES = "22103";
const REEK = "22104";
const SHADOWS = "22105";
const table = (layout: Layout = {}, effects = EFFECTS) => tableFromLayout(ID, { seats: 1, stage: S1, phase: "Quest", ...layout }, { effects });
type Made = ReturnType<typeof table>;
const settled = (made: Made, state: ScenarioState): ScenarioState => settle({ ...syncConstants(state, made.ctx), window: null, mode: "stopped" }, made.ctx, []);
// A deck of events of the printed costs given (top first).
const deckOfCosts = (...costs: readonly number[]): Layout["deckOf"] => costs.map((cost) => ({ code: `c${cost}`, seat: 0 }));
const codesOf = (state: ScenarioState, ids: readonly string[]): string[] => ids.map((id) => state.cards[id]?.code ?? "");
const deckCodes = (state: ScenarioState, seat = 0): string[] => codesOf(state, state.seats[seat]?.deck ?? []);
const discardCodes = (state: ScenarioState, seat = 0): string[] => codesOf(state, state.seats[seat]?.discard ?? []);
// The cards of a pile that came from the deck (the events of the layout); a destroyed character in the discard pile is not one.
const fromDeck = (codes: readonly string[]): string[] => codes.filter((code) => /^c\d$/.test(code));
const damageOf = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]?.damage ?? 0;
// The first player's quest progress card of the table, the side quest that is the current quest, as the record leaves it.
const current = (state: ScenarioState, code: string): ScenarioState => {
  const id = idOf(state, code);
  return { ...state, modifiers: [...state.modifiers, { instanceId: id, sourceId: id, stat: "currentQuest" as const, amount: 1, until: "endOfGame" as const }] };
};

describe("The Tunnels of Torech Gorgor (22092:A:1, 22092:A:2, 22092:A:3)", () => {
  lineSpec("22092:A:1", "the players must travel while the side quest is in the staging area, before it is the current quest", (effects) => {
    const made = table({ staging: [TUNNELS], phase: "Travel", active: "place" }, effects);
    expect(flagged(settled(made, made.state), "table", "mustTravel")).toBe(true);
    const bare = table({ phase: "Travel" }, effects);
    expect(flagged(settled(bare, bare.state), "table", "mustTravel")).toBe(false);
  });
  lineSpec("22092:A:2", "Forced: when the active location is explored, 1 resource is placed here, one each time", (effects) => {
    const made = table({ staging: [TUNNELS], active: "place" }, effects);
    const once = resolveRecords(made.state, made.ctx, TUNNELS, "forced", idOf(made.state, TUNNELS)).state;
    expect(once.cards[idOf(once, TUNNELS)]?.resources).toBe(1);
  });
  lineSpec("22092:A:3", "no progress is placed here with fewer than 3 resources: 2 resources take none, 3 take it", (effects) => {
    const two = table({ staging: [{ code: TUNNELS, resources: 2 }] }, effects);
    const three = table({ staging: [{ code: TUNNELS, resources: 3 }] }, effects);
    expect(flagged(settled(two, two.state), idOf(two.state, TUNNELS), "noProgressPlaced")).toBe(true);
    expect(flagged(settled(three, three.state), idOf(three.state, TUNNELS), "noProgressPlaced")).toBe(false);
  });
});

describe("A Haunt for Beasts (22093:A:1, 22093:A:2)", () => {
  const hit = (made: Made, state: ScenarioState, code: string, amount: number): ScenarioState => settle(placeDamage(state, idOf(state, code), amount, made.ctx.cards, [], "framework", UNATTRIBUTED), made.ctx, []);
  lineSpec("22093:A:1", "an enemy takes no more than 4 damage in a round: 6 damage leaves 4, and a second hit none", (effects) => {
    const made = table({ staging: [HAUNT], engaged: [{ code: PATROL, seat: 0 }] }, effects);
    const state = settled(made, made.state);
    const once = hit(made, state, PATROL, 6);
    expect(damageOf(once, PATROL)).toBe(4);
    expect(damageOf(hit(made, once, PATROL, 3), PATROL)).toBe(4);
  });
  lineSpec("22093:A:1", "an enemy that comes into play later takes the same cap", (effects) => {
    const made = table({ staging: [HAUNT] }, effects);
    const later = settled(made, resolveRecords(made.state, made.ctx, WEREWOLF, "forced").state);
    expect(damageOf(hit(made, later, WEREWOLF, 5), WEREWOLF)).toBe(4);
  });
  lineSpec("22093:A:2", "this stage cannot be the current quest while an enemy is in the staging area, and can with none", (effects) => {
    const barred = table({ staging: [HAUNT, "f3"] }, effects);
    expect(flagged(settled(barred, barred.state), idOf(barred.state, HAUNT), "cannotBeCurrentQuest")).toBe(true);
    const free = table({ staging: [HAUNT], engaged: [{ code: "f3", seat: 0 }] }, effects);
    expect(flagged(settled(free, free.state), idOf(free.state, HAUNT), "cannotBeCurrentQuest")).toBe(false);
  });
});

describe("Overwhelming Darkness (22094:A:1, 22094:A:2)", () => {
  const play = (made: Made, state: ScenarioState, code: string, seat = 0): ScenarioState => {
    const cardId = state.seats[seat]?.hand.find((id) => state.cards[id]?.code === code) ?? "";
    const run = send({ state: { ...state, activeSeat: seat }, steps: [] }, { type: "PlayCard", cardId, payments: [{ heroId: made.hero, amount: made.cards.get(code)?.cost ?? 0 }] }, made.ctx);
    return settle({ ...run.state, window: null, mode: "stopped" }, made.ctx, []);
  };
  lineSpec("22094:A:1", "Forced: after a player plays a card from his hand he discards the top card of his deck", (effects) => {
    const made = table({ staging: [DARKNESS], phase: "Planning", heroResources: 4, hand: ["ally"], deckOf: deckOfCosts(3, 2) }, effects);
    const done = play(made, made.state, "ally");
    expect(discardCodes(done)).toContain("c3");
    expect(deckCodes(done)).toEqual(["c2"]);
  });
  lineSpec("22094:A:1", "the player who played the card discards, not the other player", (effects) => {
    const made = table({ seats: 2, staging: [DARKNESS], phase: "Planning", heroResources: 4, hand: ["ally"], deckOf: [{ code: "c3", seat: 0 }, { code: "c2", seat: 1 }] }, effects);
    const done = play(made, made.state, "ally");
    expect([deckCodes(done, 0), deckCodes(done, 1)]).toEqual([[], ["c2"]]);
  });
  // Each player's discard pile, the first card named the oldest (the bottom) and the last the top.
  const withDiscards = (made: Made, piles: readonly (readonly string[])[]): ScenarioState =>
    piles.reduce((state, pile, seat) => pile.reduce((next, code) => moveCard(next, next.seats[seat]?.deck.find((id) => next.cards[id]?.code === code) ?? "", { zone: "discard", seat }), state), made.state);
  const defeated = (made: Made, state: ScenarioState): ScenarioState => {
    const quest = idOf(state, DARKNESS);
    return settle({ ...defeatSideQuest(updateCard(state, quest, { progress: 8 }), quest, made.ctx, []), window: null, mode: "stopped" }, made.ctx, []);
  };
  const trigger = (made: Made, state: ScenarioState): ScenarioState => settle(send({ state, steps: [] }, { type: "Trigger", cardId: idOf(state, DARKNESS), effectId: "22094:response:1" }, made.ctx).state, made.ctx, []);
  const decks = [[{ code: "c0", seat: 0 }, { code: "c1", seat: 0 }, { code: "c2", seat: 0 }, { code: "c3", seat: 0 }, { code: "event", seat: 0 }], [{ code: "c1", seat: 1 }, { code: "c2", seat: 1 }]].flat();
  lineSpec("22094:A:2", "Response: when it is defeated each player shuffles the top 3 cards of his discard pile into his deck", (effects) => {
    const made = table({ seats: 2, staging: [DARKNESS], deckOf: decks }, effects);
    const state = defeated(made, withDiscards(made, [["c0", "c1", "c2", "c3"], ["c1", "c2"]]));
    const done = trigger(made, state);
    // Seat 0: the top 3 (c3, c2, c1) go into the deck, the bottom card stays; seat 1 has only 2 cards and both go.
    expect(discardCodes(done, 0)).toEqual(["c0"]);
    expect([...deckCodes(done, 0)].sort()).toEqual(["c1", "c2", "c3", "event"]);
    expect(discardCodes(done, 1)).toEqual([]);

    expect(deckCodes(done, 1).length).toBe(2);
  });
  lineSpec("22094:A:2", "the Response is offered only when some player's discard pile holds a card", (effects) => {
    const made = table({ seats: 2, staging: [DARKNESS], deckOf: decks }, effects);
    const offered = (state: ScenarioState): boolean => legalIntents(state, made.ctx).some((intent) => intent.type === "Trigger");
    expect(offered(defeated(made, made.state))).toBe(false);
    expect(offered(defeated(made, withDiscards(made, [[], ["c1"]])))).toBe(true);
  });
});

// An enemy engaged with the first seat attacks with `shadow` dealt to it (a plain treachery for none); the hero defends, or no one with `undefended`.
const fight = (effects: typeof EFFECTS, enemy: string, layout: Layout = {}, shadow = "treachery", options: Parameters<typeof fightEnemy<Made, Layout>>[4] = {}) =>
  fightEnemy((l: Layout) => table(l, effects), shadow, enemy, layout, { undefended: true, ...options });
const toDiscard = (...codes: readonly string[]) => (state: ScenarioState): ScenarioState =>
  codes.reduce((next, code) => moveCard(next, next.seats[0]?.deck.find((id) => next.cards[id]?.code === code) ?? "", { zone: "discard", seat: 0 }), state);

describe("Nameless Beast (22095:A:1, 22095:A:2)", () => {
  lineSpec("22095:A:1", "Forced: when it attacks you the top card of your deck is discarded and it gets +X Attack, X that card's cost", (effects) => {
    const done = fight(effects, NAMELESS, { deckOf: deckOfCosts(2, 1, 1) });
    expect(discardCodes(done.run.state)).toEqual(["c2"]);
    // 3 Attack and the cost 2 of the card: 5 damage on the hero, not 3.
    expect(damageOf(done.run.state, "dh1")).toBe(5);
  });
  lineSpec("22095:A:1", "a card of cost 0 gives no extra Attack", (effects) => {
    const done = fight(effects, NAMELESS, { deckOf: deckOfCosts(0, 1) });
    expect(discardCodes(done.run.state)).toEqual(["c0"]);
    expect(damageOf(done.run.state, "dh1")).toBe(3);
  });
  lineSpec("22095:A:2", "Shadow: the attacking enemy gets +X Attack, X the cost of the top card of your discard pile", (effects) => {
    const done = fight(effects, "f0", { deckOf: deckOfCosts(1, 3, 2) }, NAMELESS, { tweak: (state) => toDiscard("c3", "c2")(state) });
    // The last card discarded (c2) is the top: 1 Attack and 2 more.
    expect(damageOf(done.run.state, "dh1")).toBe(3);
  });
  it("22095:A:2 with no card in the discard pile the enemy gets no Attack", () => {
    const done = fight(EFFECTS, "f0", { deckOf: deckOfCosts(1) }, NAMELESS);
    expect(damageOf(done.run.state, "dh1")).toBe(1);
  });
});

describe("Mordor Cave Troll (22096:A:2), the Werewolf (22097:A:1, 22097:A:2) and Spawn of Shelob (22098:A:2, 22098:A:3)", () => {
  const ten = deckOfCosts(...Array.from({ length: 10 }, () => 1));
  const ally = (made: Made): string => idOf(made.state, "ally");
  lineSpec("22096:A:2", "Forced: after it attacks and destroys a character, a card is discarded for each point of excess damage", (effects) => {
    // The ally (2 hit points, 1 Defense) takes 5 damage: 3 are excess, 3 cards go.
    const done = fight(effects, TROLL, { deckOf: ten, play: ["ally"] }, "treachery", { undefended: false, defender: ally });
    expect(where(done.run.state, "ally")).not.toBe("play");
    expect(fromDeck(discardCodes(done.run.state)).length).toBe(3);
  });
  it("22096:A:2 an attack that destroys a hero with exactly his hit points deals no excess and discards nothing", () => {
    const exact = fight(EFFECTS, TROLL, { deckOf: ten });
    expect(damageOf(exact.run.state, "dh1")).toBe(6);
    expect(fromDeck(discardCodes(exact.run.state)).length).toBe(0);
  });
  lineSpec("22097:A:1", "Forced: after it attacks you the top card of your deck is discarded", (effects) => {
    const done = fight(effects, WEREWOLF, { deckOf: ten });
    expect(damageOf(done.run.state, "dh1")).toBe(4);
    expect(fromDeck(discardCodes(done.run.state)).length).toBe(1);
  });
  lineSpec("22097:A:1", "the top 2 cards instead if the attack destroyed a character", (effects) => {
    const done = fight(effects, WEREWOLF, { deckOf: ten, play: ["ally"] }, "treachery", { undefended: false, defender: ally });
    expect(where(done.run.state, "ally")).not.toBe("play");
    expect(fromDeck(discardCodes(done.run.state)).length).toBe(2);
  });
  lineSpec("22097:A:1", "only the defending player discards, not the first player", (effects) => {
    const done = fight(effects, WEREWOLF, { seats: 2, firstPlayer: 1, deckOf: [...ten, ...ten.map((card) => ({ ...(card as { code: string }), seat: 1 }))] });
    expect([fromDeck(discardCodes(done.run.state, 0)).length, fromDeck(discardCodes(done.run.state, 1)).length]).toEqual([1, 0]);
  });
  lineSpec("22097:A:2", "Shadow: if the attack destroys a character the top 2 cards are discarded", (effects) => {
    const done = fight(effects, "22095", { deckOf: ten, play: ["ally"] }, WEREWOLF, { undefended: false, defender: ally });
    expect(where(done.run.state, "ally")).not.toBe("play");
    // The Nameless Beast takes the top card (1) and the shadow 2 more.
    expect(fromDeck(discardCodes(done.run.state)).length).toBe(3);
  });
  it("22097:A:2 Shadow: no card is discarded when the attack destroys none", () => {
    const done = fight(EFFECTS, "f0", { deckOf: ten }, WEREWOLF);
    expect(fromDeck(discardCodes(done.run.state)).length).toBe(0);
  });
});

describe("Spawn of Shelob (22098:A:2, 22098:A:3)", () => {
  const engage = (made: Made, state: ScenarioState) => send({ state: syncConstants(state, made.ctx), steps: [] }, { type: "Engage", enemyId: idOf(state, SPAWN) }, made.ctx);
  const pick = (made: Made, state: ScenarioState, optionId: string): ScenarioState => {
    const engaged = engage(made, state);
    expect(engaged.state.window?.kind).toBe("choose");
    return settle(send(engaged, { type: "Choose", optionId }, made.ctx).state, made.ctx, []);
  };
  const layout: Layout = { phase: "Encounter", staging: [SPAWN], threat: [45, 45], deckOf: deckOfCosts(1, 2) };
  lineSpec("22098:A:2", "Forced: after it engages you, either the top card of your deck is discarded", (effects) => {
    const made = table(layout, effects);
    const done = pick(made, made.state, "discard");
    expect(fromDeck(discardCodes(done))).toEqual(["c1"]);
    expect(statOf(done, made.ctx.cards, SPAWN, "attack")).toBe(2);
  });
  lineSpec("22098:A:2", "or it gets +2 Attack until the end of the round", (effects) => {
    const made = table(layout, effects);
    const done = pick(made, made.state, "attack");
    expect(statOf(done, made.ctx.cards, SPAWN, "attack")).toBe(4);
    expect(discardCodes(done)).toEqual([]);
  });
  lineSpec("22098:A:2", "with no card in the deck the discard is not offered: it gets the Attack with no choice", (effects) => {
    const made = table({ ...layout, deckOf: [] }, effects);
    const done = settle(engage(made, made.state).state, made.ctx, []);
    expect(done.window?.kind).not.toBe("choose");
    expect(statOf(done, made.ctx.cards, SPAWN, "attack")).toBe(4);
  });
  lineSpec("22098:A:2", "the player it engages chooses, not the first player", (effects) => {
    const made = table({ ...layout, seats: 2, firstPlayer: 1, deckOf: [{ code: "c1", seat: 0 }, { code: "c2", seat: 1 }] }, effects);
    const done = pick(made, made.state, "discard");
    expect([fromDeck(discardCodes(done, 0)), fromDeck(discardCodes(done, 1))]).toEqual([["c1"], []]);
  });
  lineSpec("22098:A:3", "Shadow: a character you control is exhausted", (effects) => {
    const done = fight(effects, "f0", {}, SPAWN);
    expect(Object.values(done.run.state.cards).some((card) => card.zone === "heroes" && card.exhausted)).toBe(true);
  });
});

describe("Torech Gorgor Patrol (22099:A:1, 22099:A:2, 22099:A:3) and Fiery Chasm (22100:A:1, 22100:A:2)", () => {
  const room = (made: Made, state: ScenarioState, amount: number, side = false): ScenarioState => (side ? placeQuestProgress : placeOnMainQuest)(state, amount, made.ctx.cards, [], () => false);
  const progressOf = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]?.progress ?? 0;
  lineSpec("22099:A:1", "its Threat is X, 1 more than the quest cards in play: 2 with the main quest, 3 with a side quest too", (effects) => {
    const alone = table({ staging: [PATROL] }, effects);
    expect(statOf(settled(alone, alone.state), alone.ctx.cards, PATROL, "threat")).toBe(2);
    const two = table({ staging: [PATROL, TUNNELS] }, effects);
    expect(statOf(settled(two, two.state), two.ctx.cards, PATROL, "threat")).toBe(3);
    expect(stagingThreat(settled(two, two.state), two.ctx.cards)).toBe(3);
  });
  lineSpec("22099:A:3", "Forced: after it engages a player it makes an attack", (effects) => {
    const made = table({ phase: "Encounter", staging: [PATROL], threat: [45, 45] }, effects);
    const engaged = send({ state: syncConstants(made.state, made.ctx), steps: [] }, { type: "Engage", enemyId: idOf(made.state, PATROL) }, made.ctx);
    expect(engaged.state.cards[idOf(engaged.state, PATROL)]?.zone).toBe("engaged");
    // The attack the Forced effect makes, outside the combat phase, is immediate.
    expect(engaged.state.pendingAttack).toMatchObject({ enemyId: idOf(engaged.state, PATROL), immediate: true });
  });
  lineSpec("22099:A:2", "while it is in the staging area no more than 5 progress is placed on the main quest each round, in two steps too", (effects) => {
    const made = table({ staging: [PATROL] }, effects);
    const state = settled(made, made.state);
    expect(progressOf(room(made, state, 8, true), S1)).toBe(5);
    expect(progressOf(room(made, room(made, state, 3, true), 3, true), S1)).toBe(5);
  });
  it("22099:A:2 it holds no cap once it is engaged: 8 progress go on the main quest", () => {
    const made = table({ engaged: [{ code: PATROL, seat: 0 }] });
    expect(progressOf(room(made, settled(made, made.state), 8, true), S1)).toBe(8);
  });
  lineSpec("22099:A:2", "a current side quest takes progress with no cap, and its progress is not counted toward the 5", (effects) => {
    const made = table({ staging: [PATROL, DARKNESS] }, effects);
    const state = current(settled(made, made.state), DARKNESS);
    const defeatedSide = settled(made, room(made, state, 6, true));
    expect(defeatedSide.cards[idOf(defeatedSide, DARKNESS)]?.zone).not.toBe("staging");
    expect(progressOf(defeatedSide, S1)).toBe(0);
    const half = room(made, state, 3, true);
    expect(progressOf(half, DARKNESS)).toBe(3);
    // The side quest's 3 did not count: the main quest still takes 5 by an effect that places it there.
    expect(progressOf(room(made, half, 8), S1)).toBe(5);
  });
  lineSpec("22099:A:2", "progress an effect places on the main quest while a side quest is current is capped and counted", (effects) => {
    const made = table({ staging: [PATROL, DARKNESS] }, effects);
    const state = current(settled(made, made.state), DARKNESS);
    expect(progressOf(room(made, state, 8), S1)).toBe(5);
    expect(progressOf(room(made, room(made, state, 4), 4), S1)).toBe(5);
  });
  it("22099:A:2 with no Patrol in the staging area the main quest takes all of it, side quest current or not", () => {
    const made = table({ staging: [DARKNESS] });
    const state = current(settled(made, made.state), DARKNESS);
    expect(progressOf(room(made, state, 8), S1)).toBe(8);
    expect(progressOf(room(made, settled(made, made.state), 8, true), S1)).toBe(8);
  });
  lineSpec("22100:A:1", "its Threat is X, 1 more than the quest cards in play", (effects) => {
    const made = table({ staging: [CHASM, DARKNESS] }, effects);
    expect(statOf(settled(made, made.state), made.ctx.cards, CHASM, "threat")).toBe(3);
  });
  lineSpec("22100:A:2", "Forced: when it is explored the first player discards the top X cards of his deck, whoever the event names", (effects) => {
    const deckOf = [...deckOfCosts(1, 1, 1, 1), ...deckOfCosts(2, 2, 2, 2).map((card) => ({ ...(card as { code: string }), seat: 1 }))];
    const made = table({ seats: 2, firstPlayer: 1, staging: [CHASM], deckOf }, effects);
    const done = resolveRecords(made.state, made.ctx, CHASM, "forced", idOf(made.state, CHASM), undefined, true, 0).state;
    // X is 2 with the main quest alone; only the first player (seat 1) discards.
    expect([fromDeck(discardCodes(done, 0)).length, fromDeck(discardCodes(done, 1)).length]).toEqual([0, 2]);
  });
  lineSpec("22100:A:2", "X counts a side quest in play: 3 cards", (effects) => {
    const made = table({ staging: [CHASM, TUNNELS], deckOf: deckOfCosts(1, 1, 1, 1, 1) }, effects);
    const done = resolveRecords(made.state, made.ctx, CHASM, "forced", idOf(made.state, CHASM)).state;
    expect(fromDeck(discardCodes(done)).length).toBe(3);
  });
  lineSpec("22100:A:2", "the location explored in the staging area is heard", (effects) => {
    const made = table({ staging: [CHASM], deckOf: deckOfCosts(1, 1, 1) }, effects);
    const explored = settle({ ...destroyCard(made.state, idOf(made.state, CHASM), made.ctx.cards, [], true), window: null, mode: "stopped" }, made.ctx, []);
    expect(fromDeck(discardCodes(explored)).length).toBe(2);
  });
});

describe("Hideous Deeps (22101:A:1, 22101:A:2)", () => {
  const six = (seat: number) => Array.from({ length: 6 }, () => ({ code: "ally", seat }));
  const underOf = (state: ScenarioState, seat: number): number => Object.values(state.cards).filter((card) => card.zone === "under" && card.owner === seat).length;
  const revealed = (made: Made) => resolveRecords(made.state, made.ctx, DEEPS, "whenRevealed", idOf(made.state, DEEPS)).state;
  const explore = (made: Made, state: ScenarioState): ScenarioState => settle({ ...destroyCard(state, idOf(state, DEEPS), made.ctx.cards, [], true), window: null, mode: "stopped" }, made.ctx, []);
  lineSpec("22101:A:1", "When Revealed: each player places the top 3 cards of his deck facedown under it", (effects) => {
    const made = table({ seats: 2, staging: [DEEPS], deckOf: [...six(0), ...six(1)] }, effects);
    const done = revealed(made);
    expect([underOf(done, 0), underOf(done, 1)]).toEqual([3, 3]);
    expect([done.seats[0]?.deck.length, done.seats[1]?.deck.length]).toEqual([3, 3]);
    expect(Object.values(done.cards).filter((card) => card.zone === "under").every((card) => card.face === "down" || card.faceUp === false || card.face !== "A")).toBe(true);
  });
  lineSpec("22101:A:2", "Forced: when it is explored as the active location each card under it is shuffled into its owner's deck", (effects) => {
    const made = table({ seats: 2, active: DEEPS, deckOf: [...six(0), ...six(1)] }, effects);
    const done = explore(made, revealed(made));
    expect([underOf(done, 0), underOf(done, 1)]).toEqual([0, 0]);
    expect([done.seats[0]?.deck.length, done.seats[1]?.deck.length, done.seats[0]?.discard.length]).toEqual([6, 6, 0]);
  });
  // The settle sweep of the family, not a record: the Forced effect hears only the active location.
  it("22101:A:2 explored in the staging area it does not shuffle them: they go to their owners' discard piles", () => {
    const made = table({ seats: 2, staging: [DEEPS], deckOf: [...six(0), ...six(1)] });
    const done = explore(made, revealed(made));
    expect([underOf(done, 0), underOf(done, 1)]).toEqual([0, 0]);
    expect([done.seats[0]?.deck.length, done.seats[1]?.deck.length, done.seats[0]?.discard.length, done.seats[1]?.discard.length]).toEqual([3, 3, 3, 3]);
  });
});

describe("Orc Passage (22102:A:1, 22102:A:2)", () => {
  lineSpec("22102:A:1", "while it is in the staging area encounter card effects cannot be canceled, and not while it is the active location", (effects) => {
    const staged = table({ staging: [PASSAGE] }, effects);
    expect(flagged(settled(staged, staged.state), "table", "encounterUncancelable")).toBe(true);
    const active = table({ active: PASSAGE }, effects);
    expect(flagged(settled(active, active.state), "table", "encounterUncancelable")).toBe(false);
  });
  const explored = (made: Made): ScenarioState => resolveRecords(made.state, made.ctx, PASSAGE, "forced", idOf(made.state, PASSAGE)).state;
  lineSpec("22102:A:2", "Forced: when it is explored a Patrol in the encounter deck is added to the staging area", (effects) => {
    const made = table({ staging: [PASSAGE], deck: ["f0", PATROL, "f3"] }, effects);
    const done = explored(made);
    expect(where(done, PATROL)).toBe("staging");
    expect(done.encounterDeck.length).toBe(2);
  });
  lineSpec("22102:A:2", "a Patrol in the encounter discard pile is found too", (effects) => {
    const made = table({ staging: [PASSAGE], discard: [PATROL] }, effects);
    expect(where(explored(made), PATROL)).toBe("staging");
  });
  it("22102:A:2 a Patrol in the victory display is not searched", () => {
    const made = table({ staging: [PASSAGE], victory: [PATROL] });
    expect(where(explored(made), PATROL)).toBe("victory");
  });
});

describe("Ransacked Supplies (22103:A:1, 22103:A:2)", () => {
  const supplies = (made: Made) => resolveRecords(made.state, made.ctx, SUPPLIES, "whenRevealed", idOf(made.state, SUPPLIES)).state;

  lineSpec("22103:A:1", "When Revealed: each player discards the top card of his deck and the Threat in the staging area rises by their total cost", (effects) => {
    const made = table({ seats: 2, staging: [SUPPLIES, "f3"], deckOf: [{ code: "c2", seat: 0 }, { code: "c3", seat: 1 }, { code: "c0", seat: 0 }] }, effects);
    const before = stagingThreat(settled(made, made.state), made.ctx.cards);
    const done = settled(made, supplies(made));
    expect([fromDeck(discardCodes(done, 0)), fromDeck(discardCodes(done, 1))]).toEqual([["c2"], ["c3"]]);
    expect(stagingThreat(done, made.ctx.cards)).toBe(before + 5);
  });
  lineSpec("22103:A:1", "the rise lasts until the end of the phase: it is gone when the phase ends", (effects) => {
    const made = table({ staging: [SUPPLIES, "f3"], deckOf: deckOfCosts(3, 1) }, effects);
    const before = stagingThreat(settled(made, made.state), made.ctx.cards);
    const done = settled(made, supplies(made));
    expect(stagingThreat(done, made.ctx.cards)).toBe(before + 3);
    expect(stagingThreat(settled(made, expireModifiers(done, ["endOfPhase"])), made.ctx.cards)).toBe(before);
  });
  const held = (...codes: readonly string[]): Layout => ({ deckOf: deckOfCosts(1, 1), attached: codes.map((to) => ({ code: "attachment", to })) });
  const attachmentsLeft = (state: ScenarioState): number => Object.values(state.cards).filter((card) => card.code === "attachment" && card.zone !== "discard").length;
  lineSpec("22103:A:2", "Shadow: an attachment you control is discarded", (effects) => {
    const done = fight(effects, "f0", held("dh1", "dh1"), SUPPLIES);
    expect(attachmentsLeft(done.run.state)).toBe(1);
  });
  lineSpec("22103:A:2", "if the attack destroys a character, another attachment is discarded too", (effects) => {
    const done = fight(effects, TROLL, { ...held("dh1", "dh1", "dh1"), play: ["ally"] }, SUPPLIES, { undefended: false, defender: (made) => idOf(made.state, "ally") });
    expect(where(done.run.state, "ally")).not.toBe("play");
    expect(attachmentsLeft(done.run.state)).toBe(1);
  });
});

describe("Burning Reek (22104:A:2, 22104:A:3) and Writhing Shadows (22105:A:1, 22105:A:2)", () => {
  const charactersOf = (state: ScenarioState, seat: number): number => Object.values(state.cards).filter((card) => (card.zone === "heroes" || card.zone === "play") && card.controller === seat && (card.code.startsWith("dh") || card.code === "ally")).length;
  lineSpec("22104:A:2", "When Revealed: each player discards 1 card from the top of his deck for each character he controls", (effects) => {
    const deckOf = [...Array.from({ length: 8 }, () => ({ code: "c1", seat: 0 })), ...Array.from({ length: 8 }, () => ({ code: "c1", seat: 1 }))];
    const made = table({ seats: 2, staging: [REEK], play: ["ally"], deckOf }, effects);
    const done = resolveRecords(made.state, made.ctx, REEK, "whenRevealed", idOf(made.state, REEK)).state;
    const counts = [charactersOf(made.state, 0), charactersOf(made.state, 1)];
    expect(counts[0]).toBeGreaterThan(counts[1] ?? 0);
    expect([fromDeck(discardCodes(done, 0)).length, fromDeck(discardCodes(done, 1)).length]).toEqual(counts);
  });
  lineSpec("22104:A:3", "Shadow: either the top 2 cards of your deck are discarded", (effects) => {
    const done = fight(effects, "f3", { deckOf: deckOfCosts(1, 1, 1) }, REEK, { pick: () => "discard" });
    expect(fromDeck(discardCodes(done.run.state)).length).toBe(2);
    expect(where(done.run.state, "f3")).toBe("engaged");
  });
  lineSpec("22104:A:3", "or the attacking enemy returns to the staging area after the attack", (effects) => {
    const done = fight(effects, "f3", { deckOf: deckOfCosts(1, 1, 1) }, REEK, { pick: () => "staging" });
    expect(fromDeck(discardCodes(done.run.state)).length).toBe(0);
    expect(where(done.run.state, "f3")).toBe("staging");
  });
  lineSpec("22105:A:1", "When Revealed: each player assigns X damage among his characters and each damaged character is exhausted", (effects) => {
    const made = table({ seats: 2, staging: [SHADOWS] }, effects);
    const done = resolveRecords(made.state, made.ctx, SHADOWS, "whenRevealed", idOf(made.state, SHADOWS)).state;
    // X is 2 with the main quest alone: 2 damage for each seat, on characters that end exhausted.
    const damaged = Object.values(done.cards).filter((card) => card.zone === "heroes" && card.damage > 0);
    expect(damaged.reduce((sum, card) => sum + card.damage, 0)).toBe(4);
    expect(damaged.every((card) => card.exhausted)).toBe(true);
    expect(new Set(damaged.map((card) => card.controller))).toEqual(new Set([0, 1]));
  });
  lineSpec("22105:A:2", "Shadow: the attacking enemy makes an additional attack against you after this one", (effects) => {
    const done = fight(effects, "f0", {}, SHADOWS);
    expect(done.run.steps.filter((step) => step.kind === "attack").length).toBe(2);
  });
});

describe("Passage into Mordor (22106:A:1): the Setup", () => {
  const setup = (effects: typeof EFFECTS, layout: Layout) => {
    const made = table({ phase: "Planning", ...layout }, effects);
    return { made, state: resolveRecords(made.state, made.ctx, S1, "setup", idOf(made.state, S1)).state };
  };
  const cardsOf = (count: number, seat: number) => Array.from({ length: count }, () => ({ code: "c1", seat }));
  lineSpec("22106:A:1", "Setup: a deck of more than 40 cards is discarded from the top down to 40, a smaller deck is left", (effects) => {
    const { state } = setup(effects, { seats: 2, deckOf: [...cardsOf(45, 0), ...cardsOf(30, 1)], deck: ["f0", TUNNELS] });
    expect([state.seats[0]?.deck.length, state.seats[0]?.discard.length]).toEqual([40, 5]);
    expect([state.seats[1]?.deck.length, state.seats[1]?.discard.length]).toEqual([30, 0]);
  });
  lineSpec("22106:A:1", "each player but the first adds 1 location to the staging area, the first player none", (effects) => {
    const { state } = setup(effects, { seats: 2, deckOf: cardsOf(5, 0), deck: ["place", "place", TUNNELS] });
    expect(state.staging.filter((id) => state.cards[id]?.code === "place").length).toBe(1);
    const alone = setup(effects, { seats: 1, deckOf: cardsOf(5, 0), deck: ["place", "place", TUNNELS] });
    expect(alone.state.staging.filter((id) => alone.state.cards[id]?.code === "place").length).toBe(0);
    const second = setup(effects, { seats: 2, firstPlayer: 1, deckOf: cardsOf(5, 0), deck: ["place", TUNNELS] });
    expect(second.state.staging.filter((id) => second.state.cards[id]?.code === "place").length).toBe(1);
  });
  lineSpec("22106:A:1", "cards are discarded from the encounter deck until a side quest is, that side quest is revealed to the staging area and the discard pile is shuffled back", (effects) => {
    const { state } = setup(effects, { deckOf: cardsOf(5, 0), deck: ["f3", "treachery", "f0", TUNNELS, "f3"] });
    expect(where(state, TUNNELS)).toBe("staging");
    expect(state.encounterDiscard).toEqual([]);
    expect(state.encounterDeck.map((id) => state.cards[id]?.code).sort()).toEqual(["f0", "f3", "f3", "treachery"]);
  });
  it("22106:A:1 the Patrol is placed by the scenario's staging pile, once, and the Setup adds none", () => {
    const { state } = setup(EFFECTS, { deckOf: cardsOf(5, 0), deck: ["f3", PATROL, TUNNELS] });
    // The Patrol in the encounter deck stays in the deck (or its discard pile): the Setup never searches for one.
    expect(state.staging.some((id) => state.cards[id]?.code === PATROL)).toBe(false);
    const record = EFFECTS.find((effect) => effect.id === "22106:setup:1");
    expect(JSON.stringify(record?.instructions)).not.toContain(PATROL);
    // The data places one Patrol in the staging pile; the second lies in the encounter deck.
    const placed = JSON.stringify(tableFromLayout(ID, { seats: 1, stage: S1 }).definition.setup);
    expect(placed.split(`"${PATROL}"`).length - 1).toBeGreaterThanOrEqual(1);
  });
});

describe("The stages (22106:B:1, 22106:B:2, 22107:A:1, 22107:B:1, 22107:B:2, 22107:B:3)", () => {
  const stages: readonly (readonly [string, string])[] = [["22106:B", S1], ["22107:B", S2]];
  for (const [id, stage] of stages) {
    lineSpec(`${id}:1`, `events cannot shuffle a discard pile into a deck while stage ${stage === S1 ? 1 : 2} is in play`, (effects) => {
      const made = table({ stage }, effects);
      expect(flagged(settled(made, made.state), "table", "noEventShuffle")).toBe(true);
    });
    lineSpec(`${id}:2`, "at the end of the round each player discards X cards from the top of his deck: X is 1 more than the quest cards", (effects) => {
      const made = table({ stage, seats: 2, staging: [TUNNELS], deckOf: [...deckOfCosts(1, 1, 1, 1, 1, 1), ...deckOfCosts(1, 1, 1, 1, 1, 1).map((card) => ({ ...(card as { code: string }), seat: 1 }))] }, effects);
      const done = resolveRecords(made.state, made.ctx, stage, "forced", idOf(made.state, stage)).state;
      // The main quest and a side quest: X is 3 for both players; nobody is eliminated with cards left.
      expect([fromDeck(discardCodes(done, 0)).length, fromDeck(discardCodes(done, 1)).length]).toEqual([3, 3]);
      expect([done.seats[0]?.eliminated, done.seats[1]?.eliminated].map(Boolean)).toEqual([false, false]);
    });
    lineSpec(`${id}:2`, "a player with no card left in his deck after the discard is eliminated, the other player is not", (effects) => {
      const made = table({ stage, seats: 2, deckOf: [...deckOfCosts(1, 1), ...deckOfCosts(1, 1, 1, 1, 1).map((card) => ({ ...(card as { code: string }), seat: 1 }))] }, effects);
      const done = resolveRecords(made.state, made.ctx, stage, "forced", idOf(made.state, stage)).state;
      expect([Boolean(done.seats[0]?.eliminated), Boolean(done.seats[1]?.eliminated)]).toEqual([true, false]);
      expect(done.lost).toBeFalsy();
      expect(fromDeck(discardCodes(done, 1)).length).toBe(2);
    });
    lineSpec(`${id}:2`, "the last player to run out of cards loses the game", (effects) => {
      const made = table({ stage, deckOf: deckOfCosts(1, 1) }, effects);
      const done = resolveRecords(made.state, made.ctx, stage, "forced", idOf(made.state, stage)).state;
      expect(done.lost).toBe(true);
    });
  }
  lineSpec("22107:A:1", "When Revealed: an encounter side quest from the deck is revealed, the discard pile is shuffled back and as many enemies as players are added to the staging area", (effects) => {
    const made = table({ stage: S2, side: "A", seats: 2, deck: [HAUNT], discard: ["f3", "f3"] }, effects);
    const done = resolveRecords(made.state, made.ctx, S2, "whenRevealed", idOf(made.state, S2)).state;
    expect(where(done, HAUNT)).toBe("staging");
    // Both enemies lay in the discard pile: they were shuffled into the deck, and the deck was discarded until 2 enemies (one for each player) came.
    expect(done.staging.filter((id) => done.cards[id]?.code === "f3").length).toBe(2);
  });
  lineSpec("22107:A:1", "with side quests in the deck and the discard pile the first player picks one of them", (effects) => {
    const made = table({ stage: S2, side: "A", deck: ["f3", HAUNT, "f0"], discard: [DARKNESS] }, effects);
    const run = resolveRecords(made.state, made.ctx, S2, "whenRevealed", idOf(made.state, S2), (state) => (state.window?.kind === "choose" || state.window?.kind === "target" ? ((state.window as { options: string[] }).options.find((option) => state.cards[option]?.code === DARKNESS) ?? "") : ""));
    expect(where(run.state, DARKNESS)).toBe("staging");
    expect(where(run.state, HAUNT)).not.toBe("staging");
  });
  // The engine wins the game on the last stage whatever its record says: a plain test beside the record.
  it("22107:B:3 defeating the stage wins the game: 25 progress on it", () => {
    const made = table({ stage: S2 });
    const state = settled(made, made.state);
    const short = settle({ ...placeQuestProgress(state, 24, made.ctx.cards, [], () => true), window: null, mode: "stopped" }, made.ctx, []);
    expect(short.stageCleared).toBeFalsy();
    const won = settle({ ...placeQuestProgress(state, 25, made.ctx.cards, [], () => true), window: null, mode: "stopped" }, made.ctx, []);
    expect(won.stageCleared).toBe(true);
    expect(won.lost).toBeFalsy();
  });
});

describe("noEventShuffle (22106:B:1, 22107:B:1): Will of the West", () => {
  const WILL = "01049";
  const will = (stage: string, discarded: number, effects: typeof EFFECTS = EFFECTS) => {
    const made = tableFromLayout(ID, { seats: 1, stage, phase: "Planning", heroResources: 4, hand: [WILL], deckOf: deckOfCosts(1, 1, 1, 1) }, { extra: [WILL], effects });
    // The stand-in hero is a Spirit hero here: Will of the West is a Spirit event.
    (made.ctx.cards as Map<string, NonNullable<ReturnType<typeof made.cards.get>>>).set("dh1", { ...made.ctx.cards.get("dh1")!, sphere: "spirit" });
    const state = toDiscard(...Array.from({ length: discarded }, () => "c1"))(made.state);
    const cardId = idOf(state, WILL);
    let run = send({ state: { ...syncConstants(state, made.ctx), activeSeat: 0 }, steps: [] }, { type: "PlayCard", cardId, payments: [{ heroId: made.hero, amount: 1 }] }, made.ctx);
    for (let guard = 0; guard < 6 && (run.state.window?.kind === "choose" || run.state.window?.kind === "target"); guard += 1) {
      const options = (run.state.window as { options?: string[] }).options ?? [];
      run = send(run, run.state.window?.kind === "choose" ? { type: "Choose", optionId: options[0] ?? "" } : { type: "ChooseTarget", targetId: options[0] ?? "" } as never, made.ctx);
    }
    return settle({ ...run.state, window: null, mode: "stopped" }, made.ctx, []);
  };
  const stays = (done: ScenarioState): number => done.seats[0]?.discard.filter((id) => done.cards[id]?.code === "c1").length ?? 0;
  lineSpec("22106:B:1", "with stage 1 in play Will of the West (01049) leaves the discard pile where it is", (effects) => {
    expect(stays(will(S1, 2, effects))).toBe(2);
  });
  lineSpec("22107:B:1", "with stage 2 in play Will of the West (01049) leaves the discard pile where it is", (effects) => {
    expect(stays(will(S2, 2, effects))).toBe(2);
  });
});
