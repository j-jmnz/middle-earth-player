// Rules: rr.forced, rr.shadow-effects, rr.reveal, rr.engaged, rr.travel, rr.damage, rr.cannot, rr.search, rr.running-out-of-cards, rr.player-elimination, rr.attacks-outside-the-combat-phase, rr.active-location, rr.quest-advancement (data/rules/entries.json).
// What a spec row cannot show about Under the Ash Mountains (vengeance-of-mordor part 7): the cards a deck discards or holds, the clock of the decks, an attack that goes on, the staging area's Threat, a cap over a round. Each title starts with its line id.
// The stand-in heroes have 2 Willpower, 2 Attack, 2 Defense and 6 hit points; a table opens on the quest phase on stage 1 (22106).
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../../effects/index.ts";
import { UNATTRIBUTED } from "../../../rules/core/cause.ts";
import { placeDamage } from "../../../rules/core/damage.ts";
import { flagged, updateCard } from "../../../rules/core/state.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { moveCard } from "../../../rules/core/zones.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { defeatSideQuest } from "../../../rules/families/sidequests/quest.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { fightEnemy, idOf, legalIntents, resolveRecords, send, tableFromLayout, where, type Layout } from "../../../../test/harness/scene-kit.ts";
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
