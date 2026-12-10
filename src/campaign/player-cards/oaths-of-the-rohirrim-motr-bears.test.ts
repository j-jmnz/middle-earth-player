// Rules: rr.response, rr.action, rr.cost, rr.limits, rr.restricted, rr.cancel, rr.discard-pile-and-victory-display (data/rules/entries.json, alep.faq-305145).
// Osbera (305145), Beorning Pony (305149) and Birna (305150) of Mustering of the Rohirrim (A Long-extended Party, fan-made: docs/brief.md, Mustering of the Rohirrim player card readings),
// written from their printed lines (data/printed/player-cards.json). The table kit is test/player-cards/motr-kit.ts.
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";
import { updateCard } from "../../rules/core/state.ts";
import { lineSpec } from "../../../test/harness/line-spec.ts";
import { begin, idsOf, type Run, type Table } from "../../../test/harness/scene.ts";
import { BEORN, BEORN2, CARD, CUB, FOE, MOUNT, OSBERA, NIP, WATCHER, OGRE, PONY, RING, SAGE, SIGNPOST, TRINKET, offeredLater, table, used } from "../../../test/player-cards/motr-kit.ts";
import { answerFirst, attach, attacking, combat, endRound, chooseIfAsked, choices, discarded, enter, hosts, passAll, play, sendUnledgered, triggers } from "../../../test/harness/player-table.ts";
import { syncConstants } from "../../rules/interpret/constants.ts";
import { stagingThreat } from "../../rules/quest/quest.ts";

const sideOf = (run: Run, tab: Table): string | undefined => run.state.cards[idsOf(tab, OSBERA)]?.face;

describe("Osbera (305145:A:1)", () => {
  // The state with each card of `ids` damaged once and `side` shown by Osbera.
  const damaged = (tab: Table, ids: readonly string[], face: "A" | "B" = "A"): Table => {
    let state = updateCard(tab.state, idsOf(tab, OSBERA), { face });
    for (const id of ids) state = updateCard(state, id, { damage: 1 });
    return { ...tab, state: syncConstants(state, tab.ctx) };
  };
  const scene = (effects: typeof EFFECTS, extra: object = {}) => table(effects, { heroes: [{ code: OSBERA, seat: 0 }, { code: BEORN, seat: 0 }, { code: BEORN2, seat: 0 }, { code: SAGE, seat: 0 }], allies: [{ code: CUB, seat: 0 }, { code: CUB, seat: 0 }, { code: CUB, seat: 0 }], staging: Array.from({ length: 8 }, () => FOE), engaged: [{ code: FOE, seat: 0 }], ...extra }, 0);
  const threat = (tab: Table) => stagingThreat(tab.state, tab.ctx.cards);

  // "Reduce the total Threat in the staging area by 1 for each damaged Beorning character you control (limit -5 Threat).": a damaged hero and a damaged ally count, a damaged Lore hero (no Beorning) and an undamaged one do not.
  lineSpec("305145:A:1", "Osbera: reduces the staging Threat by 1 for each damaged Beorning character, at most 5", (effects) => {
    const tab = scene(effects);
    const [osbera, beorn, beorn2, sage] = [idsOf(tab, OSBERA), idsOf(tab, BEORN), idsOf(tab, BEORN2), idsOf(tab, SAGE)];
    const none = threat(damaged(tab, [sage]));
    expect(none).toBe(8);
    expect(threat(damaged(tab, [beorn, sage]))).toBe(none - 1);
    const [cub1 = "", cub2 = "", cub3 = ""] = tab.ids[CUB] ?? [];
    expect(threat(damaged(tab, [osbera, beorn, beorn2, cub1]))).toBe(none - 4);
    expect(threat(damaged(tab, [osbera, beorn, beorn2, cub1, cub2]))).toBe(none - 5);
    // The limit: a sixth damaged Beorning character reduces nothing more.
    expect(threat(damaged(tab, [osbera, beorn, beorn2, cub1, cub2, cub3]))).toBe(none - 5);
  });

  it("305145:A:1 Osbera: the second player's damaged Beorning does not count, and her back reduces nothing", () => {
    const two = table(EFFECTS, { seats: 2, heroes: [{ code: OSBERA, seat: 0 }, { code: BEORN, seat: 1 }], staging: [FOE, FOE, FOE] }, 0);
    expect(threat(damaged(two, [idsOf(two, BEORN)]))).toBe(3);
    const solo = scene(EFFECTS);
    expect(threat(damaged(solo, [idsOf(solo, BEORN)], "B"))).toBe(8);
  });
});

describe("Osbera (305145:A:2, B:1, B:2)", () => {
  // Osbera holds 1 resource; the enemy waits in the staging area, to be engaged, or lies engaged already.
  const scene = (effects: typeof EFFECTS, extra: object = {}) => {
    const tab = table(effects, { start: "encounter", heroes: [{ code: OSBERA, seat: 0 }, { code: BEORN, seat: 0 }, { code: BEORN2, seat: 0 }], staging: [FOE], ...extra }, 0);
    return { ...tab, state: updateCard(tab.state, idsOf(tab, OSBERA), { resources: 1 }) };
  };
  const engaged = (tab: Table): Run => sendUnledgered(begin(tab.state), { type: "Engage", enemyId: idsOf(tab, FOE) }, tab.ctx);
  // Osbera on her back with an enemy engaged with her player (so she stays there).
  const back = (effects: typeof EFFECTS, enemy = FOE, extra: object = {}) => {
    const tab = scene(effects, { start: "planning", engaged: [{ code: enemy, seat: 0 }], staging: [], ...extra });
    return { ...tab, state: syncConstants(updateCard(tab.state, idsOf(tab, OSBERA), { face: "B" }), tab.ctx) };
  };

  // Osbera on her back by her own Response: the enemy of `code` waits in the staging area (with `engagedBefore` enemies already engaged), the player engages it and flips her, and the combat phase opens on the first attack.
  const flipped = (effects: typeof EFFECTS, code = FOE, engagedBefore: readonly string[] = []): { tab: Table; run: Run } => {
    const tab = scene(effects, { staging: [code], engaged: engagedBefore.map((enemy) => ({ code: enemy, seat: 0 })) });
    const osbera = idsOf(tab, OSBERA);
    const staged = (tab.ids[code] ?? []).find((id) => tab.state.cards[id]?.zone === "staging") ?? "";
    const run = used(sendUnledgered(begin(tab.state), { type: "Engage", enemyId: staged }, tab.ctx), tab, osbera, "305145:response:1", [{ heroId: osbera, amount: 1 }]);
    expect(sideOf(run, tab)).toBe("B");
    return { tab, run };
  };

  // "Response: After you engage an enemy, spend 1 resource from Osbera's pool to flip her.": she shows her back and her resource is spent.
  lineSpec("305145:A:2", "Osbera: after you engage an enemy, spend 1 resource from her pool to flip her", (effects) => {
    const tab = scene(effects);
    const osbera = idsOf(tab, OSBERA);
    let run = engaged(tab);
    expect(triggers(run.state, tab)).toContain("305145:response:1");
    run = used(run, tab, osbera, "305145:response:1", [{ heroId: osbera, amount: 1 }]);
    expect(sideOf(run, tab)).toBe("B");
    expect(run.state.cards[osbera]?.resources).toBe(0);
  });

  it("305145:A:2 Osbera: not offered with no resource in her pool or after the flip", () => {
    const poor = scene(EFFECTS);
    const empty = { ...poor, state: updateCard(poor.state, idsOf(poor, OSBERA), { resources: 0 }) };
    expect(triggers(engaged(empty).state, empty)).not.toContain("305145:response:1");
    const flipped = back(EFFECTS);
    expect(triggers(flipped.state, flipped)).not.toContain("305145:response:1");
  });

  // The flip keeps what she holds (alep.faq-305145): exhausted, damage and resources stay.
  it("305145:A:2 Osbera: the flip keeps her damage and her exhausted state", () => {
    const tab = scene(EFFECTS);
    const osbera = idsOf(tab, OSBERA);
    const worn = { ...tab, state: updateCard(tab.state, osbera, { damage: 2, exhausted: true, resources: 2 }) };
    const run = used(engaged(worn), worn, osbera, "305145:response:1", [{ heroId: osbera, amount: 1 }]);
    expect(run.state.cards[osbera]).toMatchObject({ face: "B", damage: 2, exhausted: true, resources: 1 });
  });

  // "If you are not engaged with an enemy, flip Osbera.": a constant that flips her at once, with no choice, as soon as nothing is engaged with her player.
  lineSpec("305145:B:1", "Osbera: on her back she flips to the front when her player is not engaged", (effects) => {
    const tab = scene(effects, { staging: [] });
    const shown = { ...tab, state: updateCard(tab.state, idsOf(tab, OSBERA), { face: "B" }) };
    expect(sideOf(enter(shown.state, shown, "planning"), shown)).toBe("A");
    // Engaged, she stays on her back.
    const held = back(effects);
    expect(sideOf(enter(held.state, held, "planning"), held)).toBe("B");
  });

  // An enemy in the staging area that is considered engaged with her player (the Watcher in the Water) keeps her on her back (rr.engaged); with no such enemy the same kill flips her.
  it.each([[true, "B"], [false, "A"]])("305145:B:1 Osbera: a staging enemy considered engaged is %s: she shows %s after the last engaged enemy is destroyed", (watcher, face) => {
    const base = scene(EFFECTS, { staging: watcher ? [FOE, WATCHER] : [FOE] });
    const tab = { ...base, state: updateCard(base.state, idsOf(base, FOE), { damage: 8 }) };
    const osbera = idsOf(tab, OSBERA);
    let run = used(engaged(tab), tab, osbera, "305145:response:1", [{ heroId: osbera, amount: 1 }]);
    expect(sideOf(run, tab)).toBe("B");
    // Her player attacks the enemy engaged with them and destroys it.
    run = sendUnledgered(begin(attacking(run.state)), { type: "DeclareAttackers", enemyId: idsOf(tab, FOE), attackerIds: [idsOf(tab, BEORN)] }, tab.ctx);
    run = passAll(run, tab.ctx, { responses: true });
    expect(run.state.cards[idsOf(tab, FOE)]?.zone).toBe("encounterDiscard");
    expect(sideOf(run, tab)).toBe(face);
  });

  // "Cannot have restricted attachments.": a Restricted attachment has no host on her back, and has one on her front. Flipping to her back discards the Restricted attachments she carries and keeps the others.
  lineSpec("305145:B:1", "Osbera: on her back she cannot have restricted attachments and discards them when she flips", (effects) => {
    const front = scene(effects, { hand: [{ code: MOUNT, seat: 0 }] });
    expect(hosts(front, idsOf(front, MOUNT))).toContain(idsOf(front, OSBERA));
    const wearing = scene(effects, { allies: [{ code: MOUNT, seat: 0 }, { code: TRINKET, seat: 0 }] });
    const worn = attach(wearing, [[idsOf(wearing, MOUNT), idsOf(wearing, OSBERA)], [idsOf(wearing, TRINKET), idsOf(wearing, OSBERA)]]);
    const run = used(engaged(worn), worn, idsOf(worn, OSBERA), "305145:response:1", [{ heroId: idsOf(worn, OSBERA), amount: 1 }]);
    expect(sideOf(run, worn)).toBe("B");
    expect(run.state.cards[idsOf(worn, MOUNT)]?.zone).toBe("discard");
    expect(run.state.cards[idsOf(worn, TRINKET)]?.host).toBe(idsOf(worn, OSBERA));
    const onBack = back(effects, FOE, { hand: [{ code: MOUNT, seat: 0 }] });
    expect(hosts(onBack, idsOf(onBack, MOUNT))).not.toContain(idsOf(onBack, OSBERA));
  });

  // "Osbera counts as a Tactics hero on her back": her resources pay for a Tactics card (Beorning Pony) while she shows her back, not on her front.
  it("305145:B:1 Osbera: her resources pay for Tactics cards on her back, not on her front", () => {
    const withPony = (face: "A" | "B") => {
      const tab = table(EFFECTS, { heroes: [{ code: OSBERA, seat: 0 }, { code: SAGE, seat: 0 }], hand: [{ code: PONY, seat: 0 }], engaged: [{ code: FOE, seat: 0 }] }, 0);
      return { ...tab, state: syncConstants(updateCard(updateCard(tab.state, idsOf(tab, OSBERA), { face, resources: 2 }), idsOf(tab, SAGE), { resources: 2 }), tab.ctx) };
    };
    const pay = (tab: Table) => sendUnledgered(begin(tab.state), { type: "PlayCard", cardId: idsOf(tab, PONY), payments: [{ heroId: idsOf(tab, OSBERA), amount: 2 }] }, tab.ctx);
    const onBack = withPony("B");
    expect(pay(onBack).state.cards[idsOf(onBack, PONY)]?.zone).toBe("play");
    expect(() => pay(withPony("A"))).toThrow();
  });

  // The unprotected hero is hit by the Ogre (Attack 4): "Response: Deal 1 damage to a Beorning character you control to cancel 2 points of damage just dealt to a character you control. (Limit once per round.)".
  // Beorn (4 hit points) would be destroyed; after the cancel he holds 2 damage, and the Beorning picked took 1.
  const hit = (run: Run, tab: Table, target = BEORN): Run => sendUnledgered(run, { type: "Undefended", heroId: idsOf(tab, target) }, tab.ctx);
  lineSpec("305145:B:2", "Osbera: deal 1 damage to a Beorning character to cancel 2 points of damage just dealt", (effects) => {
    const { tab, run: start } = flipped(effects, OGRE);
    const [osbera, beorn, beorn2] = [idsOf(tab, OSBERA), idsOf(tab, BEORN), idsOf(tab, BEORN2)];
    let run = hit(start, tab);
    expect(triggers(run.state, tab)).toContain("305145:response:2");
    run = chooseIfAsked(used(run, tab, osbera, "305145:response:2"), tab, beorn2);
    expect(run.state.cards[beorn]?.zone).toBe("heroes");
    expect(run.state.cards[beorn]?.damage).toBe(2);
    expect(run.state.cards[beorn2]?.damage).toBe(1);
  });

  // A hit of 1 damage gives nothing to cancel (the Response needs at least 2); on her front it is not heard.
  it("305145:B:2 Osbera: needs 2 damage dealt and her back", () => {
    const nip = flipped(EFFECTS, NIP);
    expect(offeredLater(hit(nip.run, nip.tab), nip.tab).offered).not.toContain("305145:response:2");
    // On her front (no flip): the same hit by the Ogre is not answered.
    const base = scene(EFFECTS, { staging: [OGRE] });
    const front = hit(passAll(sendUnledgered(begin(base.state), { type: "Engage", enemyId: idsOf(base, OGRE) }, base.ctx), base.ctx, { responses: true }), base);
    expect(["A", "up"]).toContain(sideOf(front, base));
    expect(offeredLater(front, base).offered).not.toContain("305145:response:2");
  });

  // "(Limit once per round.)": a second hit the same round is not answered; after the round ends it is.
  it("305145:B:2 Osbera: a second hit in the same round is not answered, and is answered in the next round", () => {
    const { tab, run: start } = flipped(EFFECTS, OGRE, [OGRE]);
    // The enemy to attack first is the first the window offers; one enemy left is attacked with no question.
    const attack = (run: Run, heroId: string): Run => {
      const window = run.state.window;
      const chosen = window?.kind === "chooseEnemy" ? sendUnledgered(run, { type: "ChooseEnemy", enemyId: window.options[0] ?? "" }, tab.ctx) : run;
      return sendUnledgered(chosen, { type: "Undefended", heroId }, tab.ctx);
    };
    let run = attack(start, idsOf(tab, BEORN));
    run = chooseIfAsked(used(run, tab, idsOf(tab, OSBERA), "305145:response:2"), tab, idsOf(tab, BEORN2));
    expect(run.state.cards[idsOf(tab, BEORN)]?.damage).toBe(2);
    // The second Ogre of the round hits Osbera: the Response is spent until the round ends.
    run = attack(passAll(run, tab.ctx, { responses: true }), idsOf(tab, OSBERA));
    expect(run.state.cards[idsOf(tab, OSBERA)]?.damage).toBe(4);
    expect(offeredLater(run, tab).offered).not.toContain("305145:response:2");
    // The round ends and the next combat begins: an Ogre's hit on a fresh hero is answered again.
    const next = passAll(combat(endRound(run.state, tab).state, tab), tab.ctx);
    const answered = attack(next, idsOf(tab, BEORN2));
    expect(offeredLater(answered, tab).offered).toContain("305145:response:2");
  });
});

describe("Beorning Pony (305149:A:1, A:2)", () => {
  const scene = (effects: typeof EFFECTS, extra: object = {}, resources = 6) => table(effects, { heroes: [{ code: BEORN, seat: 0 }, { code: SAGE, seat: 0 }], hand: [{ code: PONY, seat: 0 }], playerDeck: [CARD, TRINKET, MOUNT, SIGNPOST, RING, FOE].map((code) => ({ code, seat: 0 })), ...extra }, resources);
  const entered = (tab: Table): Run => play(begin(tab.state), tab, idsOf(tab, PONY));

  // "Cannot have attachments.": an attachment is not offered the Pony as a host.
  lineSpec("305149:A:1", "Beorning Pony: cannot have attachments", (effects) => {
    const tab = table(effects, { heroes: [{ code: BEORN, seat: 0 }], allies: [{ code: PONY, seat: 0 }], hand: [{ code: TRINKET, seat: 0 }] });
    expect(hosts(tab, idsOf(tab, TRINKET))).toEqual([idsOf(tab, BEORN)]);
  });

  // "After Beorning Pony enters play, discard the top 5 cards of your deck. Then, you may spend 1 Tactics resource to add one of the cards discarded by this effect to your hand.": the choice is among the 5 discarded, not the cards that already lay in the discard pile.
  lineSpec("305149:A:2", "Beorning Pony: discard 5, then spend a Tactics resource to add one of them to the hand", (effects) => {
    const base = scene(effects);
    const old = discarded(base, [[TRINKET, 0]]);
    const tab = old.tab;
    const pony = idsOf(tab, PONY);
    let run = entered(tab);
    expect(triggers(run.state, tab)).toContain("305149:response:1");
    run = used(run, tab, pony, "305149:response:1");
    expect(run.state.seats[0]?.deck.length).toBe(1);
    expect(choices(run.state, tab)).toEqual(expect.arrayContaining(["add", "keep"]));
    const hand = run.state.seats[0]?.hand.length ?? 0;
    const spent = Object.values(run.state.cards).filter((card) => card.controller === 0 && card.zone === "heroes").reduce((sum, card) => sum + card.resources, 0);
    run = sendUnledgered(run, { type: "Choose", optionId: "add" }, tab.ctx);
    expect(run.state.window?.kind).toBe("choose");
    const offered = choices(run.state, tab);
    expect(offered).toHaveLength(5);
    expect(offered).not.toContain(old.ids[0]);
    run = chooseIfAsked(run, tab, offered[0] ?? "");
    expect(run.state.seats[0]?.hand.length).toBe(hand + 1);
    expect(Object.values(run.state.cards).filter((card) => card.controller === 0 && card.zone === "heroes").reduce((sum, card) => sum + card.resources, 0)).toBe(spent - 1);
  });

  it("305149:A:2 Beorning Pony: the player may keep the cards discarded, and no Tactics resource leaves only that choice", () => {
    const tab = scene(EFFECTS);
    const kept = sendUnledgered(used(entered(tab), tab, idsOf(tab, PONY), "305149:response:1"), { type: "Choose", optionId: "keep" }, tab.ctx);
    expect(kept.state.seats[0]?.hand.length).toBe(0);
    expect(kept.state.seats[0]?.deck.length).toBe(1);
    // Only the Pony's own cost of 2 Tactics resources: the Beorning hero holds none after paying.
    const poor = scene(EFFECTS, {}, 2);
    const run = used(entered(poor), poor, idsOf(poor, PONY), "305149:response:1");
    expect(choices(run.state, poor)).not.toContain("add");
  });

  // "Then" follows a part resolved in full (rr.then, ALeP FAQ 3.207): a deck of 1 to 4 cards is discarded whole and the add, with its resource, does not follow.
  it.each([4, 1])("305149:A:2 Beorning Pony: a deck of %i cards is discarded and no card is added", (size) => {
    const tab = scene(EFFECTS, { playerDeck: [CARD, TRINKET, MOUNT, SIGNPOST].slice(0, size).map((code) => ({ code, seat: 0 })) });
    const resources = (run: Run) => Object.values(run.state.cards).filter((card) => card.controller === 0 && card.zone === "heroes").reduce((sum, card) => sum + card.resources, 0);
    const before = entered(tab);
    expect(triggers(before.state, tab)).toContain("305149:response:1");
    const run = answerFirst(used(before, tab, idsOf(tab, PONY), "305149:response:1"), tab);
    expect(choices(run.state, tab)).not.toContain("add");
    expect(run.state.seats[0]?.deck.length).toBe(0);
    expect(run.state.seats[0]?.hand.length).toBe(before.state.seats[0]?.hand.length);
    expect(resources(run)).toBe(resources(before));
  });

  it("305149:A:2 Beorning Pony: not offered with an empty deck", () => {
    const tab = scene(EFFECTS, { playerDeck: [] });
    expect(triggers(entered(tab).state, tab)).not.toContain("305149:response:1");
  });
});
