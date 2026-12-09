// Rules: rr.response, rr.cancel, rr.shadow-effects, rr.damage, rr.limits (data/rules/entries.json).
// Bree-land Protector (303080) and A Stout Heart (303081) of The Gap of Rohan (A Long-extended Party, fan-made: docs/brief.md, The Gap of Rohan player card readings), written from their printed lines
// (data/printed/player-cards.json). The encounter deck holds the Boost (+3 Attack) and the Sting (1 damage to the hero an undefended attack hits) as the shadow cards. The table kit is test/player-cards/tgor-kit.ts.
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";
import { lineSpec } from "../../../test/harness/line-spec.ts";
import { type Run, type Table, idsOf } from "../../../test/harness/scene.ts";
import { BOOST, BREEHERO, BRUTE, CARD, HARRY, PONY, PROTECTOR, STADDLER, STING, STOUT, WARDEN, WEARY, WEAK, offeredLater, paymentsOf, table, used } from "../../../test/player-cards/tgor-kit.ts";
import { atDefense, exhausted, fillers, passAll, sendUnledgered, triggers } from "../../../test/harness/player-table.ts";

const undefend = (run: Run, tab: Table, heroId: string): Run => sendUnledgered(run, { type: "Undefended", heroId }, tab.ctx);
const defend = (run: Run, tab: Table, defenderId: string): Run => sendUnledgered(run, { type: "DeclareDefender", defenderId }, tab.ctx);
const damageOf = (run: Run, id: string): number => run.state.cards[id]?.damage ?? 0;
const answered = (run: Run, tab: Table, optionId: string): Run => sendUnledgered(run, { type: "Choose", optionId }, tab.ctx);
const zoneOf = (run: Run, id: string): string => run.state.cards[id]?.zone ?? "";

describe("Bree-land Protector (303080:A:2)", () => {
  const scene = (deck: readonly string[], engaged: string = BRUTE) => ({ heroes: [{ code: BREEHERO, seat: 0 }, { code: WARDEN, seat: 0 }], allies: [{ code: PROTECTOR, seat: 0 }], engaged: [{ code: engaged, seat: 0 }], deck, playerDeck: fillers("card", 3) });

  // "Response: Exhaust Bree-land Protector to cancel a shadow effect just triggered during an attack and deal the attacking enemy another shadow card.": the Boost (+3 Attack) is canceled, the Sting (+1 Attack) is dealt and resolves at once: the Brute attacks with 3.
  lineSpec("303080:A:2", "Protector: cancels the shadow effect and deals another shadow card, resolved at once", (effects) => {
    const tab = table(effects, scene([BOOST, STING, BOOST]));
    const [bree, protector] = [idsOf(tab, BREEHERO), idsOf(tab, PROTECTOR)];
    let run = undefend(atDefense(tab), tab, bree);
    expect(triggers(run.state, tab)).toContain("303080:response:1");
    run = used(run, tab, protector, "303080:response:1");
    run = passAll(run, tab.ctx, { responses: true });
    expect(damageOf(run, bree)).toBe(3);
    expect(run.state.cards[protector]?.exhausted).toBe(true);
  });

  // Without the cancel the Boost gives +3 Attack: 5 damage on the hero (the check for the line above: the Response changes the number).
  it("303080:A:2 Protector: a shadow effect nobody cancels resolves", () => {
    const tab = table(EFFECTS, scene([BOOST, STING, BOOST]));
    const bree = idsOf(tab, BREEHERO);
    const run = passAll(undefend(atDefense(tab), tab, bree), tab.ctx, { responses: true });
    expect(damageOf(run, bree)).toBe(5);
  });

  // An exhausted Protector cannot pay the cost.
  it("303080:A:2 Protector: not offered while it is exhausted", () => {
    const tab = table(EFFECTS, scene([BOOST, STING, BOOST]));
    const tired = exhausted(tab, idsOf(tab, PROTECTOR));
    const run = undefend(atDefense(tired, tired.state), tired, idsOf(tab, BREEHERO));
    expect(triggers(run.state, tired)).not.toContain("303080:response:1");
  });

  // "If this attack deals no damage, return Bree-land Protector to its owner's hand after the attack.": the Weakling's 1 Attack, 3 more from the new Boost, is defended by the Warden (Defense 1) after the first shadow card (a Boost) is canceled and
  // a card with no shadow effect is dealt: 1 Attack against 1 Defense deals nothing, and the Protector goes back to the hand.
  it("303080:A:2 Protector: returns to hand when the attack deals no damage", () => {
    const tab = table(EFFECTS, scene([BOOST, CARD, BOOST], WEAK));
    const [warden, protector] = [idsOf(tab, WARDEN), idsOf(tab, PROTECTOR)];
    let run = defend(atDefense(tab), tab, warden);
    run = used(run, tab, protector, "303080:response:1");
    run = passAll(run, tab.ctx, { responses: true });
    expect(damageOf(run, warden)).toBe(0);
    expect(zoneOf(run, protector)).toBe("hand");
  });

  // The attack deals damage (the new card is a Boost): the Protector stays in play, exhausted.
  it("303080:A:2 Protector: stays in play when the attack deals damage", () => {
    const tab = table(EFFECTS, scene([BOOST, STING, BOOST], WEAK));
    const [bree, protector] = [idsOf(tab, BREEHERO), idsOf(tab, PROTECTOR)];
    let run = undefend(atDefense(tab), tab, bree);
    run = used(run, tab, protector, "303080:response:1");
    run = passAll(run, tab.ctx, { responses: true });
    expect(damageOf(run, bree)).toBeGreaterThan(0);
    expect(zoneOf(run, protector)).toBe("play");
  });

  // "deals no damage" is the combat damage of the attack: the shadow card's own damage (Weary Lands deals 1 damage to the defender) is not counted, so an attack that deals none still returns the Protector.
  it("303080:A:2 Protector: damage from a shadow effect does not count", () => {
    const tab = table(EFFECTS, scene([BOOST, WEARY, BOOST], WEAK));
    const [warden, protector] = [idsOf(tab, WARDEN), idsOf(tab, PROTECTOR)];
    let run = defend(atDefense(tab), tab, warden);
    run = used(run, tab, protector, "303080:response:1");
    run = passAll(run, tab.ctx, { responses: true });
    expect(damageOf(run, warden)).toBe(1);
    expect(zoneOf(run, protector)).toBe("hand");
  });
});

describe("A Stout Heart (303081:A:1)", () => {
  const scene = (extra: object = {}) => ({ heroes: [{ code: BREEHERO, seat: 0 }, { code: WARDEN, seat: 0 }], hand: [{ code: STOUT, seat: 0 }], engaged: [{ code: BRUTE, seat: 0 }], deck: [BOOST, BOOST], playerDeck: fillers("card", 3), ...extra });
  const cast = (run: Run, tab: Table): Run => used(run, tab, idsOf(tab, STOUT), "303081:response:1", paymentsOf(run, tab, idsOf(tab, STOUT)));
  const threatOf = (run: Run, seat = 0): number => run.state.seats[seat]?.threat ?? 0;

  // "Response: Cancel a shadow effect just triggered during an undefended attack. After this attack damages a single hero, the controller of that hero may spend 1 resource from its pool to reduce their threat by 3.":
  // the Boost is canceled (the Brute deals 2), and the hero pays 1 resource for 3 less threat.
  lineSpec("303081:A:1", "Stout Heart: cancels the shadow effect, then the hero may spend 1 resource to lower threat by 3", (effects) => {
    const tab = table(effects, scene());
    const bree = idsOf(tab, BREEHERO);
    const before = tab.state.seats[0]?.threat ?? 0;
    const poolBefore = tab.state.cards[bree]?.resources ?? 0;
    let run = cast(undefend(atDefense(tab), tab, bree), tab);
    run = passAll(run, tab.ctx, { responses: true });
    expect(damageOf(run, bree)).toBe(2);
    expect(run.state.window?.kind).toBe("choose");
    run = answered(run, tab, "spend");
    expect(threatOf(run)).toBe(before - 3);
    expect(run.state.cards[bree]?.resources).toBe(poolBefore - 1);
  });

  // "may": the player declines and keeps the resource and the threat.
  it("303081:A:1 Stout Heart: the player may decline", () => {
    const tab = table(EFFECTS, scene());
    const bree = idsOf(tab, BREEHERO);
    let run = cast(undefend(atDefense(tab), tab, bree), tab);
    run = answered(passAll(run, tab.ctx, { responses: true }), tab, "decline");
    expect(threatOf(run)).toBe(tab.state.seats[0]?.threat);
    expect(run.state.cards[bree]?.resources).toBe(tab.state.cards[bree]?.resources);
  });

  // "from its pool": the damaged hero holds no resource, so the spending is not offered.
  it("303081:A:1 Stout Heart: no spending when the damaged hero has an empty pool", () => {
    const tab = table(EFFECTS, scene(), 0);
    const bree = idsOf(tab, BREEHERO);
    const run = passAll(cast(undefend(atDefense(tab), tab, bree), tab), tab.ctx, { responses: true });
    expect(damageOf(run, bree)).toBe(2);
    expect(run.state.window?.kind).not.toBe("choose");
  });

  // Only an undefended attack: with a defender it is not offered.
  it("303081:A:1 Stout Heart: not offered when the attack is defended", () => {
    const tab = table(EFFECTS, scene());
    const run = defend(atDefense(tab), tab, idsOf(tab, WARDEN));
    expect(offeredLater(run, tab).offered).not.toContain("303081:response:1");
  });

  // Two players: the Stout Heart of seat 0 cancels the shadow effect of an attack on seat 1's hero. The defending player (seat 1) is asked, and the hero seat 1 controls pays, and seat 1's threat falls.
  it("303081:A:1 Stout Heart: the defending player answers for the hero it controls", () => {
    const tab = table(EFFECTS, scene({ seats: 2, heroes: [{ code: BREEHERO, seat: 0 }, { code: WARDEN, seat: 1 }], engaged: [{ code: BRUTE, seat: 1 }] }));
    const [bree, warden] = [idsOf(tab, BREEHERO), idsOf(tab, WARDEN)];
    let run = cast(undefend(atDefense(tab), tab, warden), tab);
    run = passAll(run, tab.ctx, { responses: true });
    expect(run.state.window?.kind).toBe("choose");
    expect(run.state.activeSeat).toBe(1);
    run = answered(run, tab, "spend");
    expect(threatOf(run, 1)).toBe((tab.state.seats[1]?.threat ?? 0) - 3);
    expect(threatOf(run, 0)).toBe(tab.state.seats[0]?.threat);
    expect(run.state.cards[warden]?.resources).toBe((tab.state.cards[warden]?.resources ?? 0) - 1);
    expect(run.state.cards[bree]?.resources).toBe(tab.state.cards[bree]?.resources);
  });
  // "After this attack damages a single hero" is a delayed effect (rr.delayed-effects): it resolves right after the damage lands, before the Responses to that damage. Scheming Staddler hears the same damage: its Response waits until the choice is answered.
  it("303081:A:1 Stout Heart: the choice comes before the Responses to the same damage", () => {
    const tab = table(EFFECTS, scene({ allies: [{ code: STADDLER, seat: 0 }] }));
    const bree = idsOf(tab, BREEHERO);
    let run = cast(undefend(atDefense(tab), tab, bree), tab);
    run = passAll(run, tab.ctx, { responses: true });
    expect(damageOf(run, bree)).toBe(2);
    expect(run.state.window?.kind).toBe("choose");
    expect(triggers(run.state, tab)).not.toContain("303079:response:1");
    expect(run.state.pendingAttack).not.toBeNull();
    run = answered(run, tab, "spend");
    expect(offeredLater(run, tab).offered).toContain("303079:response:1");
    expect(threatOf(run)).toBe((tab.state.seats[0]?.threat ?? 0) - 3);
  });
  // "After this attack damages a single hero": the attack must have damaged it when the choice opens. A Response to the damage (Bree Pony: cancel 1 of it) that leaves none means no hero was damaged: the spending is not offered and the threat stays.
  it("303081:A:1 Stout Heart: the Pony cancels all the damage, so nothing is offered and the threat stays", () => {
    const tab = table(EFFECTS, scene({ engaged: [{ code: WEAK, seat: 0 }], attached: [{ code: PONY, host: BREEHERO }] }));
    const bree = idsOf(tab, BREEHERO);
    let run = cast(undefend(atDefense(tab), tab, bree), tab);
    expect(damageOf(run, bree)).toBe(1);
    run = used(run, tab, idsOf(tab, PONY), "303075:response:1");
    run = passAll(run, tab.ctx, { responses: true });
    expect([damageOf(run, bree), run.state.window?.kind === "choose", threatOf(run), run.state.cards[bree]?.resources]).toEqual([0, false, tab.state.seats[0]?.threat, tab.state.cards[bree]?.resources]);
  });

  it("303081:A:1 Stout Heart: Harry cancels all the damage, so nothing is offered; a canceled part leaves the rest, and the choice is offered", () => {
    const harry = { heroes: [{ code: HARRY, seat: 0 }, { code: BREEHERO, seat: 0 }] };
    const weak = table(EFFECTS, scene({ ...harry, engaged: [{ code: WEAK, seat: 0 }] }));
    const bree = idsOf(weak, BREEHERO);
    let run = cast(undefend(atDefense(weak), weak, bree), weak);
    run = used(run, weak, idsOf(weak, HARRY), "303073:response:1");
    run = passAll(run, weak.ctx, { responses: true });
    expect([damageOf(run, bree), run.state.window?.kind === "choose", threatOf(run)]).toEqual([0, false, weak.state.seats[0]?.threat]);
    // The Brute deals 2: Harry cancels 1, 1 is dealt, and the hero may spend.
    const brute = table(EFFECTS, scene(harry));
    const hit = idsOf(brute, BREEHERO);
    let rest = cast(undefend(atDefense(brute), brute, hit), brute);
    rest = passAll(used(rest, brute, idsOf(brute, HARRY), "303073:response:1"), brute.ctx, { responses: true });
    expect([damageOf(rest, hit), rest.state.window?.kind]).toEqual([1, "choose"]);
    rest = answered(rest, brute, "spend");
    expect(threatOf(rest)).toBe((brute.state.seats[0]?.threat ?? 0) - 3);
  });
  // rr.cancel: once the shadow effect is canceled no further ability may be initiated in reference to it.
  it("303081:A:1 Stout Heart: a second copy is not offered once the first has canceled the shadow effect", () => {
    const tab = table(EFFECTS, scene({ hand: [{ code: STOUT, seat: 0 }, { code: STOUT, seat: 0 }] }), 8);
    const bree = idsOf(tab, BREEHERO);
    const first = idsOf(tab, STOUT);
    const run = undefend(atDefense(tab), tab, bree);
    expect(triggers(run.state, tab)).toContain("303081:response:1");
    const cancelled = used(run, tab, first, "303081:response:1", paymentsOf(run, tab, first));
    expect(triggers(cancelled.state, tab)).not.toContain("303081:response:1");
    expect(offeredLater(cancelled, tab).offered).not.toContain("303081:response:1");
  });

  it("303080:A:2 Bree-land Protector: is not offered after A Stout Heart has canceled the shadow effect", () => {
    const tab = table(EFFECTS, scene({ allies: [{ code: PROTECTOR, seat: 0 }] }), 8);
    const bree = idsOf(tab, BREEHERO);
    const run = undefend(atDefense(tab), tab, bree);
    expect(triggers(run.state, tab)).toContain("303080:response:1");
    const cancelled = cast(run, tab);
    expect(offeredLater(cancelled, tab).offered).not.toContain("303080:response:1");
  });
});
