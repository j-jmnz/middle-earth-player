// Rules: hob.venom-poison, hob.unconscious-characters, rr.travel, rr.effects, rr.cannot (data/rules/entries.json); ledger lines 905802:A:2, 905802:A:3, 905804:A:2, 905805:A:1, 905807:A:1, 905808:A:2. The pieces the Flies and Spiders Nightmare deck adds to the poison family.
import { describe, expect, it } from "vitest";

import { defenseBlocked, travelCostUnpayable } from "../../interpret/restrictions.ts";
import { holds } from "../../interpret/conditions.ts";
import { resolveAmount, frameScope } from "../../interpret/amounts.ts";
import { updateCard } from "../../core/state.ts";
import { syncConstants } from "../../interpret/constants.ts";
import { idOf, statOf } from "../../../../test/harness/scene-kit.ts";
import { spiderTable } from "../../../../test/scenarios/flies-and-spiders/scene.ts";
import { flightAttackBarred } from "../attack/flight.ts";
import { givePoison, makeUnconscious, poisonOf } from "./poison.ts";
import { poisonInPlay } from "./amounts.ts";

const NIGHTMARE = { nightmare: "905801" } as const;

describe("the poison in play (905802:A:2, 905805:A:1)", () => {
  it("counts the poison under every character of every player and lowers Attercop's engagement cost by that much, never below 0 in the amount", () => {
    const t = spiderTable({ ...NIGHTMARE, seats: 2, staging: ["905802"] });
    const base = statOf(t.state, t.ctx.cards, "905802", "engagementCost");
    expect(poisonInPlay(t.state)).toBe(0);
    const one = givePoison(t.state, t.hero, 2, t.ctx, []);
    const two = syncConstants(givePoison(one, t.seat1Hero ?? "", 1, t.ctx, []), t.ctx);
    expect(poisonInPlay(two)).toBe(3);
    expect(resolveAmount(two, { poisonInPlay: true }, frameScope(two, 0, null), t.ctx)).toBe(3);
    expect(statOf(two, t.ctx.cards, "905802", "engagementCost")).toBe(base - 3);
  });

  it("does not count the poison of a character made unconscious (its poison is discarded)", () => {
    const t = spiderTable({ ...NIGHTMARE, staging: ["905805"] });
    const poisoned = syncConstants(givePoison(t.state, t.hero, 2, t.ctx, []), t.ctx);
    expect(statOf(poisoned, t.ctx.cards, "905805", "threat")).toBe(2);
    expect(statOf(syncConstants(makeUnconscious(poisoned, t.hero, t.ctx, []), t.ctx), t.ctx.cards, "905805", "threat")).toBe(0);
  });
});

describe("a poisoned character against Attercop (905802:A:3)", () => {
  it("cannot be declared as an attacker or a defender against it, while a character with no poison can", () => {
    const t = spiderTable({ ...NIGHTMARE, engaged: ["905802"] });
    const enemy = idOf(t.state, "905802");
    const poisoned = syncConstants(givePoison(t.state, t.hero, 1, t.ctx, []), t.ctx);
    expect(flightAttackBarred(poisoned, enemy, t.hero, t.ctx.cards)).toBe(true);
    expect(flightAttackBarred(poisoned, enemy, t.hero2, t.ctx.cards)).toBe(false);
    const attacked = { ...poisoned, pendingAttack: { enemyId: enemy, seat: 0 } } as typeof poisoned;
    expect(defenseBlocked(attacked, t.ctx, t.hero)).toBe(true);
    expect(defenseBlocked(attacked, t.ctx, t.hero2)).toBe(false);
  });
});

describe("the condition canPoisonAllHeroes (905807:A:1)", () => {
  it("holds while no hero is unconscious and the deck holds a card for each, and fails otherwise", () => {
    const t = spiderTable({ ...NIGHTMARE, deckOf: ["filler", "filler", "filler"] });
    const scope = { actor: 0, sourceId: null, returned: 0 };
    expect(holds(t.state, { kind: "canPoisonAllHeroes" }, scope, t.ctx)).toBe(true);
    expect(holds(makeUnconscious(t.state, t.hero, t.ctx, []), { kind: "canPoisonAllHeroes" }, scope, t.ctx)).toBe(false);
    const short = spiderTable({ ...NIGHTMARE, deckOf: ["filler"] });
    expect(holds(short.state, { kind: "canPoisonAllHeroes" }, scope, short.ctx)).toBe(false);
  });
});

describe("Dark Colony's Travel cost (905804:A:2)", () => {
  it("cannot be paid while no player of the area has a hero that can take poison and a card in his deck", () => {
    const t = spiderTable({ ...NIGHTMARE, staging: ["905804"] });
    const colony = idOf(t.state, "905804");
    expect(travelCostUnpayable(t.state, t.ctx, colony)).toBe(false);
    const empty = { ...t.state, seats: [{ ...t.state.seats[0], deck: [] }] as unknown as typeof t.state.seats };
    expect(travelCostUnpayable(empty, t.ctx, colony)).toBe(true);
  });
});

describe("Spider Bite (905808:A:2)", () => {
  it("is announced as a hero becomes unconscious only while a card that hears it is in play", () => {
    const bitten = spiderTable({ ...NIGHTMARE, attached: [{ code: "905808", to: "dh1", encounter: true }] });
    const out = makeUnconscious(bitten.state, bitten.hero, bitten.ctx, []);
    expect(out.pendingEvents?.map((event) => event.trigger)).toEqual(["becameUnconscious"]);
    const plain = spiderTable({});
    expect(makeUnconscious(plain.state, plain.hero, plain.ctx, []).pendingEvents).toBeUndefined();
    expect(poisonOf(out, bitten.hero)).toBe(0);
    expect(updateCard(out, bitten.hero, {}).cards[bitten.hero]?.unconscious).toBe(true);
  });
});
