// Rules: rr.response, rr.cancel, rr.damage, rr.step-6-4-3, rr.limits, rr.destroy (data/rules/entries.json).
// The heroes and the Response cards of The Gap of Rohan that answer an attack's damage (303071 Barliman Butterbur, 303073 Harry Goatleaf; A Long-extended Party, fan-made: docs/brief.md, The Gap of Rohan player card readings), written from their
// printed lines (data/printed/player-cards.json). The allies and the Pony are in oaths-of-the-rohirrim-tgor-damage.test.ts. The table kit is test/player-cards/tgor-kit.ts.
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";
import { lineSpec } from "../../../test/harness/line-spec.ts";
import { type Run, type Table, idsOf } from "../../../test/harness/scene.ts";
import { BARLIMAN, BREEHERO, BRUTE, HARRY, PONY, WARDEN, WEAK, firstDefense, offeredLater, table, toDefense, used } from "../../../test/player-cards/tgor-kit.ts";
import { atDefense, endRound, fillers, passAll, sendUnledgered } from "../../../test/harness/player-table.ts";
import { flagged } from "../../rules/core/state.ts";

const handSize = (run: Run, seat = 0): number => run.state.seats[seat]?.hand.length ?? 0;
/** The attack on the table is left undefended, and the hero `heroId` takes it. */
const undefend = (run: Run, tab: Table, heroId: string): Run => sendUnledgered(run, { type: "Undefended", heroId }, tab.ctx);

describe("Barliman Butterbur (303071:A:1)", () => {
  const scene = (extra: { engaged?: string; ally?: boolean } = {}) => ({ heroes: [{ code: BARLIMAN, seat: 0 }, { code: BREEHERO, seat: 0 }], engaged: [{ code: extra.engaged ?? BRUTE, seat: 0 }], playerDeck: fillers("card", 5) });

  // "Response: After Barliman Butterbur takes damage from an undefended attack, draw 1 card.": the Brute's 2 damage lands on Barliman; the Response draws 1 card and is used up with the hit.
  lineSpec("303071:A:1", "Barliman: draws 1 card after an undefended attack damages him", (effects) => {
    const tab = table(effects, scene());
    const barliman = idsOf(tab, BARLIMAN);
    const run = undefend(atDefense(tab), tab, barliman);
    expect(tab.state.cards[barliman]?.damage).toBe(0);
    expect(run.state.cards[barliman]?.damage).toBe(2);
    const { offered } = offeredLater(run, tab);
    expect(offered).toContain("303071:response:1");
    const drawn = used(run, tab, barliman, "303071:response:1");
    expect(handSize(drawn)).toBe(handSize(run) + 1);
  });

  // The damage lands on the other hero: it is not Barliman who took it.
  it("303071:A:1 Barliman: not offered when the attack damages another hero", () => {
    const tab = table(EFFECTS, scene());
    const run = undefend(atDefense(tab), tab, idsOf(tab, BREEHERO));
    expect(run.state.cards[idsOf(tab, BREEHERO)]?.damage).toBe(2);
    expect(offeredLater(run, tab).offered).not.toContain("303071:response:1");
  });

  // A defended attack: Barliman defends and takes damage, but the attack is not undefended.
  it("303071:A:1 Barliman: not offered when the attack was defended", () => {
    const tab = table(EFFECTS, scene());
    const barliman = idsOf(tab, BARLIMAN);
    let run = atDefense(tab);
    run = passAll(sendUnledgered(run, { type: "DeclareDefender", defenderId: barliman }, tab.ctx), tab.ctx);
    expect(run.state.cards[barliman]?.damage).toBe(2);
    expect(offeredLater(run, tab).offered).not.toContain("303071:response:1");
  });

  // Damage reduced to 0 is no damage taken (rr.cancel): a Bree Pony lowers the Weakling's 1 damage to 0, and Barliman is not heard.
  it("303071:A:1 Barliman: not offered when the damage is reduced to 0", () => {
    const tab = table(EFFECTS, { ...scene({ engaged: WEAK }), attached: [{ code: PONY, host: BARLIMAN }] });
    const [barliman, pony] = [idsOf(tab, BARLIMAN), idsOf(tab, PONY)];
    let run = undefend(atDefense(tab), tab, barliman);
    expect(run.state.window?.kind).toBe("response");
    run = used(run, tab, pony, "303075:response:1");
    const later = offeredLater(run, tab);
    expect(run.state.cards[barliman]?.damage).toBe(0);
    expect(later.offered).not.toContain("303071:response:1");
  });

  // The damage destroys Barliman: it is placed, then he is destroyed and out of play, so his Response is not offered (rr.destroy, rr.response).
  it("303071:A:1 Barliman: not offered when the damage destroys him", () => {
    const tab = table(EFFECTS, scene());
    const barliman = idsOf(tab, BARLIMAN);
    const hurt = { ...tab.state, cards: { ...tab.state.cards, [barliman]: { ...tab.state.cards[barliman]!, damage: 4 } } };
    const run = undefend(atDefense({ ...tab, state: hurt }, hurt), tab, barliman);
    expect(run.state.cards[barliman]?.zone).not.toBe("heroes");
    expect(handSize(run)).toBe(handSize(atDefense(tab)));
    expect(offeredLater(run, tab).offered).not.toContain("303071:response:1");
  });
});

describe("Harry Goatleaf (303073:A:1)", () => {
  const scene = (engaged: readonly string[] = [BRUTE]) => ({ heroes: [{ code: HARRY, seat: 0 }, { code: BREEHERO, seat: 0 }, { code: WARDEN, seat: 0 }], engaged: engaged.map((code) => ({ code, seat: 0 })), playerDeck: fillers("card", 5) });
  const cover = (run: Run, tab: Table) => used(run, tab, idsOf(tab, HARRY), "303073:response:1");

  // "Response: Cancel 1 point of combat damage just dealt to a hero you control.": the Brute's 2 damage on the Bree hero becomes 1.
  lineSpec("303073:A:1", "Harry: cancels 1 point of the combat damage dealt to a hero", (effects) => {
    const tab = table(effects, scene());
    const hero = idsOf(tab, BREEHERO);
    const run = undefend(atDefense(tab), tab, hero);
    expect(run.state.window?.kind).toBe("response");
    const done = cover(run, tab);
    expect(done.state.cards[hero]?.damage).toBe(1);
  });

  // The hero may be Harry himself.
  it("303073:A:1 Harry: protects himself", () => {
    const tab = table(EFFECTS, scene());
    const harry = idsOf(tab, HARRY);
    const done = cover(undefend(atDefense(tab), tab, harry), tab);
    expect(done.state.cards[harry]?.damage).toBe(1);
  });

  // A defended attack's damage is combat damage as well.
  it("303073:A:1 Harry: cancels the damage of a defended attack", () => {
    const tab = table(EFFECTS, scene());
    const warden = idsOf(tab, WARDEN);
    const run = passAll(sendUnledgered(atDefense(tab), { type: "DeclareDefender", defenderId: warden }, tab.ctx), tab.ctx);
    expect(run.state.window?.kind).toBe("response");
    expect(cover(run, tab).state.cards[warden]?.damage).toBe(0);
  });

  // A hit of 1 is canceled in full: the hero takes no damage (a Weakling attacks with 1).
  it("303073:A:1 Harry: damage of 1 is canceled to 0", () => {
    const tab = table(EFFECTS, scene([WEAK]));
    const hero = idsOf(tab, BREEHERO);
    const done = cover(undefend(atDefense(tab), tab, hero), tab);
    expect(done.state.cards[hero]?.damage).toBe(0);
  });

  // "Limit once per round per hero": the second hit on the same hero is not offered, a hit on another hero is.
  it("303073:A:1 Harry: a second hit on the same hero in the round is not covered again, another hero is", () => {
    const tab = table(EFFECTS, scene([BRUTE, BRUTE, BRUTE]));
    const [bree, warden] = [idsOf(tab, BREEHERO), idsOf(tab, WARDEN)];
    let run = cover(undefend(firstDefense(tab), tab, bree), tab);
    run = toDefense(run, tab);
    run = undefend(run, tab, bree);
    expect(run.state.cards[bree]?.damage).toBe(3);
    const second = offeredLater(run, tab);
    expect(second.offered).not.toContain("303073:response:1");
    run = undefend(toDefense(second.run, tab), tab, warden);
    expect(offeredLater(run, tab).offered).toContain("303073:response:1");
  });
  // "Limit once per round per hero": the cover is held by the hero until the end of the round. Just before the round ends the hero still holds it, just after the new round has begun it holds none.
  it("303073:A:1 Harry: the hero's cover lapses with the round", () => {
    const tab = table(EFFECTS, scene());
    const hero = idsOf(tab, BREEHERO);
    const done = cover(undefend(atDefense(tab), tab, hero), tab);
    expect(flagged(done.state, hero, "goatleafCover")).toBe(true);
    const next = endRound(done.state, tab);
    expect(next.state.round).toBeGreaterThan(done.state.round);
    expect(flagged(next.state, hero, "goatleafCover")).toBe(false);
  });
});
