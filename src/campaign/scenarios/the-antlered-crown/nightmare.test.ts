// Rules: rm.raven-deck, rm.time-x, faq.reveal-and-add, faq.lasting-effects, faq.cancel-encounter-effect, rr.forced, rr.cannot, rr.first-player, rr.defending-player, rr.shadow-effects, rr.effects, rr.cancel, rr.lasting-effects (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import { expireModifiers, flagged, type ScenarioState } from "../../../rules/core/state.ts";
import { announce, answer, attack, cardSpecs, damageOn, defend, drew, flag, handCount, resourcesOn, reveal, stagingThreat, window, zone, type Row } from "../../../../test/harness/card-spec.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { stagingThreat as stagingTotal } from "../../../rules/quest/quest.ts";
import { legalIntents } from "../../../rules/engine/legal.ts";
import { fight, idOf, resolveRecords, revealFromTop, run, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";

// Card specs for The Antlered Crown Nightmare deck (9036): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards). `cardSpecs` runs each row again with the records of its
// line removed and fails a row that still passes. What a row cannot say is a test below whose title starts with the line id: the bar on discarding a location that holds a time counter (903601:A:2), the Raven Talisman's Threat that is read live
// until the end of the round (903607:A:1), the Highlands' option that is offered only when the attacker is not in the staging area (903606:A:3) and the effect that cannot be canceled with 5 cards in a hand (903608:A:1).
const SETUP = "903601";
const HORDE = "903602";
const ELITE = "903603";
const DRUID = "903604";
const STRONGHOLD = "903605";
const HIGHLANDS = "903606";
const TALISMAN = "903607";
const GATHERING = "903608";
const BATTLEFIELD = "08157";
const PROWLER = "07042";
const WATCHER = "07043";
const TRIBESMAN = "07046";
const ACTIVE = { code: BATTLEFIELD, resources: 3 };
const LAST = (code: string) => announce("lastTimeCounterRemoved", code);
const FILLERS = ["filler", "filler", "filler", "filler", "filler", "filler"];

const ROWS: readonly Row[] = [
  { line: "903601:A:2", name: "a location that holds a time counter cannot be discarded from play by a player card effect", layout: { nightmare: SETUP, staging: [{ code: HIGHLANDS, resources: 2 }] }, act: [], expect: flag(HIGHLANDS, "cannotBeDiscardedByPlayer") },
  { line: "903602:A:1", name: "it cannot have attachments", layout: { engaged: [HORDE] }, act: [], expect: flag(HORDE, "cannotHaveAttachments") },
  { line: "903602:A:1", name: "it cannot take damage but combat damage", layout: { engaged: [HORDE] }, act: [], expect: flag(HORDE, "cannotTakeNonCombatDamage") },
  { line: "903602:A:2", name: "Forced: after the player it is engaged with draws cards, all damage is healed from it", layout: { engaged: [{ code: HORDE, seat: 0, damage: 5 }] }, act: announce("cardsDrawn", undefined, { seat: 0 }), expect: damageOn(HORDE, 0) },
  { line: "903603:A:1", name: "When Revealed: the first option removes 1 time counter from a location in play", layout: { active: ACTIVE, deck: ["f0"] }, act: [reveal(ELITE), answer("time")], expect: resourcesOn(BATTLEFIELD, 2) },
  { line: "903603:A:1", name: "When Revealed: the second option has the Elite attack the first player (an attack from the staging area: the defense window opens)", layout: { active: ACTIVE, deck: ["f0"] }, act: [reveal(ELITE), answer("attack")], expect: [window("defense"), resourcesOn(BATTLEFIELD, 3)] },
  { line: "903603:A:1", name: "With no time counter on a location in play the Elite attacks without a choice", layout: { deck: ["f0"] }, act: reveal(ELITE), expect: window("defense") },
  { line: "903604:A:1", name: "Forced: after the player it is engaged with draws cards, 1 time counter comes off a location in play", layout: { engaged: [DRUID], active: ACTIVE }, act: announce("cardsDrawn", undefined, { seat: 0 }), expect: resourcesOn(BATTLEFIELD, 2) },
  { line: "903604:A:2", name: "Shadow: the attacker gets +X Attack, X the Time X of the active location (3), so an undefended attack deals 4", layout: { engaged: ["f0"], active: ACTIVE, deck: ["f0", "f0", "f0"] }, act: attack("f0", { shadow: DRUID, undefended: true }), expect: damageOn("dh1", 4) },
  { line: "903605:A:1", name: "Time 3: three time counters on it when it is revealed", layout: {}, act: reveal(STRONGHOLD), expect: resourcesOn(STRONGHOLD, 3) },
  { line: "903605:A:2", name: "Forced after the last time counter: each player reveals the top card of the Raven deck and adds it to the staging area", layout: { staging: [{ code: STRONGHOLD, resources: 0 }], piles: { ravenDeck: [TRIBESMAN, PROWLER] } }, act: LAST(STRONGHOLD), expect: [zone(TRIBESMAN, "staging"), zone(PROWLER, "ravenDeck")] },
  { line: "903605:A:3", name: "Forced: when it is explored the top Raven card is added to the staging area (not revealed)", layout: { staging: [STRONGHOLD], piles: { ravenDeck: [WATCHER, PROWLER] } }, act: announce("locationExplored", STRONGHOLD), expect: [zone(WATCHER, "staging"), zone(PROWLER, "ravenDeck")] },
  { line: "903606:A:1", name: "Time 2: two time counters on it when it is revealed", layout: {}, act: reveal(HIGHLANDS), expect: resourcesOn(HIGHLANDS, 2) },
  { line: "903606:A:2", name: "Forced after the last time counter: each enemy engaged with a player returns to the staging area", layout: { staging: [{ code: HIGHLANDS, resources: 0 }], engaged: [{ code: "f0", seat: 0 }] }, act: LAST(HIGHLANDS), expect: zone("f0", "staging") },
  { line: "903606:A:3", name: "Shadow: the first option removes 1 time counter from a location in play", layout: { engaged: ["f3"], active: ACTIVE, deck: ["f0", "f0", "f0"] }, act: [attack("f3", { shadow: HIGHLANDS, undefended: true }), answer("time")], expect: [resourcesOn(BATTLEFIELD, 2), zone("f3", "engaged")] },
  { line: "903606:A:3", name: "Shadow: the second option returns the attacker to the staging area after the attack", layout: { engaged: ["f3"], active: ACTIVE, deck: ["f0", "f0", "f0"] }, act: [attack("f3", { shadow: HIGHLANDS, undefended: true }), answer("return")], expect: zone("f3", "staging") },
  { line: "903607:A:1", name: "When Revealed: each player draws 1 card, and the total Threat in the staging area is raised by the cards in the first player's hand (3: 2 and the drawn one)", layout: { hand: ["filler", "filler"], deckOf: FILLERS, deck: ["f0"] }, act: reveal(TALISMAN), expect: [handCount(3), stagingThreat(3)] },
  { line: "903607:A:2", name: "Shadow: the attacker gets +1 Attack: an undefended attack deals 2", layout: { engaged: ["f0"], deck: ["f0", "f0"] }, act: attack("f0", { shadow: TALISMAN, undefended: true }), expect: damageOn("dh1", 2) },
  { line: "903607:A:2", name: "Shadow: a character the attack destroys makes the defending player discard his hand and draw 3 cards", layout: { engaged: ["f0"], play: [{ code: "ally", damage: 1 }], hand: ["filler", "filler"], deckOf: FILLERS, deck: ["f0", "f0"] }, act: [attack("f0", { shadow: TALISMAN }), defend("ally")], expect: [handCount(3), drew(3)] },
  { line: "903608:A:1", name: "When Revealed: the top 2 cards of the Raven deck join the staging area (not revealed)", layout: { piles: { ravenDeck: [TRIBESMAN, PROWLER, WATCHER] }, deck: ["f0"] }, act: reveal(GATHERING), expect: [zone(TRIBESMAN, "staging"), zone(PROWLER, "staging"), zone(WATCHER, "ravenDeck")] },
  { line: "903608:A:2", name: "Shadow: the top Raven card is put into play engaged with the defending player", layout: { engaged: ["f0"], piles: { ravenDeck: [TRIBESMAN, PROWLER] }, deck: ["f0", "f0"] }, act: attack("f0", { shadow: GATHERING, undefended: true }), expect: [zone(TRIBESMAN, "engaged"), zone(PROWLER, "ravenDeck")] },
];

cardSpecs("the-antlered-crown", ROWS);

const at = (layout: Layout, effects?: Parameters<typeof tableFromLayout>[2]) => tableFromLayout("the-antlered-crown", layout, effects);
const sumThreat = (state: ScenarioState, t: ReturnType<typeof at>): number => stagingTotal(state, t.ctx.cards);
const heldFlag = (t: ReturnType<typeof at>, code: string): boolean => flagged(t.state, idOf(t.state, code), "cannotBeDiscardedByPlayer");

describe("903601:A:2 a location with a time counter cannot be discarded from play by a player card effect", () => {
  lineSpec("903601:A:2", "the flag is held while a counter lies on the location and goes with the last counter", (effects) => {
    expect(heldFlag(at({ nightmare: SETUP, staging: [{ code: HIGHLANDS, resources: 2 }] }, { effects }), HIGHLANDS)).toBe(true);
    expect(heldFlag(at({ nightmare: SETUP, staging: [{ code: HIGHLANDS, resources: 0 }] }, { effects }), HIGHLANDS)).toBe(false);
    expect(heldFlag(at({ nightmare: SETUP, active: { code: STRONGHOLD, resources: 1 } }, { effects }), STRONGHOLD)).toBe(true);
  });
});

describe("903607:A:1 Raven Talisman is a lasting effect of an encounter card", () => {
  lineSpec("903607:A:1", "the raise follows the cards in the first player's hand until the end of the round, and ends with the round", (effects) => {
    const t = at({ hand: ["filler", "filler"], deckOf: FILLERS, deck: ["f0"], phase: "Quest" }, { effects });
    const done = resolveRecords(t.state, t.ctx, TALISMAN, "whenRevealed", undefined).state;
    const total = (state: ScenarioState): number => sumThreat(state, t);
    expect(total(done)).toBe(3);
    const emptied: ScenarioState = { ...done, seats: [{ ...done.seats[0], hand: done.seats[0].hand.slice(1) }, done.seats[1]] };
    expect(total(emptied)).toBe(2);
    expect(total(expireModifiers(done, ["endOfPhase"]))).toBe(3);
    expect(total(expireModifiers(done, ["endOfRound"]))).toBe(0);
  });
});

describe("903606:A:3 the Highlands' return option needs an attacker that is not in the staging area", () => {
  lineSpec("903606:A:3", "an attacker that attacks from the staging area leaves nothing to return, so the time option is the only one and its counter comes off", (effects) => {
    const t = at({ staging: ["f3"], active: ACTIVE, deck: [HIGHLANDS, "f0", "f0"], phase: "Encounter" }, { effects });
    const started = run(t, t.state, { verb: "AttackFromStaging", target: "self" }, { sourceId: idOf(t.state, "f3") });
    const done = fight(t, { state: started, steps: [] }, (state) => state.pendingAttack == null && state.window == null && state.stack.length === 0, { choose: (state) => (state.window?.kind === "choose" && state.window.options.includes("return") ? "return" : (state.window?.kind === "choose" ? (state.window.options[0] ?? "") : "")) });
    expect(done.state.cards[idOf(done.state, BATTLEFIELD)]?.resources).toBe(2);
  });
});

describe("903608:A:1 Gathering Forces cannot be canceled while a player holds 5 or more cards", () => {
  // The first player holds A Test of Will and Éowyn besides the hand: the cancel Response is offered against the When Revealed effect unless the card bars it.
  const canceled = (extraCards: number, effects?: Parameters<typeof tableFromLayout>[2]): boolean => {
    const hand = [{ code: "01050", seat: 0 } as const, ...Array.from({ length: extraCards }, () => ({ code: "filler", seat: 0 }) as const)];
    const t = tableFromLayout("the-antlered-crown", { heroes: [{ code: "01007", seat: 0, resources: 3 }], hand, deck: [GATHERING, "f0", "f0"], piles: { ravenDeck: [TRIBESMAN, PROWLER, WATCHER] }, phase: "Quest" }, { ...effects, extra: ["01050", "01007"] });
    const revealed = revealFromTop(t.state, t.ctx, GATHERING, []);
    return legalIntents(revealed.state, t.ctx).some((intent) => intent.type === "Trigger" && intent.effectId === "01050:response:1");
  };

  lineSpec("903608:A:1", "with 5 cards in a hand the effect cannot be canceled, and with 4 the cancel is offered", (effects) => {
    expect(canceled(3, { effects })).toBe(true);
    expect(canceled(4, { effects })).toBe(false);
  });
});

describe("903607:A:1 and the end of the round", () => {
  it("903607:A:1 the raise of the staging area's Threat ends at the end of the round", () => {
    const t = at({ hand: ["filler", "filler"], deckOf: FILLERS, deck: ["f0"], phase: "Quest" });
    const done = resolveRecords(t.state, t.ctx, TALISMAN, "whenRevealed", undefined).state;
    expect(sumThreat(done, t)).toBe(3);
    expect(sumThreat(expireModifiers(done, ["endOfRound"]), t)).toBe(0);
  });
});
