// Rules: rr.attachment-cards, rr.response, rr.cancel, rr.victory, rr.cost, rr.limits, rr.damage (data/rules/entries.json).
// The Gifts of Galadriel attachments of The Mirror of Galadriel (505001 to 505004; A Long-extended Party, fan-made: docs/brief.md, Fan-made content), each printed line tested from the words on the card (data/printed/player-cards.json). The table kit is test/player-cards/tmog-kit.ts.
import { describe, expect } from "vitest";

import { lineSpec } from "../../../test/harness/line-spec.ts";
import { atDefense, attacking, destroyed, endRound, hosts as hostsFor, passAll, play, sendUnledgered, stat, triggers } from "../../../test/harness/player-table.ts";
import { accepted, begin, idsOf, send } from "../../../test/harness/scene.ts";
import { ALLY, ARCHER, CARD, DWARF, GALADRIEL, GIFTS, GOLDEN_HAIR, GREEN_HILL, HOBBIT, LEADER, PHIAL, RIDER, SILVAN, SILVER_BELT, SWORD_SHEATH, WARRIOR, WEAK, WEAPON, base, table, trigger } from "../../../test/player-cards/tmog-kit.ts";
import { deckRulesOf } from "../../catalog/deck-rules.ts";
import { deckSaveRefusal } from "../../catalog/deck-save.ts";
import type { DeckSaveCard } from "../../catalog/deck-save.ts";
import { definePrinted } from "../../rules/core/printed.ts";
import { codes, fixtureDefinition } from "../../rules/core/test-fixture.ts";
import { updateCard } from "../../rules/core/state.ts";
import { startScenario } from "../../rules/engine/reduce.ts";
import { syncConstants } from "../../rules/interpret/constants.ts";

describe("Silver Belt (505001:A:1): a second Belt on one hero is not offered", () => {
  // "Attach to a Silvan or Hobbit hero. Limit 1 per hero.": the Hobbit and the Silvan hero are hosts, the Warrior and the ally are not; a hero with a Silver Belt is no host for a second one.
  lineSpec("505001:A:1", "Silver Belt: attaches to a Silvan or Hobbit hero, 1 per hero", (effects) => {
    const tab = table(effects, { heroes: [{ code: HOBBIT, seat: 0 }, { code: SILVAN, seat: 0 }, { code: WARRIOR, seat: 0 }, { code: LEADER, seat: 0 }], allies: [{ code: ALLY, seat: 0 }], hand: [{ code: SILVER_BELT, seat: 0 }, { code: SILVER_BELT, seat: 0 }] });
    const [first, second] = tab.ids[SILVER_BELT] ?? [];
    expect(hostsFor(tab, first ?? "")).toEqual([idsOf(tab, HOBBIT), idsOf(tab, SILVAN)].sort());
    const run = play(begin(tab.state), tab, first ?? "", idsOf(tab, HOBBIT));
    expect(run.state.cards[first ?? ""]?.host).toBe(idsOf(tab, HOBBIT));
    expect(hostsFor(tab, second ?? "", run.state)).toEqual([idsOf(tab, SILVAN)]);
  });
});

describe("Silver Belt (505001:A:2): the bonus ends at the end of the round", () => {
  const belted = (effects: Parameters<typeof table>[0]) => table(effects, { heroes: [{ code: HOBBIT, seat: 0 }, { code: LEADER, seat: 0 }, { code: WARRIOR, seat: 1 }], allies: [{ code: ALLY, seat: 0 }, { code: ALLY, seat: 1 }], attached: [{ code: SILVER_BELT, host: HOBBIT }], seats: 2 });
  // "Response: After a character you control leaves play, exhaust Silver Belt to give attached hero +1 Attack and +1 Defense until the end of the round.": the player's ally is destroyed; the Belt exhausts, the Hobbit has +1 Attack and +1 Defense, and the bonus ends with the round.
  lineSpec("505001:A:2", "Silver Belt: after a character leaves play, exhaust to give attached hero +1 Attack and +1 Defense until the end of the round", (effects) => {
    const tab = belted(effects);
    const hobbit = idsOf(tab, HOBBIT);
    const ally = tab.ids[ALLY]?.[0] ?? "";
    const left = destroyed(tab.state, tab, ally);
    expect(triggers(left.state, tab)).toContain("505001:response:1");
    const run = trigger(left, tab, idsOf(tab, SILVER_BELT), "505001:response:1");
    expect(run.state.cards[idsOf(tab, SILVER_BELT)]?.exhausted).toBe(true);
    expect(stat(run.state, tab, hobbit, "attack")).toBe(1 + 1);
    expect(stat(run.state, tab, hobbit, "defense")).toBe(1 + 1);
    const over = endRound(run.state, tab).state;
    expect(stat(over, tab, hobbit, "attack")).toBe(1);
    expect(stat(over, tab, hobbit, "defense")).toBe(1);
  });

  // "a character you control": the character of another player that leaves play does not offer the Response, and the player's own does.
  lineSpec("505001:A:2", "Silver Belt: only a character the player controls leaving play offers it", (effects) => {
    const tab = belted(effects);
    const [own, other] = tab.ids[ALLY] ?? [];
    expect(triggers(destroyed(tab.state, tab, other ?? "").state, tab)).not.toContain("505001:response:1");
    expect(triggers(destroyed(tab.state, tab, own ?? "").state, tab)).toContain("505001:response:1");
  });

  // The cost is the exhaust of the Belt: an exhausted Belt is not offered the Response.
  lineSpec("505001:A:2", "Silver Belt: an exhausted Belt is not offered", (effects) => {
    const tab = belted(effects);
    const spent = { ...tab, state: updateCard(tab.state, idsOf(tab, SILVER_BELT), { exhausted: true }) };
    const left = destroyed(spent.state, spent, tab.ids[ALLY]?.[0] ?? "");
    expect(left.state.cards[tab.ids[ALLY]?.[0] ?? ""]?.zone).toBe("discard");
    expect(triggers(left.state, spent)).not.toContain("505001:response:1");
    expect(triggers(destroyed(tab.state, tab, tab.ids[ALLY]?.[0] ?? "").state, tab)).toContain("505001:response:1");
  });
});

describe("Phial of Galadriel (505002:A:2): the bonus ends at the end of the phase", () => {
  // The Black Rider attacks the seat it is engaged with, with Green Hill Country (Shadow: +1 Attack) as its shadow card; seat 0's Hobbit holds the Phial, seat 1 has a Warrior.
  const attacked = (effects: Parameters<typeof table>[0], engagedSeat: 0 | 1) => {
    const tab = table(effects, { seats: 2, heroes: [{ code: HOBBIT, seat: 0 }, { code: LEADER, seat: 0 }, { code: WARRIOR, seat: 1 }], attached: [{ code: PHIAL, host: HOBBIT }], engaged: [{ code: RIDER, seat: engagedSeat }], deck: [GREEN_HILL] });
    let run = atDefense(tab);
    run = passAll(sendUnledgered(run, { type: "DeclareDefender", defenderId: idsOf(tab, engagedSeat === 0 ? LEADER : WARRIOR) }, tab.ctx), tab.ctx);
    return { tab, run };
  };
  const strikes = (run: { steps: readonly { kind: string; side?: string; attack?: number }[] }, from: number) => run.steps.slice(from).flatMap((step) => (step.kind === "strike" && step.side === "enemy" && step.attack != null ? [step.attack] : []));

  // "Response: Discard Phial of Galadriel to cancel a shadow effect just triggered during an attack made by an enemy engaged with you. Give the attached hero +1 Attack and +1 Defense until the end of the phase.":
  // the Rider is engaged with the Phial's player; the Phial is discarded, the shadow's +1 is canceled and the Hobbit has +1 Attack and +1 Defense.
  lineSpec("505002:A:2", "Phial of Galadriel: discard it to cancel a shadow effect of an enemy engaged with you, +1 Attack and Defense until the end of the phase", (effects) => {
    const { tab, run: pending } = attacked(effects, 0);
    const phial = idsOf(tab, PHIAL);
    expect(triggers(pending.state, tab)).toContain("505002:response:1");
    const from = pending.steps.length;
    const used = sendUnledgered(pending, { type: "Trigger", cardId: phial, effectId: "505002:response:1" }, tab.ctx);
    expect(used.state.cards[phial]?.zone).toBe("discard");
    const synced = syncConstants(used.state, tab.ctx);
    expect(stat(synced, tab, idsOf(tab, HOBBIT), "attack")).toBe(1 + 1);
    expect(stat(synced, tab, idsOf(tab, HOBBIT), "defense")).toBe(1 + 1);
    expect(strikes(passAll(used, tab.ctx, { responses: true }), from)).toEqual([5]);
  });

  // "an attack made by an enemy engaged with you": the Rider is engaged with the other player, so the Phial offers no Response and the shadow's +1 stays.
  lineSpec("505002:A:2", "Phial of Galadriel: not offered for an enemy engaged with another player", (effects) => {
    const mine = attacked(effects, 0);
    expect(triggers(mine.run.state, mine.tab)).toContain("505002:response:1");
    const { tab, run: pending } = attacked(effects, 1);
    expect(triggers(pending.state, tab)).not.toContain("505002:response:1");
    expect(strikes(passAll(pending, tab.ctx, { responses: true }), 0)).toEqual([5 + 1]);
  });
});

describe("Golden Hair (505003:A:1): a fourth copy is refused again once 3 lie in the victory display", () => {
  // "Attach to a Dwarf hero.": only the Dwarf hero is a host.
  lineSpec("505003:A:1", "Golden Hair: attaches to a Dwarf hero", (effects) => {
    const tab = table(effects, { heroes: [{ code: DWARF, seat: 0 }, { code: WARRIOR, seat: 0 }, { code: HOBBIT, seat: 0 }], hand: [{ code: GOLDEN_HAIR, seat: 0 }] });
    expect(hostsFor(tab, idsOf(tab, GOLDEN_HAIR))).toEqual([idsOf(tab, DWARF)]);
  });

  // "Limit 3 copies of Golden Hair in the victory display.": with 3 copies there, the Action is not offered; with 2 it is, and it adds the card as the fourth would not be.
  lineSpec("505003:A:1", "Golden Hair: at most 3 copies in the victory display", (effects) => {
    const full = table(effects, { heroes: [{ code: DWARF, seat: 0 }], attached: [{ code: GOLDEN_HAIR, host: DWARF }], victory: [GOLDEN_HAIR, GOLDEN_HAIR, GOLDEN_HAIR] });
    expect(triggers(begin(full.state).state, full)).not.toContain("505003:action:1");
    const room = table(effects, { heroes: [{ code: DWARF, seat: 0 }], attached: [{ code: GOLDEN_HAIR, host: DWARF }], victory: [GOLDEN_HAIR, GOLDEN_HAIR] });
    expect(triggers(begin(room.state).state, room)).toContain("505003:action:1");
  });
});

describe("Golden Hair (505003:A:2)", () => {
  // "Action: Add Golden Hair to the victory display to reduce your threat by 3.": the card goes to the victory display and the threat drops by 3 (never below 0).
  lineSpec("505003:A:2", "Golden Hair: adds itself to the victory display to reduce your threat by 3", (effects) => {
    const tab = table(effects, { heroes: [{ code: DWARF, seat: 0 }], attached: [{ code: GOLDEN_HAIR, host: DWARF }] });
    const before = tab.state.seats[0]?.threat ?? 0;
    const run = trigger(begin(tab.state), tab, idsOf(tab, GOLDEN_HAIR), "505003:action:1");
    expect(run.state.cards[idsOf(tab, GOLDEN_HAIR)]?.zone).toBe("victory");
    expect(run.state.seats[0]?.threat).toBe(before - 3);
  });
});

describe("Sword-sheath (505004:A:2)", () => {
  // The Warrior (Attack 2) holds the Sword-sheath and a Weapon, attacks the Foe (Defense 0 here is the Brute's 1: Attack 2 - 1 destroys a 1 hit point enemy), deck of cards to draw.
  const sheathed = (effects: Parameters<typeof table>[0], extra: { weapon?: boolean; engagedSeat?: 0 | 1 } = {}) => {
    const attached = [{ code: SWORD_SHEATH, host: ARCHER }, ...(extra.weapon === false ? [] : [{ code: WEAPON, host: ARCHER }])];
    return table(effects, { seats: 2, heroes: [{ code: ARCHER, seat: 0 }, { code: LEADER, seat: 1 }], attached, engaged: [{ code: WEAK, seat: extra.engagedSeat ?? 0 }], playerDeck: [{ code: CARD, seat: 0 }, { code: CARD, seat: 0 }] });
  };
  const kill = (tab: ReturnType<typeof table>) => passAll(sendUnledgered(begin(attacking(tab.state)), { type: "DeclareAttackers", enemyId: idsOf(tab, WEAK), attackerIds: [idsOf(tab, ARCHER)] }, tab.ctx), tab.ctx);

  // "Response: After attached hero attacks and destroys an enemy engaged with you, exhaust Sword-sheath and a ready Weapon attached to hero to draw 1 card.":
  // the Brute is engaged with the hero's player: the Response is offered, exhausts both and draws; it is not offered for an enemy engaged with another player or with no ready Weapon.
  lineSpec("505004:A:2", "Sword-sheath: exhausts itself and a ready Weapon to draw 1 card after the hero destroys an enemy engaged with you", (effects) => {
    const tab = sheathed(effects);
    const run = kill(tab);
    const sheath = idsOf(tab, SWORD_SHEATH);
    expect(triggers(run.state, tab)).toContain("505004:response:1");
    const hand = run.state.seats[0]?.hand.length ?? 0;
    const used = sendUnledgered(run, { type: "Trigger", cardId: sheath, effectId: "505004:response:1" }, tab.ctx);
    expect(used.state.cards[sheath]?.exhausted).toBe(true);
    expect(used.state.cards[idsOf(tab, WEAPON)]?.exhausted).toBe(true);
    expect(used.state.seats[0]?.hand.length).toBe(hand + 1);
    // Another player's enemy and a Weapon already exhausted: no Response.
    const other = sheathed(effects, { engagedSeat: 1 });
    expect(triggers(kill(other).state, other)).not.toContain("505004:response:1");
    const bare = sheathed(effects, { weapon: false });
    expect(triggers(kill(bare).state, bare)).not.toContain("505004:response:1");
  });
});

describe("The Gifts of Galadriel (505062:B:1)", () => {
  // "Action: Play ally Galadriel from your hand for no cost. You do not need a resource match.": the Hobbit (spirit) pays nothing for the leadership ally and no hero matches her sphere; another ally in the hand is not offered by the Action.
  lineSpec("505062:B:1", "The Gifts of Galadriel: plays the ally Galadriel from the hand for no cost and with no resource match", (effects) => {
    const tab = table(effects, { heroes: [{ code: HOBBIT, seat: 0 }], allies: [{ code: GIFTS, seat: 0 }], hand: [{ code: GALADRIEL, seat: 0 }, { code: ALLY, seat: 0 }] });
    const gifts = idsOf(tab, GIFTS);
    const flipped = { ...tab, state: updateCard(tab.state, gifts, { face: "B" as const }) };
    const galadriel = idsOf(flipped, GALADRIEL);
    const before = flipped.state.cards[idsOf(flipped, HOBBIT)]?.resources ?? 0;
    expect(triggers(begin(flipped.state).state, flipped)).toContain("505062:action:1");
    const run = trigger(begin(flipped.state), flipped, gifts, "505062:action:1");
    const run2 = run.state.window?.kind === "choose" ? send(run, { type: "Choose", optionId: galadriel }, flipped.ctx) : run;
    expect(run2.state.cards[galadriel]?.zone).toBe("play");
    expect(run2.state.cards[idsOf(flipped, ALLY)]?.zone).toBe("hand");
    expect(run2.state.cards[idsOf(flipped, HOBBIT)]?.resources ?? 0).toBe(before);
  });
});

describe("The Gifts of Galadriel (505062:A:2)", () => {
  // "Setup: Flip this card over.": a deck holding the contract starts with it in play, and the Setup effect (505062:setup:1) shows side B.
  lineSpec("505062:A:2", "The Gifts of Galadriel: the Setup flips the contract to side B", (effects) => {
    const filler = codes("f", 20);
    const cards = new Map([...base.cards, ...filler.map((code) => [code, definePrinted({ code, name: code, type: "event", sphere: "neutral", cost: 0 })] as const)]);
    const dealt = startScenario(
      { seatCount: 1, seed: 3, threatModifier: 0, definition: fixtureDefinition(["stage"]), seats: [{ heroes: [HOBBIT], deck: [GIFTS, ...filler] }], encounterDeck: [], questDeck: ["stage"] },
      { effects, cards },
    );
    const ctx = { effects, cards };
    const started = accepted(dealt, { type: "Keep" }, ctx).state;
    expect(Object.values(started.cards).find((card) => card.code === GIFTS)).toMatchObject({ zone: "play", face: "B" });
  });
});

describe("The Gifts of Galadriel (505062:A:1): a deck of exactly half allies and half attachments", () => {
  const FACT = (typeCode: string): DeckSaveCard => ({ name: typeCode, typeCode, sphereCode: "neutral", deckLimit: null, deckLegal: true, traits: null });
  const facts = (): Map<string, DeckSaveCard> => new Map<string, DeckSaveCard>([["h", FACT("hero")], [GIFTS, FACT("contract")], ["a1", { ...FACT("ally"), name: "A1" }], ["a2", { ...FACT("ally"), name: "A2" }], ["t1", { ...FACT("attachment"), name: "T1" }], ["t2", { ...FACT("attachment"), name: "T2" }], ["e1", { ...FACT("event"), name: "E1" }]]);
  // "Your deck must be exactly half allies and half attachments.": the deck cards (not the hero, not the contract) are allies and attachments in equal numbers, counting copies. No other card is in it (Reading: the whole deck is half and half).
  lineSpec("505062:A:1", "The Gifts of Galadriel: the deck holds as many allies as attachments and no other card", (effects) => {
    const rules = deckRulesOf(effects, [GIFTS]);
    const check = (cards: [string, number][]) => deckSaveRefusal(["h"], [{ code: GIFTS, count: 1 }, ...cards.map(([code, count]) => ({ code, count }))], facts(), [], rules, 1);
    expect(check([["a1", 3], ["a2", 3], ["t1", 3], ["t2", 3]])).toBeNull();
    expect(check([["a1", 3], ["a2", 3], ["t1", 3], ["t2", 2]])?.rule ?? "no refusal").toMatch(/Exactly half ally and half attachment cards \(it has 6 and 5\)/);
    expect(check([["a1", 3], ["t1", 3], ["e1", 1]])?.rule ?? "no refusal").toMatch(/allows only ally and attachment/);
    expect(deckSaveRefusal(["h"], [{ code: "a1", count: 3 }, { code: "t1", count: 2 }, { code: "t2", count: 1 }], facts(), [], [], 1)).toBeNull();
  });
});
