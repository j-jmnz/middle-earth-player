// Rules: rr.response, rr.cancel, rr.damage, rr.limits, rr.restricted, rr.ready (data/rules/entries.json).
// The Bree Pony (303075), Scheming Staddler (303079) and Archet Alekeeper (303083) of The Gap of Rohan (A Long-extended Party, fan-made: docs/brief.md, The Gap of Rohan player card readings), written from their printed lines
// (data/printed/player-cards.json). The heroes that answer a hit are in oaths-of-the-rohirrim-tgor.test.ts. The table kit is test/player-cards/tgor-kit.ts.
import { describe, expect, it } from "vitest";

import { legalIntents } from "../../rules/engine/reduce.ts";
import { EFFECTS } from "../../effects/index.ts";
import { lineSpec } from "../../../test/harness/line-spec.ts";
import { type Run, type Table, idsOf } from "../../../test/harness/scene.ts";
import { drive } from "../../../test/harness/scene-kit.ts";
import { ARCHET, BARLIMAN, BARLIMAN_ALLY, BREEHERO, BRUTE, HOBBIT, PONY, STADDLER, WARDEN, WEAK, firstDefense, offeredLater, table, toDefense, used } from "../../../test/player-cards/tgor-kit.ts";
import { atDefense, attach, exhausted, fillers, hosts, passAll, sendUnledgered, stat, triggers } from "../../../test/harness/player-table.ts";

const undefend = (run: Run, tab: Table, heroId: string): Run => sendUnledgered(run, { type: "Undefended", heroId }, tab.ctx);
const damageOf = (run: Run, id: string): number => run.state.cards[id]?.damage ?? 0;

describe("Bree Pony (303075)", () => {
  const scene = (engaged: string = BRUTE) => ({ heroes: [{ code: BREEHERO, seat: 0 }, { code: WARDEN, seat: 0 }], attached: [{ code: PONY, host: BREEHERO }], engaged: [{ code: engaged, seat: 0 }], playerDeck: fillers("card", 3) });

  // "Attach to a Bree or Hobbit character.": a Bree hero and a Hobbit hero of any seat are hosts; a Dúnedain hero is not.
  lineSpec("303075:A:1", "Bree Pony: attaches to a Bree or Hobbit character, any player's", (effects) => {
    const tab = table(effects, { seats: 2, heroes: [{ code: BREEHERO, seat: 0 }, { code: WARDEN, seat: 0 }, { code: HOBBIT, seat: 1 }], hand: [{ code: PONY, seat: 0 }] });
    const pony = idsOf(tab, PONY);
    expect(hosts(tab, pony)).toEqual([idsOf(tab, BREEHERO), idsOf(tab, HOBBIT)].sort());
  });

  // "Attached character gets +1 hit point": a card that is not a character (an enemy that carries the Pony) gets nothing; the hero does.
  it("303075:A:2 Bree Pony: gives no hit point to a host that is not a character", () => {
    const tab = table(EFFECTS, { ...scene(), attached: [{ code: PONY, host: BRUTE }] });
    const brute = idsOf(tab, BRUTE);
    expect(stat(tab.state, tab, brute, "hitPoints")).toBe(9);
    const hero = table(EFFECTS, scene());
    expect(stat(hero.state, hero, idsOf(hero, BREEHERO), "hitPoints")).toBe(4);
  });

  // "Response: When attached character takes damage from an undefended attack, exhaust Bree Pony to cancel 1 of that damage.": the Brute's 2 damage becomes 1, and the Pony is exhausted.
  lineSpec("303075:A:3", "Bree Pony: exhausts to cancel 1 damage of an undefended attack", (effects) => {
    const tab = table(effects, scene());
    const [bree, pony] = [idsOf(tab, BREEHERO), idsOf(tab, PONY)];
    const run = undefend(atDefense(tab), tab, bree);
    const done = used(run, tab, pony, "303075:response:1");
    expect(damageOf(done, bree)).toBe(1);
    expect(done.state.cards[pony]?.exhausted).toBe(true);
  });

  // The Pony answers only for its own host.
  it("303075:A:3 Bree Pony: not offered when the damage lands on another character", () => {
    const tab = table(EFFECTS, scene());
    const run = undefend(atDefense(tab), tab, idsOf(tab, WARDEN));
    expect(offeredLater(run, tab).offered).not.toContain("303075:response:1");
  });

  // A defended attack is not an undefended attack.
  it("303075:A:3 Bree Pony: not offered when the attack was defended", () => {
    const tab = table(EFFECTS, scene());
    const bree = idsOf(tab, BREEHERO);
    const run = passAll(sendUnledgered(atDefense(tab), { type: "DeclareDefender", defenderId: bree }, tab.ctx), tab.ctx);
    expect(damageOf(run, bree)).toBe(1);
    expect(offeredLater(run, tab).offered).not.toContain("303075:response:1");
  });

  // The cost is exhausting the Pony: an exhausted Pony cannot answer.
  it("303075:A:3 Bree Pony: not offered while the Pony is exhausted", () => {
    const tab = table(EFFECTS, scene());
    const tired = exhausted(tab, idsOf(tab, PONY));
    const run = undefend(atDefense(tired, tired.state), tired, idsOf(tab, BREEHERO));
    expect(offeredLater(run, tired).offered).not.toContain("303075:response:1");
  });

  // alep.faq-303075: an ally like Barliman Butterbur is one more target for undefended damage, so the damage it takes is from an undefended attack.
  it("303075:A:3 alep.faq-303075: Bree Pony on the ally Barliman answers the undefended damage he takes", () => {
    const start = table(EFFECTS, { heroes: [{ code: HOBBIT, seat: 0 }], allies: [{ code: BARLIMAN_ALLY, seat: 0 }, { code: PONY, seat: 0 }], engaged: [{ code: BRUTE, seat: 0 }], playerDeck: fillers("card", 3) });
    const [ally, pony] = [idsOf(start, BARLIMAN_ALLY), idsOf(start, PONY)];
    const tab = attach(start, [[pony, ally]]);
    const run = undefend(atDefense(tab), tab, ally);
    const done = used(run, tab, pony, "303075:response:1");
    expect(damageOf(done, ally)).toBe(1);
  });

  // alep.faq-303075: damage cancellation resolves before the damage is dealt, so a hit canceled to 0 does not let the hero Barliman draw.
  it("303075:A:3 alep.faq-303075: a hit the Pony cancels to 0 does not offer the hero Barliman's draw", () => {
    const tab = table(EFFECTS, { heroes: [{ code: BARLIMAN, seat: 0 }], attached: [{ code: PONY, host: BARLIMAN }], engaged: [{ code: WEAK, seat: 0 }], playerDeck: fillers("card", 3) });
    const [barliman, pony] = [idsOf(tab, BARLIMAN), idsOf(tab, PONY)];
    const done = used(undefend(atDefense(tab), tab, barliman), tab, pony, "303075:response:1");
    expect(damageOf(done, barliman)).toBe(0);
    expect(offeredLater(done, tab).offered).not.toContain("303071:response:1");
  });

  // 1 damage canceled by 1 leaves 0: the hero takes none.
  it("303075:A:3 Bree Pony: a hit of 1 is canceled to 0", () => {
    const tab = table(EFFECTS, scene(WEAK));
    const [bree, pony] = [idsOf(tab, BREEHERO), idsOf(tab, PONY)];
    const done = used(undefend(atDefense(tab), tab, bree), tab, pony, "303075:response:1");
    expect(damageOf(done, bree)).toBe(0);
  });

  // "Attached character gets +1 hit point." (copied line 22115:A:2).
  lineSpec("303075:A:2", "Bree Pony: the attached character gets +1 hit point", (effects) => {
    const tab = table(effects, scene());
    const bree = idsOf(tab, BREEHERO);
    expect(stat(tab.state, tab, bree, "hitPoints")).toBe(4);
  });

  // The Pony is on a hero of another player's: that hero's own Pony answers (the seat of the hero, not of the card).
  it("303075:A:3 Bree Pony: the Pony of a hero answers for a hit on that hero", () => {
    const tab = table(EFFECTS, { seats: 2, heroes: [{ code: BREEHERO, seat: 0 }, { code: HOBBIT, seat: 1 }], attached: [{ code: PONY, host: HOBBIT }], engaged: [{ code: BRUTE, seat: 1 }], playerDeck: fillers("card", 3) });
    const hobbit = idsOf(tab, HOBBIT);
    const run = undefend(atDefense(tab), tab, hobbit);
    expect(offeredLater(run, tab).offered).toContain("303075:response:1");
  });

  // Two Ponies on one character (the publisher's answer): both are offered, and both may cancel 1.
  it("303075:A:1 Bree Pony: two Ponies on one hero cancel 2 damage together", () => {
    const tab = table(EFFECTS, { ...scene(), attached: [{ code: PONY, host: BREEHERO }, { code: PONY, host: BREEHERO }] });
    const bree = idsOf(tab, BREEHERO);
    const [first, second] = tab.ids[PONY] ?? [];
    let run = undefend(atDefense(tab), tab, bree);
    run = used(run, tab, first ?? "", "303075:response:1");
    run = used(run, tab, second ?? "", "303075:response:1");
    expect(damageOf(run, bree)).toBe(0);
  });
});

describe("Scheming Staddler (303079:A:1)", () => {
  const scene = (extra: { second?: boolean } = {}) => ({ heroes: [{ code: BREEHERO, seat: 0 }, { code: WARDEN, seat: 0 }], allies: [{ code: STADDLER, seat: 0 }, ...(extra.second ? [{ code: STADDLER, seat: 0 }] : [])], engaged: [{ code: BRUTE, seat: 0 }], playerDeck: fillers("card", 3) });
  const enemyOf = (tab: Table): string => idsOf(tab, BRUTE);

  // "Response: After a hero you control takes damage from an undefended attack, deal 1 damage to the attacking enemy. (Limit once per phase.)": the Brute takes 1.
  lineSpec("303079:A:1", "Staddler: deals 1 damage to the attacker after an undefended attack", (effects) => {
    const tab = table(effects, scene());
    const run = undefend(atDefense(tab), tab, idsOf(tab, BREEHERO));
    expect(offeredLater(run, tab).offered).toContain("303079:response:1");
    const done = used(run, tab, idsOf(tab, STADDLER), "303079:response:1");
    expect(damageOf(done, enemyOf(tab))).toBe(1);
  });

  // The limit is for each Staddler: the second copy answers the same hit, and one copy answers once a phase.
  it("303079:A:1 Staddler: each copy answers once a phase", () => {
    const tab = table(EFFECTS, scene({ second: true }));
    const [a, b] = tab.ids[STADDLER] ?? [];
    let run = undefend(atDefense(tab), tab, idsOf(tab, BREEHERO));
    run = used(run, tab, a ?? "", "303079:response:1");
    expect(triggers(run.state, tab)).toContain("303079:response:1");
    run = used(run, tab, b ?? "", "303079:response:1");
    expect(damageOf(run, enemyOf(tab))).toBe(2);
    expect(offeredLater(run, tab).offered).not.toContain("303079:response:1");
  });

  // "(Limit once per phase.)": a second undefended hit in the same combat phase is not answered, and the limit is back with the next round's combat phase.
  it("303079:A:1 Staddler: the limit holds for the phase and returns with the next one", () => {
    const tab = table(EFFECTS, { ...scene(), engaged: [{ code: WEAK, seat: 0 }, { code: WEAK, seat: 0 }] });
    const bree = idsOf(tab, BREEHERO);
    let run = used(undefend(firstDefense(tab), tab, bree), tab, idsOf(tab, STADDLER), "303079:response:1");
    const phase = run.state.phase;
    run = undefend(toDefense(run, tab), tab, bree);
    expect([run.state.phase, offeredLater(run, tab).offered]).toEqual([phase, []]);
    const before = offeredLater(run, tab).run;
    const later = drive(tab, before, (state) => state.round > run.state.round && state.window?.kind === "defense");
    expect(later.state.window?.kind).toBe("defense");
    expect(offeredLater(undefend(later, tab, bree), tab).offered).toContain("303079:response:1");
  });

  // A defended attack does not count.
  it("303079:A:1 Staddler: not offered when the attack was defended", () => {
    const tab = table(EFFECTS, scene());
    const run = passAll(sendUnledgered(atDefense(tab), { type: "DeclareDefender", defenderId: idsOf(tab, WARDEN) }, tab.ctx), tab.ctx);
    expect(offeredLater(run, tab).offered).not.toContain("303079:response:1");
  });

  // "a hero you control": a hero of another player is not the Staddler's own.
  it("303079:A:1 Staddler: not offered for a hero another player controls", () => {
    const tab = table(EFFECTS, { seats: 2, heroes: [{ code: BREEHERO, seat: 0 }, { code: WARDEN, seat: 1 }], allies: [{ code: STADDLER, seat: 0 }], engaged: [{ code: BRUTE, seat: 1 }], playerDeck: fillers("card", 3) });
    const run = undefend(atDefense(tab), tab, idsOf(tab, WARDEN));
    expect(damageOf(run, idsOf(tab, WARDEN))).toBe(2);
    expect(offeredLater(run, tab).offered).not.toContain("303079:response:1");
  });

  // The second hit of the phase: the Staddler is used up until the next phase.
  it("303079:A:1 Staddler: a second hit in the same phase is not answered again", () => {
    const tab = table(EFFECTS, { ...scene(), engaged: [{ code: WEAK, seat: 0 }, { code: WEAK, seat: 0 }] });
    const bree = idsOf(tab, BREEHERO);
    let run = used(undefend(firstDefense(tab), tab, bree), tab, idsOf(tab, STADDLER), "303079:response:1");
    run = undefend(toDefense(run, tab), tab, bree);
    expect(offeredLater(run, tab).offered).not.toContain("303079:response:1");
  });
});

describe("Archet Alekeeper (303083:A:2)", () => {
  const scene = (second = false) => ({ heroes: [{ code: BREEHERO, seat: 0 }, { code: WARDEN, seat: 0 }], allies: [{ code: ARCHET, seat: 0 }, ...(second ? [{ code: ARCHET, seat: 0 }] : [])], engaged: [{ code: BRUTE, seat: 0 }], playerDeck: fillers("card", 3) });
  const tired = (tab: Table): Table => exhausted(tab, ...(tab.ids[ARCHET] ?? []));

  // "Response: After a hero you control takes damage from an undefended attack, ready Archet Alekeeper and he gets +1 Attack until the end of the phase.": exhausted Archet readies.
  lineSpec("303083:A:2", "Archet: readies and gets +1 Attack after an undefended attack", (effects) => {
    const tab = tired(table(effects, scene()));
    const archet = idsOf(tab, ARCHET);
    const run = undefend(atDefense(tab, tab.state), tab, idsOf(tab, BREEHERO));
    expect(tab.state.cards[archet]?.exhausted).toBe(true);
    const done = used(run, tab, archet, "303083:response:1");
    expect(done.state.cards[archet]?.exhausted).toBe(false);
    expect(stat(done.state, tab, archet, "attack")).toBe(stat(tab.state, tab, archet, "attack") + 1);
  });

  // "Until the end of the phase": the bonus holds through the phase and is gone when the phase ends.
  it("303083:A:2 Archet: the +1 Attack ends with the combat phase", () => {
    const tab = table(EFFECTS, scene());
    const archet = idsOf(tab, ARCHET);
    let run = used(undefend(atDefense(tab), tab, idsOf(tab, BREEHERO)), tab, archet, "303083:response:1");
    const printedAttack = stat(tab.state, tab, archet, "attack");
    expect(stat(run.state, tab, archet, "attack")).toBe(printedAttack + 1);
    const phase = run.state.phase;
    // The windows are passed one by one (no attack is declared) until the phase changes; the bonus holds at every step before.
    for (let guard = 0; guard < 40 && run.state.phase === phase; guard += 1) {
      expect(stat(run.state, tab, archet, "attack")).toBe(printedAttack + 1);
      const intent = legalIntents(run.state, tab.ctx).find((one) => one.type === "Pass" || one.type === "DeclineEngage" || one.type === "DeclineAttack");
      if (!intent) throw new Error(`no way on from ${run.state.window?.kind}: ${legalIntents(run.state, tab.ctx).map((one) => one.type).join(", ")}`);
      run = sendUnledgered(run, intent, tab.ctx);
    }
    expect(run.state.phase).not.toBe(phase);
    expect(stat(run.state, tab, archet, "attack")).toBe(printedAttack);
  });

  // A ready Archet readies nothing, and the +1 Attack still comes.
  it("303083:A:2 Archet: a ready Archet still gets +1 Attack", () => {
    const tab = table(EFFECTS, scene());
    const archet = idsOf(tab, ARCHET);
    const run = used(undefend(atDefense(tab), tab, idsOf(tab, BREEHERO)), tab, archet, "303083:response:1");
    expect(stat(run.state, tab, archet, "attack")).toBe(stat(tab.state, tab, archet, "attack") + 1);
  });

  // The bonuses stack: a second hit in the phase gives another +1.
  it("303083:A:2 Archet: the bonuses of two hits stack", () => {
    const tab = table(EFFECTS, { ...scene(), engaged: [{ code: BRUTE, seat: 0 }, { code: BRUTE, seat: 0 }] });
    const [archet, bree] = [idsOf(tab, ARCHET), idsOf(tab, BREEHERO)];
    let run = used(undefend(firstDefense(tab), tab, bree), tab, archet, "303083:response:1");
    run = used(undefend(toDefense(run, tab), tab, bree), tab, archet, "303083:response:1");
    expect(stat(run.state, tab, archet, "attack")).toBe(stat(tab.state, tab, archet, "attack") + 2);
  });

  // A defended attack does not count.
  it("303083:A:2 Archet: not offered when the attack was defended", () => {
    const tab = table(EFFECTS, scene());
    const run = passAll(sendUnledgered(atDefense(tab), { type: "DeclareDefender", defenderId: idsOf(tab, WARDEN) }, tab.ctx), tab.ctx);
    expect(offeredLater(run, tab).offered).not.toContain("303083:response:1");
  });

  // "a hero you control": another player's hero does not count.
  it("303083:A:2 Archet: not offered for a hero another player controls", () => {
    const tab = table(EFFECTS, { seats: 2, heroes: [{ code: BREEHERO, seat: 0 }, { code: WARDEN, seat: 1 }], allies: [{ code: ARCHET, seat: 0 }], engaged: [{ code: BRUTE, seat: 1 }], playerDeck: fillers("card", 3) });
    const run = undefend(atDefense(tab), tab, idsOf(tab, WARDEN));
    expect(offeredLater(run, tab).offered).not.toContain("303083:response:1");
  });
});
