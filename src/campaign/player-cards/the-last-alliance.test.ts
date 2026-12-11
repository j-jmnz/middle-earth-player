// Rules: rr.deckbuilding, rr.traits, rr.cost, rr.action, rr.attachment-cards, rr.setup (data/rules/entries.json), alep.faq-300085.
// The contract The Last Alliance (300085; A Long-extended Party, Children of Eorl, fan-made: docs/brief.md, Fan-made content), each printed line tested from the words on the card (data/printed/player-cards.json). The table kit is test/player-cards/alliance-kit.ts.
import { describe, expect, it } from "vitest";

import { lineSpec } from "../../../test/harness/line-spec.ts";
import { chooseIfAsked, endRound, hosts as hostsFor, play, stat } from "../../../test/harness/player-table.ts";
import { begin, idsOf, send, type Run, type Table } from "../../../test/harness/scene.ts";
import { ALLIANCE, CUSTODIAN, DUNEDAIN_HERO, FOR_GONDOR, G_ALLY, G_ALLY_2, G_HERO, G_HERO_2, LIGHT, R_ALLY, R_ALLY_2, R_HERO, SILVAN_HERO, base, withAlliance } from "../../../test/player-cards/alliance-kit.ts";
import { deckRulesOf, traitPairOf } from "../../catalog/deck-rules.ts";
import { deckSaveRefusal, type DeckSaveCard } from "../../catalog/deck-save.ts";
import { EFFECTS } from "../../effects/index.ts";
import { fixtureDefinition } from "../../rules/core/test-fixture.ts";
import { flagged } from "../../rules/core/state.ts";
import { moveCard } from "../../rules/core/zones.ts";
import { startScenario } from "../../rules/engine/reduce.ts";
import { playCost } from "../../rules/player/attach.ts";

const fact = (typeCode: string, traits: string[] | null, name: string): DeckSaveCard => ({ name, typeCode, sphereCode: "neutral", deckLimit: null, deckLegal: true, traits: traits ? `${traits.join(". ")}.` : null });
const FACTS = (): Map<string, DeckSaveCard> =>
  new Map<string, DeckSaveCard>([
    [ALLIANCE, fact("contract", null, "The Last Alliance")],
    ["g1", fact("hero", ["Gondor", "Noble"], "G1")],
    ["r1", fact("hero", ["Ranger", "Dúnedain"], "R1")],
    ["both", fact("hero", ["Gondor", "Ranger"], "Both")],
    ["none", fact("ally", ["Rohan"], "None")],
    ...[0, 1, 2, 3].flatMap((index): [string, DeckSaveCard][] => [[`ga${index}`, fact("ally", ["Gondor", "Soldier"], `GA${index}`)], [`ra${index}`, fact("ally", ["Ranger"], `RA${index}`)]]),
  ]);
// `count` copies of the allies with this prefix, at most 3 of each title.
const allies = (prefix: "ga" | "ra", count: number): [string, number][] => Array.from({ length: Math.ceil(count / 3) }, (_, index): [string, number] => [`${prefix}${index}`, Math.min(3, count - index * 3)]);

describe("The Last Alliance (300085:A:1): two traits split the heroes and the allies", () => {
  // "Each of your starting heroes and each ally in your deck must have either the printed A or B trait, but cannot have both. You must have at least 1 starting hero and 10 allies in your deck with each trait." (alep.faq-300085: a card with both is no choice.)
  lineSpec("300085:A:1", "The Last Alliance: each hero and ally has one of the two traits, 1 hero and 10 allies of each", (effects) => {
    const rules = deckRulesOf(effects, [ALLIANCE]);
    const check = (heroes: string[], deck: [string, number][]) => deckSaveRefusal(heroes, [{ code: ALLIANCE, count: 1 }, ...deck.map(([code, count]) => ({ code, count }))], FACTS(), [], rules, 1)?.rule ?? "no refusal";
    expect(check(["g1", "r1"], [...allies("ga", 10), ...allies("ra", 10)])).toBe("no refusal");
    // 9 allies of one trait, no hero of the other trait, a hero with both, an ally with neither.
    for (const refused of [check(["g1", "r1"], [...allies("ga", 10), ...allies("ra", 9)]), check(["g1"], [...allies("ga", 10), ...allies("ra", 10)]), check(["g1", "both"], [...allies("ga", 10), ...allies("ra", 10)]), check(["g1", "r1"], [...allies("ga", 10), ...allies("ra", 10), ["none", 1]])]) expect(refused).toMatch(/Two traits must split/);
  });

  // The pair the deck meets the rule with is the pair the game reads (alphabetical when several do).
  lineSpec("300085:A:1", "The Last Alliance: the pair of traits is read from the deck", (effects) => {
    const rules = deckRulesOf(effects, [ALLIANCE]);
    const rule = rules.find((one) => one.kind === "twoTraits");
    expect(rule).toBeDefined();
    if (rule?.kind !== "twoTraits") return;
    expect(traitPairOf(rule, ["g1", "r1"], [...allies("ga", 10), ...allies("ra", 10)].map(([code, count]) => ({ code, count })), FACTS())).toEqual(["Gondor", "Ranger"]);
    expect(traitPairOf(rule, ["g1", "r1"], [...allies("ga", 10), ...allies("ra", 9)].map(([code, count]) => ({ code, count })), FACTS())).toBeNull();
  });
});

describe("The Last Alliance (300085:B:1): the first ally of the other trait played this round costs 1 less", () => {
  const scene = { heroes: [{ code: G_HERO, seat: 0 }, { code: G_HERO_2, seat: 0 }, { code: R_HERO, seat: 0 }], allies: [{ code: G_ALLY, seat: 0 }], hand: [{ code: R_ALLY, seat: 0 }, { code: R_ALLY_2, seat: 0 }, { code: G_ALLY_2, seat: 0 }] };
  const costOf = (tab: Table, state: Run["state"], id: string) => playCost(state, id, 0, tab.ctx);
  // "While you control more A characters than B characters, reduce the cost of the first B ally you play this round by 1, and vice versa.": 2 Gondor heroes and a Gondor ally against 1 Ranger hero make the first Ranger ally cost 1 (2 printed); the Gondor ally and a second Ranger ally pay 2.
  lineSpec("300085:B:1", "The Last Alliance: the first ally of the less numerous trait costs 1 less, a second one this round does not", (effects) => {
    const tab = withAlliance(effects, scene);
    const [first, second] = [idsOf(tab, R_ALLY), idsOf(tab, R_ALLY_2)];
    expect(costOf(tab, tab.state, first)).toBe(1);
    expect(costOf(tab, tab.state, idsOf(tab, G_ALLY_2))).toBe(2);
    const played = play(begin(tab.state), tab, first);
    expect(costOf(tab, played.state, second)).toBe(2);
    // Next round the reduction is back.
    const next = endRound(played.state, tab);
    expect(costOf(tab, next.state, second)).toBe(1);
  });

  // "and vice versa": more Ranger characters than Gondor characters reduce the first Gondor ally, not a Ranger ally; equal numbers reduce none.
  lineSpec("300085:B:1", "The Last Alliance: and vice versa, and none when the numbers are equal", (effects) => {
    const rangers = withAlliance(effects, { heroes: [{ code: R_HERO, seat: 0 }, { code: G_HERO, seat: 0 }], allies: [{ code: R_ALLY, seat: 0 }], hand: [{ code: R_ALLY_2, seat: 0 }, { code: G_ALLY, seat: 0 }] });
    expect(costOf(rangers, rangers.state, idsOf(rangers, G_ALLY))).toBe(1);
    expect(costOf(rangers, rangers.state, idsOf(rangers, R_ALLY_2))).toBe(2);
    const even = withAlliance(effects, { heroes: [{ code: R_HERO, seat: 0 }, { code: G_HERO, seat: 0 }], hand: [{ code: R_ALLY_2, seat: 0 }, { code: G_ALLY, seat: 0 }] });
    expect(costOf(even, even.state, idsOf(even, G_ALLY))).toBe(2);
    expect(costOf(even, even.state, idsOf(even, R_ALLY_2))).toBe(2);
  });
});

describe("The Last Alliance (300085:B:2): a card reads \"A or B\" until the end of the round", () => {
  const mark = (tab: Table, cardId: string): Run => {
    let run = send(begin(tab.state), { type: "Trigger", cardId: idsOf(tab, ALLIANCE), effectId: "300085:action:1" }, tab.ctx);
    run = chooseIfAsked(run, tab, "hand");
    return run.state.window?.kind === "choose" ? send(run, { type: "Choose", optionId: cardId }, tab.ctx) : run;
  };
  // "Replace each printed instance of A or B in that card's ability text": Light of Valinor (Attach to a Noldor or Silvan hero) in hand, with Silvan and Dúnedain the two traits, may then go on the Dúnedain hero too (alep.faq-300085).
  lineSpec("300085:B:2", "The Last Alliance: a card in hand reads its Trait words as A or B, and the contract exhausts", (effects) => {
    const tab = withAlliance(effects, { heroes: [{ code: SILVAN_HERO, seat: 0 }, { code: DUNEDAIN_HERO, seat: 0 }], hand: [{ code: LIGHT, seat: 0 }] }, ["Silvan", "Dúnedain"]);
    const light = idsOf(tab, LIGHT);
    expect(hostsFor(tab, light)).toEqual([idsOf(tab, SILVAN_HERO)]);
    const run = mark(tab, light);
    expect(run.state.cards[idsOf(tab, ALLIANCE)]?.exhausted).toBe(true);
    expect(hostsFor(tab, light, run.state)).toEqual([idsOf(tab, SILVAN_HERO), idsOf(tab, DUNEDAIN_HERO)].sort());
    const played = play(run, tab, light, idsOf(tab, DUNEDAIN_HERO));
    expect(played.state.cards[light]?.host).toBe(idsOf(tab, DUNEDAIN_HERO));
  });

  // "Replace ... with 'A or B' until the end of the round": For Gondor! (all Gondor characters also get +1 Defense) played after the mark gives the Ranger hero +1 Defense too; unmarked, only the Gondor hero. The mark ends with the round.
  lineSpec("300085:B:2", "The Last Alliance: the event's Gondor characters become Gondor or Ranger characters until the end of the round", (effects) => {
    const scene = { heroes: [{ code: G_HERO, seat: 0 }, { code: R_HERO, seat: 0 }], hand: [{ code: FOR_GONDOR, seat: 0 }] };
    const plain = withAlliance(effects, scene);
    const unmarked = play(begin(plain.state), plain, idsOf(plain, FOR_GONDOR));
    expect(stat(unmarked.state, plain, idsOf(plain, R_HERO), "defense")).toBe(1);
    expect(stat(unmarked.state, plain, idsOf(plain, G_HERO), "defense")).toBe(2);
    const tab = withAlliance(effects, scene);
    const run = mark(tab, idsOf(tab, FOR_GONDOR));
    const played = play(run, tab, idsOf(tab, FOR_GONDOR));
    expect(stat(played.state, tab, idsOf(tab, R_HERO), "defense")).toBe(2);
    expect(stat(played.state, tab, idsOf(tab, G_HERO), "defense")).toBe(2);
    // The mark stays on the card in the discard pile and ends with the round.
    expect(played.state.cards[idsOf(tab, FOR_GONDOR)]?.zone).toBe("discard");
    expect(flagged(played.state, idsOf(tab, FOR_GONDOR), "allianceWiden")).toBe(true);
    expect(flagged(endRound(played.state, tab).state, idsOf(tab, FOR_GONDOR), "allianceWiden")).toBe(false);
  });

  // "Lower the cost to play Citadel Custodian by 1 for each Gondor ally in play": marked in hand, a Ranger ally counts as well.
  lineSpec("300085:B:2", "The Last Alliance: a card in hand counts the characters of both traits", (effects) => {
    const tab = withAlliance(effects, { heroes: [{ code: G_HERO, seat: 0 }], allies: [{ code: G_ALLY, seat: 0 }, { code: R_ALLY, seat: 0 }], hand: [{ code: CUSTODIAN, seat: 0 }] });
    const custodian = idsOf(tab, CUSTODIAN);
    expect(playCost(tab.state, custodian, 0, tab.ctx)).toBe(4);
    const run = mark(tab, custodian);
    expect(playCost(run.state, custodian, 0, tab.ctx)).toBe(3);
  });

  // "That information would be lost if ... shuffled back into the player's deck" (alep.faq-300085): a card that goes into the deck loses the mark; the discard pile and the hand keep it.
  lineSpec("300085:B:2", "The Last Alliance: the mark is kept in a hand and a discard pile and lost in a deck, until the end of the round", (effects) => {
    const tab = withAlliance(effects, { heroes: [{ code: G_HERO, seat: 0 }], hand: [{ code: CUSTODIAN, seat: 0 }] });
    const custodian = idsOf(tab, CUSTODIAN);
    const run = mark(tab, custodian);
    expect(flagged(run.state, custodian, "allianceWiden")).toBe(true);
    expect(flagged(moveCard(run.state, custodian, { zone: "discard", seat: 0 }), custodian, "allianceWiden")).toBe(true);
    expect(flagged(moveCard(run.state, custodian, { zone: "deck", seat: 0 }), custodian, "allianceWiden")).toBe(false);
    expect(flagged(endRound(run.state, tab).state, custodian, "allianceWiden")).toBe(false);
  });
});

describe("The Last Alliance (300085:A:1): the pair reaches the game", () => {
  // The Setup writes each seat's pair from StartSeat.traits; a seat with none has none.
  it("300085:A:1 The Last Alliance: the start keeps the two traits of each seat", () => {
    const dealt = startScenario(
      { seatCount: 2, seed: 3, threatModifier: 0, definition: fixtureDefinition(["stage"]), seats: [{ heroes: [G_HERO], deck: [ALLIANCE], traits: ["Gondor", "Ranger"] }, { heroes: [R_HERO], deck: [] }], encounterDeck: [], questDeck: ["stage"] },
      { effects: EFFECTS, cards: base.cards },
    );
    expect(dealt.traitPairs).toEqual([["Gondor", "Ranger"], null]);
  });
});
