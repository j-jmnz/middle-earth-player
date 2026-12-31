// Rules: rr.action, rr.response, rr.cost, rr.the-letter-x, rr.attachment-cards, rr.first-player, alep.turncoat, alep.turncoat-enemies, alep.turncoat-characters, alep.turncoat-faq-2, alep.faq-308010 (data/rules/entries.json).
// The events You Cannot Pass! and Word of Persuasion and side B of Rods of the Five of Strange News in Bree (308009, 308010, 308011; A Long-extended Party, fan-made: docs/brief.md, Fan-made content), each printed line tested from the words on the card
// (data/printed/player-cards.json). The table kit is test/player-cards/snib-kit.ts.
import { describe, expect, it } from "vitest";

import { lineSpec } from "../../../test/harness/line-spec.ts";
import { EFFECTS } from "../../effects/index.ts";
import { choices, endRound, enter, fillers, play, playableCards, stat, triggers } from "../../../test/harness/player-table.ts";
import { begin, idsOf, send, type Table } from "../../../test/harness/scene.ts";
import { destroyCard } from "../../rules/core/destroy.ts";
import { printedOf } from "../../rules/core/printed.ts";
import { updateCard } from "../../rules/core/state.ts";
import { attachTo, moveCard } from "../../rules/core/zones.ts";
import { ALATAR, BORN_ALOFT, BRUTE, CORSAIR, CANNOT_PASS, CARD, FOE, LEADER, PALLANDO, PERSUASION, RODS, SHIELD, STAFF, TAKING_INITIATIVE, WARRIOR, table, trigger } from "../../../test/player-cards/snib-kit.ts";

describe("You Cannot Pass! (308009:A:1, A:2)", () => {
  // "Action: Spend 1 resource to give an Istari character you control +3 Defense until the end of the phase. Then, you may place You Cannot Pass! on top of your deck.": Alatar has +3 Defense and the player's choice puts the event on the deck.
  lineSpec("308009:A:1", "You Cannot Pass!: spends 1 resource, +3 Defense to an Istari character, and may go on top of the deck", (effects) => {
    const tab = table(effects, { heroes: [{ code: ALATAR, seat: 0 }, { code: WARRIOR, seat: 0 }], hand: [{ code: CANNOT_PASS, seat: 0 }], playerDeck: fillers(CARD, 3) });
    const [alatar, event] = [idsOf(tab, ALATAR), idsOf(tab, CANNOT_PASS)];
    const before = stat(tab.state, tab, alatar, "defense");
    // Either hero may pay the resource; Alatar does.
    const asked = send(play(begin(tab.state), tab, event), { type: "Choose", optionId: alatar }, tab.ctx);
    expect(choices(asked.state, tab)).toEqual(["top", "discard"]);
    expect(stat(asked.state, tab, alatar, "defense")).toBe(before + 3);
    expect(asked.state.cards[alatar]?.resources).toBe(5);
    const top = send(asked, { type: "Choose", optionId: "top" }, tab.ctx);
    expect(top.state.seats[0]?.deck[0]).toBe(event);
    const discarded = send(asked, { type: "Choose", optionId: "discard" }, tab.ctx);
    expect(discarded.state.seats[0]?.discard).toContain(event);
  });

  // "Response: After You Cannot Pass! is discarded from your deck, give an Istari character you control +6 Attack until the end of the phase.": Taking Initiative discards the event from the top of the deck, and Alatar gets +6 Attack.
  lineSpec("308009:A:2", "You Cannot Pass!: +6 Attack to an Istari character after it is discarded from the deck", (effects) => {
    const tab = table(effects, { heroes: [{ code: ALATAR, seat: 0 }, { code: LEADER, seat: 0 }], hand: [{ code: TAKING_INITIATIVE, seat: 0 }], playerDeck: [CANNOT_PASS, CARD, CARD, CARD].map((code) => ({ code, seat: 0 })), engaged: [{ code: FOE, seat: 0 }] });
    const [alatar, event] = [idsOf(tab, ALATAR), idsOf(tab, CANNOT_PASS)];
    const before = stat(tab.state, tab, alatar, "attack");
    let run = play(begin(tab.state), tab, idsOf(tab, TAKING_INITIATIVE));
    expect(triggers(run.state, tab)).toContain("308009:response:1");
    run = trigger(run, tab, event, "308009:response:1");
    expect(stat(run.state, tab, alatar, "attack")).toBe(before + 6);
  });

  // "... +6 Attack until the end of the phase.": the bonus is gone at the end of the phase.
  it("308009:A:2 You Cannot Pass!: the +6 Attack ends at the end of the phase", () => {
    const tab = table(EFFECTS, { heroes: [{ code: ALATAR, seat: 0 }, { code: LEADER, seat: 0 }], hand: [{ code: TAKING_INITIATIVE, seat: 0 }], playerDeck: [CANNOT_PASS, CARD, CARD, CARD].map((code) => ({ code, seat: 0 })), engaged: [{ code: FOE, seat: 0 }] });
    const alatar = idsOf(tab, ALATAR);
    const run = trigger(play(begin(tab.state), tab, idsOf(tab, TAKING_INITIATIVE)), tab, idsOf(tab, CANNOT_PASS), "308009:response:1");
    expect(stat(run.state, tab, alatar, "attack")).toBe(stat(tab.state, tab, alatar, "attack") + 6);
    expect(stat(endRound(run.state, tab).state, tab, alatar, "attack")).toBe(stat(tab.state, tab, alatar, "attack"));
  });

  // The +3 Defense lasts until the end of the phase: it is gone when the round ends.
  it("308009:A:1 You Cannot Pass!: the +3 Defense ends at the end of the phase", () => {
    const tab = table(EFFECTS, { heroes: [{ code: ALATAR, seat: 0 }, { code: WARRIOR, seat: 0 }], hand: [{ code: CANNOT_PASS, seat: 0 }], playerDeck: fillers(CARD, 3) });
    const alatar = idsOf(tab, ALATAR);
    const paid = send(play(begin(tab.state), tab, idsOf(tab, CANNOT_PASS)), { type: "Choose", optionId: alatar }, tab.ctx);
    const run = send(paid, { type: "Choose", optionId: "discard" }, tab.ctx);
    expect(stat(run.state, tab, alatar, "defense")).toBe(stat(tab.state, tab, alatar, "defense") + 3);
    expect(stat(endRound(run.state, tab).state, tab, alatar, "defense")).toBe(stat(tab.state, tab, alatar, "defense"));
  });
});

describe("Word of Persuasion (308010:A:1, A:2)", () => {
  // The Brute is engaged with the player: Threat 2, Attack 3, Defense 1, 2 hit points, so X is 3.
  const planning = (effects: typeof EFFECTS, extra: Partial<Parameters<typeof table>[1]> = {}): Table => table(effects, { start: "planning", heroes: [{ code: ALATAR, seat: 0 }, { code: PALLANDO, seat: 0 }], hand: [{ code: PERSUASION, seat: 0 }], engaged: [{ code: BRUTE, seat: 0 }], ...extra });
  // Two Istari characters can pay the exhaust: the player chooses Alatar.
  const persuade = (tab: Table, x: number) => {
    const played = send(begin(tab.state), { type: "PlayCard", cardId: idsOf(tab, PERSUASION), payments: [{ heroId: idsOf(tab, ALATAR), amount: x }] }, tab.ctx);
    return played.state.window?.kind === "choose" ? send(played, { type: "Choose", optionId: idsOf(tab, ALATAR) }, tab.ctx) : played;
  };

  // "Planning Action: Exhaust an Istari character to attach Word of Persuasion to a printed enemy engaged with you. X is that enemy's highest printed attribute.": paying 3 attaches it to the Brute (Attack 3).
  lineSpec("308010:A:2", "Word of Persuasion: exhausts an Istari character and attaches to the enemy whose highest printed attribute is X", (effects) => {
    const tab = planning(effects);
    const brute = idsOf(tab, BRUTE);
    const run = persuade(tab, 3);
    expect(run.state.cards[idsOf(tab, PERSUASION)]?.host).toBe(brute);
    expect(Object.values(run.state.cards).filter((card) => card.exhausted && (card.code === ALATAR || card.code === PALLANDO))).toHaveLength(1);
  });

  // With X of 2 no engaged enemy has 2 as its highest printed attribute: nothing is attached.
  lineSpec("308010:A:2", "Word of Persuasion: an X that is no enemy's highest printed attribute attaches to nothing", (effects) => {
    const tab = planning(effects);
    const run = persuade(tab, 2);
    expect(run.state.cards[idsOf(tab, PERSUASION)]?.host).toBeNull();
    expect(persuade(tab, 3).state.cards[idsOf(tab, PERSUASION)]?.host).toBe(idsOf(tab, BRUTE));
  });

  // "a printed enemy": a hero that Fallen Into Evil made an enemy (code `~enemy`) prints no enemy type, so the Planning Action has no target and the card cannot be played.
  it("308010:A:2 Word of Persuasion: a hero that became an enemy is no printed enemy", () => {
    const tab = planning(EFFECTS);
    const fallen = { ...tab, state: updateCard(tab.state, idsOf(tab, BRUTE), { code: `${WARRIOR}~enemy` }) };
    expect(playableCards(fallen.state, fallen)).not.toContain(idsOf(fallen, PERSUASION));
    expect(playableCards(planning(EFFECTS).state, planning(EFFECTS))).toContain(idsOf(planning(EFFECTS), PERSUASION));
  });

  // "Attached card gains turncoat.": the Brute is an ally of the player (Willpower 2, its Threat), under the player's control and out of the engaged enemies; its attached card is the player's.
  lineSpec("308010:A:1", "Word of Persuasion: the attached enemy is an ally of the player with Willpower equal to its Threat", (effects) => {
    const tab = planning(effects);
    const brute = idsOf(tab, BRUTE);
    const run = persuade(tab, 3);
    const turned = run.state.cards[brute]!;
    expect(turned.code).toBe(`${BRUTE}~turncoat`);
    expect(turned.zone).toBe("play");
    expect(turned.controller).toBe(0);
    expect(run.state.seats[0]?.engaged).not.toContain(brute);
    const printed = printedOf(tab.ctx.cards, turned.code);
    expect([printed.type, printed.willpower, printed.attack, printed.defense, printed.health]).toEqual(["objective", 2, 3, 1, 2]);
    expect(stat(run.state, tab, brute, "willpower")).toBe(2);
  });

  // Discarded, the turned card goes to the encounter discard pile and is the enemy again; losing the attachment returns it to the player as an enemy (alep.turncoat-enemies).
  lineSpec("308010:A:1", "Word of Persuasion: when the attachment is discarded the card is an enemy engaged with its player again", (effects) => {
    const tab = planning(effects);
    const brute = idsOf(tab, BRUTE);
    const run = persuade(tab, 3);
    expect(run.state.cards[brute]?.code).toBe(`${BRUTE}~turncoat`);
    const freed = { ...run, state: moveCard(run.state, idsOf(tab, PERSUASION), { zone: "discard", seat: 0 }) };
    const settled = enter(freed.state, tab, "planning");
    expect(settled.state.cards[brute]?.code).toBe(BRUTE);
    expect(settled.state.seats[0]?.engaged).toContain(brute);
  });

  // alep.turncoat-enemies: "discard all tokens from it and the encounter deck takes control of the printed enemy (and all attachments on it)"; the player attachment played on it is still its owner's card, so it leaves to that discard pile.
  // With Alatar, the only Istari character, destroyed, Word of Persuasion is over its limit (alep.faq-308010) and is discarded, which turns the Brute back.
  const turnedBack = () => {
    const tab = table(EFFECTS, { start: "planning", heroes: [{ code: ALATAR, seat: 0 }, { code: WARRIOR, seat: 0 }], hand: [{ code: PERSUASION, seat: 0 }, { code: SHIELD, seat: 0 }], engaged: [{ code: BRUTE, seat: 0 }] });
    const [brute, shield, alatar, warrior] = [idsOf(tab, BRUTE), idsOf(tab, SHIELD), idsOf(tab, ALATAR), idsOf(tab, WARRIOR)];
    const paid = send(begin(tab.state), { type: "PlayCard", cardId: idsOf(tab, PERSUASION), payments: [{ heroId: alatar, amount: 3 }] }, tab.ctx);
    const worn = send(paid, { type: "PlayCard", cardId: shield, hostId: brute, payments: [] }, tab.ctx);
    expect(worn.state.cards[shield]?.host).toBe(brute);
    const hurt = updateCard(updateCard(worn.state, brute, { damage: 1, progress: 1, resources: 2 }), alatar, { damage: 9 });
    const settled = enter(hurt, tab, "planning").state;
    expect(settled.cards[brute]?.code).toBe(BRUTE);
    return { tab, settled, brute, shield, warrior };
  };

  it("308010:A:1 alep.turncoat-enemies: an enemy that loses turncoat discards its tokens and the encounter deck takes its attachments", () => {
    const { tab, settled, brute, shield } = turnedBack();
    const enemy = settled.cards[brute]!;
    expect([enemy.code, enemy.damage, enemy.progress, enemy.resources]).toEqual([BRUTE, 0, 0, 0]);
    expect(settled.cards[shield]?.controller).toBeNull();
    // The enemy is destroyed: its player attachment goes to its owner's discard pile.
    const dead = enter(updateCard(settled, brute, { damage: 2 }), tab, "planning").state;
    expect(dead.seats[0]?.discard).toContain(shield);
    expect(dead.encounterDiscard).not.toContain(shield);
  });

  it("308010:A:1 alep.turncoat-enemies: a player attachment discarded from the enemy, which stays, goes to its owner's discard pile", () => {
    const { tab, settled, brute, shield } = turnedBack();
    const done = destroyCard(settled, shield, tab.ctx.cards, []);
    expect(done.cards[brute]?.zone).toBe("engaged");
    expect(done.seats[0]?.discard).toContain(shield);
    expect(done.encounterDiscard).not.toContain(shield);
  });

  // "Limit 1 copy in play per Istari character in play.": with 1 Istari character in play a second copy is discarded, the first player choosing; with 2 both stay.
  it("308010:A:1 Word of Persuasion: a second copy beyond the Istari characters in play is discarded, the first player choosing", () => {
    const effects = EFFECTS;
    const tab = table(effects, { start: "planning", heroes: [{ code: ALATAR, seat: 0 }, { code: WARRIOR, seat: 0 }], hand: [{ code: PERSUASION, seat: 0 }, { code: PERSUASION, seat: 0 }], engaged: [{ code: BRUTE, seat: 0 }, { code: BRUTE, seat: 0 }] });
    const [first, second] = tab.ids[PERSUASION]!;
    const [one, two] = tab.ids[BRUTE]!;
    let state = attachTo(moveCard(tab.state, first!, { zone: "attached" }), first!, one!);
    state = attachTo(moveCard(state, second!, { zone: "attached" }), second!, two!);
    const settled = enter(state, tab, "planning");
    // The first player chooses which copy goes (the choice is asked of the first player, with both copies on offer).
    expect(choices(settled.state, tab).sort()).toEqual([first!, second!].sort());
    const done = send(settled, { type: "Choose", optionId: second! }, tab.ctx);
    expect([first!, second!].filter((id) => done.state.cards[id]?.zone === "attached")).toEqual([first!]);
    expect(done.state.cards[second!]?.zone).toBe("discard");
  });
});

describe("Word of Persuasion (308010:A:1), the publisher's Turncoat FAQ", () => {
  const turn = (effects: typeof EFFECTS, enemy: string, extra: Partial<Parameters<typeof table>[1]> = {}) => {
    const tab = table(effects, { start: "planning", heroes: [{ code: ALATAR, seat: 0 }, { code: PALLANDO, seat: 0 }], hand: [{ code: PERSUASION, seat: 0 }], engaged: [{ code: enemy, seat: 0 }], ...extra });
    const played = send(begin(tab.state), { type: "PlayCard", cardId: idsOf(tab, PERSUASION), payments: [{ heroId: idsOf(tab, ALATAR), amount: 3 }] }, tab.ctx);
    const run = played.state.window?.kind === "choose" ? send(played, { type: "Choose", optionId: idsOf(tab, ALATAR) }, tab.ctx) : played;
    return { tab, run, id: idsOf(tab, enemy) };
  };

  // alep.faq-turncoat-ships: "a ship-enemy that gains turncoat will gain the ship-objective card type".
  it("308010:A:1 alep.faq-turncoat-ships: a Ship enemy that turns is a Ship objective", () => {
    const { tab, run, id } = turn(EFFECTS, CORSAIR);
    const printed = printedOf(tab.ctx.cards, run.state.cards[id]?.code ?? "");
    expect([printed.type, printed.ship]).toEqual(["objective", "objective"]);
  });

  // alep.faq-turncoat-born-aloft: the owner of a turned enemy is the encounter deck, so Born Aloft shuffles it back into the encounter deck.
  it("308010:A:1 alep.faq-turncoat-born-aloft: Born Aloft returns a turned enemy to the encounter deck", () => {
    const { tab, run, id } = turn(EFFECTS, BRUTE, { allies: [{ code: BORN_ALOFT, seat: 0 }] });
    const aloft = idsOf(tab, BORN_ALOFT);
    const state = attachTo(moveCard(run.state, aloft, { zone: "attached" }), aloft, id);
    const done = trigger({ ...run, state }, tab, aloft, "02029:action:1");
    expect(done.state.encounterDeck).toContain(id);
    expect(done.state.encounterDiscard).not.toContain(id);
    expect(done.state.cards[id]?.code).toBe(BRUTE);
  });
});

describe("Rods of the Five side B (308011:B:1, B:2)", () => {
  // Rods of the Five in play on side B with the seat opted in: what the Setup of side A leaves. Alatar holds a Blue Staff.
  const opened = (effects: typeof EFFECTS, tired: readonly string[] = []) => {
    const tab = table(effects, { start: "quest", heroes: [{ code: ALATAR, seat: 0 }, { code: PALLANDO, seat: 0 }], allies: [{ code: RODS, seat: 0 }], attached: [{ code: STAFF, host: ALATAR }], playerDeck: fillers(CARD, 4) });
    const rods = idsOf(tab, RODS);
    let state = updateCard({ ...tab.state, modifiers: [...tab.state.modifiers, { instanceId: rods, sourceId: rods, stat: "optedIn" as const, amount: 1, until: "endOfGame" as const }] }, rods, { face: "B" });
    for (const id of tired) state = updateCard(state, id, { exhausted: true });
    return { tab: { ...tab, state }, rods, alatar: idsOf(tab, ALATAR), staff: idsOf(tab, STAFF) };
  };

  // "Action: Exhaust a Staff attachment on an Istari character to ready that character.": the Staff is exhausted and exhausted Alatar is ready.
  lineSpec("308011:B:1", "Rods of the Five: exhausts a Staff attachment on an Istari character to ready that character", (effects) => {
    const base = opened(effects);
    const { tab, rods, staff, alatar } = opened(effects, [base.alatar]);
    expect(triggers(tab.state, tab)).toContain("308011:action:1");
    const run = trigger(begin(tab.state), tab, rods, "308011:action:1");
    expect(run.state.cards[staff]?.exhausted).toBe(true);
    expect(run.state.cards[alatar]?.exhausted).toBe(false);
  });

  // "Action: Exhaust an Istari character and its attached Staff attachment to choose and resolve 2 different options from the Staff attachment's action.": Alatar and the Staff are exhausted, and 2 different options are resolved: 1 resource and the threat cut here.
  lineSpec("308011:B:2", "Rods of the Five: exhausts an Istari character and its Staff to resolve 2 different options of the Staff's action", (effects) => {
    const { tab, rods, staff, alatar } = opened(effects);
    const before = tab.state.cards[alatar]?.resources ?? 0;
    let run = trigger(begin(tab.state), tab, rods, "308011:action:2");
    expect(run.state.cards[staff]?.exhausted).toBe(true);
    expect(run.state.cards[alatar]?.exhausted).toBe(true);
    expect(choices(run.state, tab)).toEqual(["search", "threat", "resource"]);
    run = send(run, { type: "Choose", optionId: "resource" }, tab.ctx);
    expect(choices(run.state, tab)).toEqual(["search", "threat"]);
    run = send(run, { type: "Choose", optionId: "threat" }, tab.ctx);
    expect(run.state.cards[alatar]?.resources).toBe(before + 1);
    expect(run.state.window?.kind).not.toBe("choose");
  });

  // rr.blank: a Staff whose text box is blank has no Action, so Rods of the Five finds no option of it to resolve.
  it("308011:B:2 Rods of the Five: a blank Staff gives no option to resolve", () => {
    const { tab, rods, staff } = opened(EFFECTS);
    const state = { ...tab.state, modifiers: [...tab.state.modifiers, { instanceId: staff, sourceId: staff, stat: "blankText" as const, amount: 1, until: "endOfGame" as const }] };
    const run = trigger(begin(state), { ...tab, state }, rods, "308011:action:2");
    expect(run.state.window?.kind).not.toBe("choose");
  });

  // The two Actions need a Staff attachment on an Istari character that is ready: with the Staff exhausted neither is offered.
  it("308011:B:1 Rods of the Five: no Action with every Staff attachment exhausted", () => {
    const base = opened(EFFECTS);
    const { tab } = opened(EFFECTS, [base.staff]);
    expect(triggers(tab.state, tab)).not.toContain("308011:action:1");
    expect(triggers(tab.state, tab)).not.toContain("308011:action:2");
  });
});
