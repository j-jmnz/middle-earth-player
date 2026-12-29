import { describe, expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { RECORDS } from "../../../effects/authored/families/costs.ts";

import { holds } from "../../interpret/conditions.ts";
import { expectOk } from "../../core/test-fixture.ts";
import { addModifier, modifiedStat } from "../../core/keywords.ts";
import { legalIntents, reduce } from "../../engine/reduce.ts";
import { flagged, updateCard, withThreat, type ScenarioState } from "../../core/state.ts";
import { attachTo, spawn } from "../../core/zones.ts";
import { card, put, table } from "./fixture.ts";
import { noteEvent } from "./pay.ts";
import { playOptions } from "./play.ts";

// Rules: rr.play-and-put-into-play, rr.initiating-abilities-playing-cards, rr.cost, rr.resource-match, rr.resources,
// rr.attachment-cards, rr.limits, rr.doomed-x, rr.then, rr.may, rr.step-3-4, wor.guarded-x (data/rules/entries.json).
// Cards an effect plays from the hand, additional costs, moving an attachment, and resources gained, spent or discarded.

const thranduil = card("19056", "hero", "leadership", null, { threat: 12 });
const silvan = card("silvan", "ally", "lore", 2, { traits: ["Silvan"] });
const archer = card("archer", "ally", "tactics", 3, { traits: ["Silvan"] });
const wiglaf = card("19027", "ally", "leadership", 2, { traits: ["Dale"] });
const lamp = card("lamp", "attachment", "leadership", 2, { traits: ["Item"] });
const host = card("22036", "event", "lore", 3);
const guardian = card("12010", "ally", "lore", 3);
const filler = card("filler", "event", "neutral", 0);
const houses = card("12118", "event", "lore", 5);
const healer = card("healer", "ally", "lore", 2, { traits: ["Healer"] });
const mark = card("02002", "attachment", "leadership", 1);
const signal = card("02117", "attachment", "leadership", 1, { traits: ["Signal"] });
const runeMaster = card("12110", "attachment", "leadership", 1);
const belts = card("08086", "event", "spirit", 0);
const linhir = card("12115", "ally", "leadership", 2);
const presence = card("12143", "event", "leadership", 1);
const steward = card("17037", "ally", "lore", 2);
const quick = card("quick", "event", "lore", 0);
const strength = card("06003", "event", "spirit", 0);
const radagast = card("02059", "ally", "neutral", 5);
const eagle = card("eagle", "ally", "lore", 2, { traits: ["Creature"] });
const frodo = card("21002", "hero", "spirit", null, { threat: 7, isUnique: true });
const sam = card("sam", "hero", "leadership", null, { threat: 8, isUnique: true });

const CARDS = [thranduil, silvan, archer, wiglaf, lamp, host, guardian, filler, houses, healer, mark, signal, runeMaster, belts, linhir, presence, steward, quick, strength, radagast, eagle, frodo, sam];
const QUICK: Effect = { id: "quick:action:1", cardCode: "quick", lines: ["quick:A:1"], timing: "action", instructions: [] };

function combat(state: ScenarioState): ScenarioState {
  return { ...state, phase: "Combat", mode: "combatActions", boundaryPhase: "Combat" };
}

describe("a card an effect plays from the hand (PlayFromHand)", () => {
  it("Thranduil plays a Silvan ally in combat with no resource match, paying a resource at a time from the pool chosen", () => {
    const { state, ids, ctx } = table(RECORDS, CARDS, [["lead", "tac"]]);
    const elf = put(state, "19056", "heroes");
    const ally = put(updateCard(elf.state, elf.id, { resources: 1 }), "silvan", "hand");
    const asked = expectOk(reduce(combat(ally.state), { type: "Trigger", cardId: elf.id, effectId: "19056:action:1" }, ctx)).state;
    expect(asked.window).toMatchObject({ kind: "choose", options: [ids[0]?.[0], ids[0]?.[1], elf.id] });
    const first = expectOk(reduce(asked, { type: "Choose", optionId: elf.id }, ctx)).state;
    const second = first.window?.kind === "choose" ? expectOk(reduce(first, { type: "Choose", optionId: ids[0]?.[1] ?? "" }, ctx)).state : first;
    expect(second.cards[ally.id]?.zone).toBe("play");
    expect([second.cards[elf.id]?.resources, second.cards[ids[0]?.[1] ?? ""]?.resources]).toEqual([0, 2]);
    expect(legalIntents(combat(put(second, "silvan", "hand").state), ctx).some((intent) => intent.type === "Trigger" && intent.cardId === elf.id)).toBe(false);
  });

  it("Wiglaf plays an Item attachment on himself for no cost; Host of Galadhrim returns each Silvan ally and plays it again free", () => {
    const { state, ids, ctx } = table(RECORDS, CARDS, [["lead", "lore"]]);
    const item = put(state, "lamp", "hand");
    const dale = put(item.state, "19027", "hand");
    const played = expectOk(reduce(dale.state, { type: "PlayCard", cardId: dale.id, payments: [{ heroId: ids[0]?.[0] ?? "", amount: 2 }] }, ctx)).state;
    const used = expectOk(reduce(played, { type: "Trigger", cardId: dale.id, effectId: "19027:response:1" }, ctx)).state;
    expect(used.cards[item.id]?.host).toBe(dale.id);
    expect(used.cards[ids[0]?.[0] ?? ""]?.resources).toBe(1);
    const elves = put(put(used, "silvan", "play").state, "silvan", "play");
    const hurt = updateCard(elves.state, elves.id, { damage: 1, exhausted: true });
    const event = put(hurt, "22036", "hand");
    const again = expectOk(reduce(event.state, { type: "PlayCard", cardId: event.id, payments: [{ heroId: ids[0]?.[1] ?? "", amount: 3 }] }, ctx)).state;
    expect(again.cards[elves.id]).toMatchObject({ zone: "play", damage: 0, exhausted: false });
    expect(Object.values(again.cards).filter((entry) => entry.code === "silvan" && entry.zone === "play").length).toBe(2);
    expect(again.cards[ids[0]?.[1] ?? ""]?.resources).toBe(0);
  });

  it("Host of Galadhrim plays a Silvan ally again at no cost when no hero has its sphere", () => {
    const { state, ids, ctx } = table(RECORDS, CARDS, [["lead", "lore"]]);
    const off = put(state, "archer", "play");
    const event = put(off.state, "22036", "hand");
    const again = expectOk(reduce(event.state, { type: "PlayCard", cardId: event.id, payments: [{ heroId: ids[0]?.[1] ?? "", amount: 3 }] }, ctx)).state;
    expect(again.cards[off.id]?.zone).toBe("play");
    expect(again.seats[0].hand).not.toContain(off.id);
  });
});

// Records that play a card at no cost from the hand (Scavenge for Supplies, 10083:A:2) or the deck (Send for Help, 11211:A:2),
// and a Tactics event they play.
const freeFromHand = card("free-hand", "event", "neutral", 0);
const freeFromDeck = card("free-deck", "event", "neutral", 0);
const tacticsEvent = card("tactics-event", "event", "tactics", 1);
const FREE: Effect[] = [
  ...RECORDS,
  { id: "free-hand:action:1", cardCode: "free-hand", lines: ["free-hand:A:1"], timing: "action", instructions: [{ verb: "PlayFromHand", pick: { type: "card", control: "you" }, free: true }] },
  { id: "free-deck:action:1", cardCode: "free-deck", lines: ["free-deck:A:1"], timing: "action", instructions: [{ verb: "PlayFrom", pick: { type: "card", control: "you", from: "deck" }, free: true }] },
  { id: "tactics-event:action:1", cardCode: "tactics-event", lines: ["tactics-event:A:1"], timing: "action", instructions: [{ verb: "LowerThreat", amount: 5, who: "actor" }] },
];

describe("an event an effect plays at no cost", () => {
  for (const [giver, zone] of [["free-hand", "hand"], ["free-deck", "deck"]] as const) {
    it(`needs no hero of its sphere (${giver === "free-hand" ? "PlayFromHand" : "PlayFrom"})`, () => {
      const { state, ctx } = table(FREE, [...CARDS, freeFromHand, freeFromDeck, tacticsEvent], [["lead"]]);
      const event = put(withThreat(state, 0, 30), "tactics-event", zone);
      const source = put(event.state, giver, "hand");
      const after = expectOk(reduce(source.state, { type: "PlayCard", cardId: source.id, payments: [] }, ctx)).state;
      expect(after.cards[event.id]?.zone).toBe("discard");
      expect(after.seats[0].threat).toBe(25);
    });
  }
});

// Cards with their own rule on the pools that pay, played by an effect that lowers the cost or by one at no cost.
const thicket = card("01036", "event", "tactics", 3);
const knight = card("12139", "ally", "leadership", 3);
const feast = card("300008", "event", "leadership", 4);
const cheaper = card("cheaper", "event", "neutral", 0);
const CHEAPER: Effect = { id: "cheaper:action:1", cardCode: "cheaper", lines: ["cheaper:A:1"], timing: "action", instructions: [{ verb: "PlayFromHand", pick: { type: "card", control: "you" }, reduce: 1, min: 0 }] };
const FEAST: Effect[] = [
  { id: "300008:constant:1", cardCode: "300008", lines: ["300008:A:1"], timing: "constant", instructions: [{ verb: "PayDistinctHeroes", max: 1 }] },
  { id: "300008:action:1", cardCode: "300008", lines: ["300008:A:2"], timing: "action", instructions: [{ verb: "LowerThreat", amount: 5, who: "actor" }] },
];
// A card in play that raises the cost by 2: less the effect's 1, the card takes 4 resources from 3 heroes or more.
const dearer = card("dearer", "ally", "neutral", 1);
const DEARER: Effect = { id: "dearer:constant:1", cardCode: "dearer", lines: ["dearer:A:1"], timing: "constant", instructions: [{ verb: "IncreaseCost", pick: { type: "card", control: "any", cardType: "event", minCost: 3 }, amount: 2 }] };
const THICKET_ACTION: Effect = { id: "01036:action:1", cardCode: "01036", lines: ["01036:A:2"], timing: "action", instructions: [{ verb: "LowerThreat", amount: 5, who: "actor" }] };

describe("a card with a rule on the pools that pay, played by an effect (PayDistinctHeroes)", () => {
  const scene = (heroes: readonly string[], held: string, giver: string) => {
    const { state, ids, ctx } = table([...FREE, CHEAPER, ...FEAST, DEARER, THICKET_ACTION], [...CARDS, freeFromHand, cheaper, thicket, knight, feast, dearer, card("tac4", "hero", "tactics", null), card("lead2", "hero", "leadership", null)], [heroes]);
    const target = put(state, held, "hand");
    const source = put(target.state, giver, "hand");
    const play = (from: ScenarioState): ScenarioState => expectOk(reduce(from, { type: "PlayCard", cardId: source.id, payments: [] }, ctx)).state;
    const pools = (now: ScenarioState): (number | undefined)[] => (ids[0] ?? []).map((id) => now.cards[id]?.resources);
    return { state: source.state, heroes: ids[0] ?? [], ctx, target: target.id, play, pools };
  };

  // Ruling 3.115: "you must spend at least 1 resource from 3 different heroes' resource pools".
  it("takes 1 from each of 3 heroes though the effect lowers the cost, and offers no hero twice", () => {
    const three = scene(["tac", "tac2", "tac3"], "01036", "cheaper");
    const played = three.play(three.state);
    expect(played.cards[three.target]?.zone).toBe("discard");
    expect(three.pools(played)).toEqual([2, 2, 2]);
    const four = scene(["tac", "tac2", "tac3", "tac4"], "01036", "cheaper");
    const asked = four.play(four.state);
    expect(asked.window).toMatchObject({ kind: "choose", options: four.heroes });
    const next = expectOk(reduce(asked, { type: "Choose", optionId: four.heroes[0] ?? "" }, four.ctx)).state;
    expect(next.window).toMatchObject({ kind: "choose", options: four.heroes.slice(1) });
  });

  // Ruling 3.200: played "at no cost, there is no need to pay for it, and therefore no need to spend resources from 3 different heroes' pools".
  it("needs no hero's pool when the effect plays it at no cost", () => {
    const { state, heroes, target, play, pools } = scene(["tac", "lead"], "01036", "free-hand");
    const played = play(updateCard(state, heroes[0] ?? "", { resources: 0 }));
    expect(played.cards[target]?.zone).toBe("discard");
    expect(pools(played)).toEqual([0, 3]);
  });

  it("is paid from one hero that holds the whole lowered cost when it names a single pool", () => {
    const { state, heroes, target, play, pools } = scene(["lead", "lead2", "tac"], "12139", "cheaper");
    const played = play(updateCard(state, heroes[0] ?? "", { resources: 1 }));
    expect(played.cards[target]?.zone).toBe("play");
    expect(pools(played)).toEqual([1, 1, 3]);
  });

  it("reads the lowered cost for an event of a single pool: two heroes that each hold it may pay", () => {
    const { state, heroes, ctx, target, play, pools } = scene(["lead", "lead2"], "300008", "cheaper");
    const asked = play(state);
    expect(asked.window).toMatchObject({ kind: "choose", options: heroes });
    const played = expectOk(reduce(asked, { type: "Choose", optionId: heroes[1] ?? "" }, ctx)).state;
    expect(played.cards[target]?.zone).toBe("discard");
    expect(pools(played)).toEqual([3, 0]);
  });

  // A hero whose resources cannot be spent (Orc Vanguard, 05058) is not one of the 3 pools.
  it("is not played, by an effect or from the hand, when a third hero's resources are locked", () => {
    const { state, heroes, ctx, target } = scene(["tac", "tac2", "tac3"], "01036", "cheaper");
    const locked = addModifier(state, heroes[0] ?? "", heroes[0] ?? "", "cannotSpendResources", 1, "endOfRound");
    expect(playOptions(state, { verb: "PlayFromHand", pick: { type: "card", control: "you", cardType: "event", minCost: 3 }, reduce: 1 }, 0, null, ctx)).toEqual([target]);
    expect(playOptions(locked, { verb: "PlayFromHand", pick: { type: "card", control: "you", cardType: "event", minCost: 3 }, reduce: 1 }, 0, null, ctx)).toEqual([]);
    expect(legalIntents(locked, ctx)).not.toContainEqual({ type: "PlayCard", cardId: target });
  });

  it("asks for each pool while a fourth hero could pay, when the cost is more than 3", () => {
    const { state, heroes, ctx, play } = scene(["tac", "tac2", "tac3", "tac4"], "01036", "cheaper");
    const poor = heroes.slice(1).reduce((now, id) => updateCard(now, id, { resources: 1 }), put(state, "dearer", "play").state);
    const paid = updateCard(poor, heroes[0] ?? "", { resources: 5 });
    let now = play(paid);
    expect(now.window).toMatchObject({ kind: "choose", options: heroes });
    now = expectOk(reduce(now, { type: "Choose", optionId: heroes[0] ?? "" }, ctx)).state;
    expect(now.window).toMatchObject({ kind: "choose", options: heroes.slice(1) });
  });
});

// A card played onto a threat dial, not onto a card (Favor of the Valar, 10124:A:1).
const dialCard = card("dial-card", "attachment", "neutral", 2);
const DIAL: Effect = { id: "dial-card:constant:1", cardCode: "dial-card", lines: ["dial-card:A:1"], timing: "constant", instructions: [{ verb: "PlayInto", into: "threatDial", limitPerPlayer: true }] };

// A card with Guarded (enemy) (wor.guarded-x), and the enemy that guards it.
const gem = card("gem", "attachment", "neutral", 1);
const foe = card("foe", "enemy", "neutral", null);
const GUARDED: Effect = { id: "gem:constant:1", cardCode: "gem", lines: ["gem:A:1"], timing: "constant", instructions: [{ verb: "Guarded", types: ["enemy"] }] };

describe("an attachment an effect plays from the hand onto a threat dial or a guard", () => {
  it("goes on the player's threat dial, attached to no card", () => {
    const { state, ctx } = table([...FREE, DIAL], [...CARDS, freeFromHand, dialCard], [["lead"]]);
    const dial = put(state, "dial-card", "hand");
    const source = put(dial.state, "free-hand", "hand");
    const after = expectOk(reduce(source.state, { type: "PlayCard", cardId: source.id, payments: [] }, ctx)).state;
    expect(after.cards[dial.id]).toMatchObject({ zone: "play", controller: 0, host: null });
    expect(after.seats[0].play).toContain(dial.id);
  });

  it("guards a card with Guarded (enemy) first: the enemy found in the encounter deck guards it in the staging area", () => {
    const { state, ctx } = table([...FREE, GUARDED], [...CARDS, freeFromHand, gem, foe], [["lead"]]);
    const encounter = spawn(state, "foe", { zone: "encounterDeck" }, "down");
    const card = put(encounter.state, "gem", "hand");
    const source = put(card.state, "free-hand", "hand");
    const after = expectOk(reduce(source.state, { type: "PlayCard", cardId: source.id, payments: [] }, ctx)).state;
    expect(after.cards[card.id]).toMatchObject({ zone: "setAside", host: encounter.id });
    expect(after.cards[encounter.id]?.zone).toBe("staging");
  });
});

describe("additional costs", () => {
  it("Guardian of Rivendell needs 2 other cards to discard, chosen as it is played", () => {
    const { state, ids, ctx } = table(RECORDS, CARDS, [["lore"]]);
    const ally = put(state, "12010", "hand");
    const one = put(ally.state, "filler", "hand");
    expect(legalIntents(one.state, ctx)).not.toContainEqual({ type: "PlayCard", cardId: ally.id });
    const two = put(one.state, "silvan", "hand");
    const three = put(two.state, "filler", "hand");
    const played = expectOk(reduce(three.state, { type: "PlayCard", cardId: ally.id, payments: [{ heroId: ids[0]?.[0] ?? "", amount: 3 }] }, ctx)).state;
    expect(played.window?.kind).toBe("choose");
    let after = played;
    while (after.window?.kind === "choose") after = expectOk(reduce(after, { type: "Choose", optionId: after.window.options[0] ?? "" }, ctx)).state;
    expect(after.cards[ally.id]?.zone).toBe("play");
    expect(after.seats[0].hand.length).toBe(1);
  });

  it("The Houses of Healing: the cost not paid in resources is paid by exhausting that many Healers", () => {
    const { state, ids, ctx } = table(RECORDS, CARDS, [["lore"]]);
    const first = put(state, "healer", "play");
    const second = put(first.state, "healer", "play");
    const event = put({ ...second.state, phase: "Refresh", mode: "refresh" }, "12118", "hand");
    const ready = { ...event.state, window: { kind: "pass" as const } };
    expect(reduce(ready, { type: "PlayCard", cardId: event.id, payments: [{ heroId: ids[0]?.[0] ?? "", amount: 2 }] }, ctx)).toMatchObject({ ok: false, reason: "Underpay" });
    const paid = expectOk(reduce(updateCard(ready, ids[0]?.[0] ?? "", { resources: 3 }), { type: "PlayCard", cardId: event.id, payments: [{ heroId: ids[0]?.[0] ?? "", amount: 3 }] }, ctx)).state;
    expect([paid.cards[first.id]?.exhausted, paid.cards[second.id]?.exhausted]).toEqual([true, true]);
  });
});

describe("moving an attachment (Reattach) and the attached event", () => {
  it("Dúnedain Mark pays 1 from its hero to move to another hero; Rune-master adds 1 resource when a Signal is attached to a hero", () => {
    const { state, ids, ctx } = table(RECORDS, CARDS, [["lead", "tac", "lore"]]);
    const [a = "", b = "", c = ""] = ids[0] ?? [];
    const markCard = put(state, "02002", "play");
    let next = attachTo(markCard.state, markCard.id, a);
    const asked = expectOk(reduce(next, { type: "Trigger", cardId: markCard.id, effectId: "02002:action:1", payments: [{ heroId: a, amount: 1 }] }, ctx)).state;
    expect(asked.window).toMatchObject({ kind: "choose", options: [b, c] });
    next = expectOk(reduce(asked, { type: "Choose", optionId: c }, ctx)).state;
    expect(next.cards[markCard.id]?.host).toBe(c);
    expect(next.cards[a]?.attachments).not.toContain(markCard.id);
    expect(next.cards[c]?.attachments).toContain(markCard.id);
    expect(next.cards[a]?.resources).toBe(2);
    const master = put(next, "12110", "play");
    const sign = put(attachTo(master.state, master.id, a), "02117", "hand");
    const played = expectOk(reduce(sign.state, { type: "PlayCard", cardId: sign.id, payments: [{ heroId: a, amount: 1 }], hostId: b }, ctx)).state;
    const used = expectOk(reduce(played, { type: "Trigger", cardId: master.id, effectId: "12110:response:1" }, ctx)).state;
    expect(used.cards[b]?.resources).toBe(4);
  });
});

describe("resources", () => {
  it("Tighten Our Belts: each hero of the chosen player that spent nothing this round gains 1 resource; one copy a round", () => {
    const { state, ids, ctx } = table(RECORDS, CARDS, [["lead", "spirit"]]);
    const [a = "", b = ""] = ids[0] ?? [];
    const event = put(state, "08086", "hand");
    const second = put(event.state, "08086", "hand");
    const ally = put(second.state, "silvan", "hand");
    const lore = { ...ctx, cards: new Map([...ctx.cards, ["silvan", { ...silvan, sphere: "leadership" as const }]]) };
    const spent = expectOk(reduce(ally.state, { type: "PlayCard", cardId: ally.id, payments: [{ heroId: a, amount: 2 }] }, lore)).state;
    const refresh = { ...spent, phase: "Refresh" as const, mode: "refresh" as const, window: { kind: "pass" as const } };
    const played = expectOk(reduce(refresh, { type: "PlayCard", cardId: event.id, payments: [] }, lore)).state;
    expect([played.cards[a]?.resources, played.cards[b]?.resources]).toEqual([1, 4]);
    expect(legalIntents(played, lore)).not.toContainEqual({ type: "PlayCard", cardId: second.id });
  });

  it("Gaining Strength turns 2 resources into 3 on one hero; Radagast spends X of his own to heal X on a Creature", () => {
    const { state, ids, ctx } = table(RECORDS, CARDS, [["spirit"]], 2);
    const event = put(state, "06003", "hand");
    const played = expectOk(reduce(event.state, { type: "PlayCard", cardId: event.id, payments: [] }, ctx)).state;
    expect(played.cards[ids[0]?.[0] ?? ""]?.resources).toBe(3);
    const wizard = put(played, "02059", "play");
    const bird = put(updateCard(wizard.state, wizard.id, { resources: 3 }), "eagle", "play");
    const hurt = updateCard(bird.state, bird.id, { damage: 2 });
    const asked = expectOk(reduce(hurt, { type: "Trigger", cardId: wizard.id, effectId: "02059:action:1" }, ctx)).state;
    expect(asked.window).toMatchObject({ kind: "choose", options: ["x1", "x2"] });
    const healed = expectOk(reduce(asked, { type: "Choose", optionId: "x2" }, ctx)).state;
    expect([healed.cards[bird.id]?.damage, healed.cards[wizard.id]?.resources]).toEqual([0, 1]);
  });

  it("Linhir Sea-captain: when one hero's pool paid all of its cost, that hero and Linhir do not exhaust to quest this round", () => {
    const { state, ids, ctx } = table(RECORDS, CARDS, [["lead", "lead"]]);
    const [a = "", b = ""] = ids[0] ?? [];
    const captain = put(state, "12115", "hand");
    const played = expectOk(reduce(captain.state, { type: "PlayCard", cardId: captain.id, payments: [{ heroId: a, amount: 2 }] }, ctx)).state;
    const used = expectOk(reduce(played, { type: "Trigger", cardId: captain.id, effectId: "12115:response:1" }, ctx)).state;
    expect([flagged(used, a, "noExhaustQuest"), flagged(used, captain.id, "noExhaustQuest"), flagged(used, b, "noExhaustQuest")]).toEqual([true, true, false]);
    const split = put(state, "12115", "hand");
    const shared = expectOk(reduce(split.state, { type: "PlayCard", cardId: split.id, payments: [{ heroId: a, amount: 1 }, { heroId: b, amount: 1 }] }, ctx)).state;
    const none = expectOk(reduce(shared, { type: "Trigger", cardId: split.id, effectId: "12115:response:1" }, ctx)).state;
    expect([flagged(none, a, "noExhaustQuest"), flagged(none, split.id, "noExhaustQuest")]).toEqual([false, false]);
  });

  it("Inspiring Presence: heroes with lower threat cost than the chosen hero get +2 Defense, and +2 Attack if the group spends 2 Leadership", () => {
    const { state, ids, ctx } = table(RECORDS, CARDS, [["lead", "spirit"], ["lead"]]);
    const [high = "", low = ""] = ids[0] ?? [];
    const other = ids[1]?.[0] ?? "";
    const event = put(updateCard(updateCard(state, high, { resources: 1 }), other, { resources: 1 }), "12143", "hand");
    const tall = put(event.state, "sam", "heroes");
    const played = expectOk(reduce(tall.state, { type: "PlayCard", cardId: event.id, payments: [{ heroId: high, amount: 1 }] }, ctx)).state;
    expect(played.window).toMatchObject({ kind: "choose" });
    // With 1 Leadership resource left among the players, spending is not offered: the effect ends with +2 Defense only.
    const chosen = expectOk(reduce(played, { type: "Choose", optionId: high }, ctx)).state;
    expect(chosen.window).toEqual({ kind: "pass" });
    expect([modifiedStat(chosen, chosen.cards[low]!, "defense", ctx.cards), modifiedStat(chosen, chosen.cards[low]!, "attack", ctx.cards)]).toEqual([3, 1]);
    const event2 = put(updateCard(updateCard(state, high, { resources: 2 }), other, { resources: 1 }), "12143", "hand");
    const heroAt = expectOk(reduce(event2.state, { type: "PlayCard", cardId: event2.id, payments: [{ heroId: high, amount: 1 }] }, ctx)).state;
    const spend = expectOk(reduce(heroAt.window?.kind === "choose" && heroAt.window.options.includes(high) ? expectOk(reduce(heroAt, { type: "Choose", optionId: high }, ctx)).state : heroAt, { type: "Choose", optionId: "spend" }, ctx)).state;
    expect(modifiedStat(spend, spend.cards[low]!, "defense", ctx.cards)).toBe(3);
    expect(modifiedStat(spend, spend.cards[low]!, "attack", ctx.cards)).toBe(3);
    expect(modifiedStat(spend, spend.cards[high]!, "attack", ctx.cards)).toBe(1);
    expect([spend.cards[high]?.resources, spend.cards[other]?.resources]).toEqual([0, 0]);
  });
});

describe("optional Doomed (rr.doomed-x, rr.may)", () => {
  it("Greyflood Wanderer: taking the Response gives it Doomed 2, raising each player's threat, then progress goes on each location", () => {
    const wanderer = card("08030", "ally", "lore", 3);
    const place = card("place", "location", null, null, { questPoints: 4, threat: 1 });
    const { state, ids, ctx } = table(RECORDS, [...CARDS, wanderer, place], [["lore"], ["lore"]]);
    const ally = put(put(state, "place", "staging").state, "08030", "hand");
    const start = withThreat(withThreat(ally.state, 0, 20), 1, 22);
    const played = expectOk(reduce(start, { type: "PlayCard", cardId: ally.id, payments: [{ heroId: ids[0]?.[0] ?? "", amount: 3 }] }, ctx)).state;
    expect(legalIntents(played, ctx)).toContainEqual({ type: "Pass" });
    const used = expectOk(reduce(played, { type: "Trigger", cardId: ally.id, effectId: "08030:response:1" }, ctx)).state;
    expect([used.seats[0].threat, used.seats[1].threat]).toEqual([22, 24]);
    expect(Object.values(used.cards).find((entry) => entry.code === "place")?.progress).toBe(1);
  });
});

describe("limits and the quest's success", () => {
  it("Steward of Orthanc: once a round for each player across every copy, giving the event Doomed 1 to draw", () => {
    const { state, ids, ctx } = table([...RECORDS, QUICK], CARDS, [["lore"]]);
    const one = put(state, "17037", "play");
    const two = put(one.state, "17037", "play");
    const first = put(two.state, "quick", "hand");
    const copy = put(first.state, "quick", "hand");
    const second = { ...put(copy.state, "filler", "deck"), id: copy.id };
    const ready = withThreat(put(second.state, "filler", "deck").state, 0, 20);
    const played = expectOk(reduce(ready, { type: "PlayCard", cardId: first.id, payments: [] }, ctx)).state;
    const offered = legalIntents(played, ctx).filter((intent) => intent.type === "Trigger");
    expect(offered.length).toBe(2);
    const used = expectOk(reduce(played, offered[0] as Parameters<typeof reduce>[1], ctx)).state;
    expect(used.seats[0].threat).toBe(21);
    const playedAgain = expectOk(reduce(used.window?.kind === "response" ? expectOk(reduce(used, { type: "Pass" }, ctx)).state : used, { type: "PlayCard", cardId: second.id, payments: [] }, ctx)).state;
    expect(legalIntents(playedAgain, ctx).some((intent) => intent.type === "Trigger")).toBe(false);
    expect(ids.length).toBe(1);
  });

  it("remembers a successful quest for the round only in a game that reads it (Frodo Baggins)", () => {
    const { state, ctx } = table(RECORDS, CARDS, [["sam"]]);
    const event = { trigger: "questSucceeded" as const, seat: 0 };
    expect(noteEvent(state, event, ctx).quested).toBeUndefined();
    const withFrodo = put(state, "21002", "heroes");
    const committed = noteEvent(withFrodo.state, { trigger: "committed", seat: 0, cardId: withFrodo.id }, ctx);
    const noted = noteEvent(committed, event, ctx);
    const scope = { actor: 0, sourceId: withFrodo.id, returned: 0 };
    expect(holds(noted, { kind: "questSucceeded" }, scope, ctx)).toBe(true);
    expect(holds(noted, { kind: "questSucceeded", committed: true }, scope, ctx)).toBe(true);
    expect(holds(noted, { kind: "questSucceeded", committed: true }, { ...scope, sourceId: "other" }, ctx)).toBe(false);
    expect(holds({ ...noted, round: 2 }, { kind: "questSucceeded" }, scope, ctx)).toBe(false);
  });

  it("Hirgon: after he quests successfully, a Tactics ally is played from the hand for 1 less (not below 1), then may get +1/+1", () => {
    const hirgon = card("17055", "hero", "tactics", null, { threat: 10, willpower: 5 });
    const pikeman = card("pike", "ally", "tactics", 2);
    const stage = card("stage", "quest", null, null, { questPoints: 20 });
    const { state, ids, ctx } = table(RECORDS, [...CARDS, hirgon, pikeman, stage], [["tac"]]);
    const hero = put(state, "17055", "heroes");
    const ally = put(hero.state, "pike", "hand");
    const questing = { ...ally.state, phase: "Quest" as const, mode: "questCommit" as const, boundaryPhase: "Quest" as const };
    const committed = expectOk(reduce(questing, { type: "Commit", cardIds: [hero.id] }, ctx)).state;
    let next = committed;
    for (let guard = 0; guard < 12 && !(next.window?.kind === "response"); guard += 1) next = expectOk(reduce(next, { type: "Pass" }, ctx)).state;
    expect(legalIntents(next, ctx)).toContainEqual({ type: "Trigger", cardId: hero.id, effectId: "17055:response:1" });
    const used = expectOk(reduce(next, { type: "Trigger", cardId: hero.id, effectId: "17055:response:1" }, ctx)).state;
    expect(used.cards[ally.id]?.zone).toBe("play");
    expect(used.cards[ids[0]?.[0] ?? ""]?.resources).toBe(2);
    const raised = expectOk(reduce(used, { type: "Choose", optionId: "raise" }, ctx)).state;
    expect(modifiedStat(raised, raised.cards[ally.id]!, "attack", ctx.cards)).toBe(2);
  });
});
