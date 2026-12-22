// Rules: rr.deckbuilding, rr.victory, rr.play-and-put-into-play, rr.multiple-defenders (data/rules/entries.json).
// Fulfil Your Oath and the Oathbreaker allies of Fangs in the Dark (309039 to 309041, 309049; A Long-extended Party, fan-made: docs/brief.md, Fan-made content), each printed line tested from the words on the card (data/printed/player-cards.json).
import { describe, expect, it } from "vitest";

import { lineSpec } from "../../../test/harness/line-spec.ts";
import { attacking, canPlay as canPlayCard, choices, destroyed, discarded, fillers, passAll, play, triggers } from "../../../test/harness/player-table.ts";
import { begin, idsOf, send } from "../../../test/harness/scene.ts";
import { ARMY, BRUTE, CARD, CROWS, DWELLER, FOE, KING, LEADER, MAN_OF_MOUNTAIN, OATH, OATHBREAKER, WARRIOR, pickEach, started, table, trigger } from "../../../test/player-cards/fitd-kit.ts";
import type { Effect } from "../../catalog/boundary.ts";
import { deckSaveRefusal } from "../../catalog/deck-save.ts";
import { deckRulesOf, onePlayerCodes } from "../../catalog/deck-rules.ts";
import type { DeckSaveCard } from "../../catalog/deck-save.ts";
import { EFFECTS } from "../../effects/index.ts";
import { flagged } from "../../rules/core/state.ts";
import { attachTo, spawn } from "../../rules/core/zones.ts";
import { syncConstants } from "../../rules/interpret/constants.ts";
import { matchesPick } from "../../rules/interpret/pick.ts";
import { settle } from "../../rules/engine/machine.ts";
import { queueEvent } from "../../rules/windows/queue.ts";

const FEAR_ATTACHMENT = { type: "attachment", control: "any", trait: "Fear", hostedBy: "enemy" } as const;
const FACTS = (): Map<string, DeckSaveCard> => new Map<string, DeckSaveCard>([
  ["h", { name: "H", typeCode: "hero", sphereCode: "tactics", deckLimit: null, deckLegal: true, traits: null }],
  [OATH, { name: "Fulfil Your Oath", typeCode: "player-side-quest", sphereCode: "leadership", deckLimit: 1, deckLegal: true, traits: null }],
  [OATHBREAKER, { name: "Oathbreaker", typeCode: "ally", sphereCode: "neutral", deckLimit: 3, deckLegal: true, traits: "Oathbreaker." }],
  [CARD, { name: "Card", typeCode: "event", sphereCode: "leadership", deckLimit: 3, deckLegal: true, traits: null }],
]);

describe("Fulfil Your Oath (309049:A:1)", () => {
  // "Limit 1 per deck. Cannot be included in your deck unless you also include at least 3 Oathbreaker cards in your deck.": with 2 Oathbreaker cards the deck is refused, with 3 it is not.
  lineSpec("309049:A:1", "Fulfil Your Oath: needs at least 3 Oathbreaker cards in the deck", (effects) => {
    const rules = deckRulesOf(effects, [OATH]);
    const two = deckSaveRefusal(["h"], [{ code: OATH, count: 1 }, { code: OATHBREAKER, count: 2 }, { code: CARD, count: 3 }], FACTS(), [], rules, 1);
    expect(two).not.toBeNull();
    const three = deckSaveRefusal(["h"], [{ code: OATH, count: 1 }, { code: OATHBREAKER, count: 3 }, { code: CARD, count: 3 }], FACTS(), [], rules, 1);
    expect(three).toBeNull();
  });

  // "Cannot be included in your deck if another player has included this card in their deck.": the card is one only one player's deck may hold (loadout check).
  lineSpec("309049:A:1", "Fulfil Your Oath: no other player's deck may include it", (effects) => {
    expect([...onePlayerCodes(effects)]).toContain(OATH);
  });

  // "Limit 1 per deck.": the deck limit is 1.
  lineSpec("309049:A:1", "Fulfil Your Oath: limit 1 per deck", (effects) => {
    expect(effects.some((effect) => effect.cardCode === OATH && effect.instructions.some((instruction) => instruction.verb === "DeckLimit" && instruction.copies === 1))).toBe(true);
  });
});

describe("Fulfil Your Oath (309049:A:2)", () => {
  const deck = [OATH, ...fillers(CARD, 30).map((entry) => entry.code)];
  // "Setup: Put this quest into play from your deck, this side up, and shuffle your deck. If Aragorn is in play, place 3 progress on this quest.": the quest lies in the staging area; with Aragorn it holds 3 progress.
  lineSpec("309049:A:2", "Fulfil Your Oath: Setup puts it into play from the deck, 3 progress with Aragorn in play", (effects) => {
    const plain = started(effects, [{ heroes: [WARRIOR], deck }]);
    const quest = Object.values(plain.state.cards).find((card) => card.code === OATH)!;
    expect(quest.zone).toBe("staging");
    expect(quest.progress).toBe(0);
    expect(plain.state.seats[0]?.deck).not.toContain(quest.id);
    const aragorn = started(effects, [{ heroes: ["01001", WARRIOR], deck }]);
    expect(Object.values(aragorn.state.cards).find((card) => card.code === OATH)?.progress).toBe(3);
  });

  // "If Aragorn is in play": a condition, not a count, so two Aragorn in play (two players' heroes) still give 3 progress once.
  it("309049:A:2 Fulfil Your Oath: two Aragorn in play still place 3 progress", () => {
    const two = started(EFFECTS, [{ heroes: ["01001", WARRIOR], deck }, { heroes: ["01001", LEADER], deck: fillers(CARD, 30).map((entry) => entry.code) }]);
    expect(Object.values(two.state.cards).find((card) => card.code === OATH)?.progress).toBe(3);
  });
});

// The quest is in the victory display and its defeat is announced: the Forced flips it, then the flip is heard.
function defeated(effects: readonly (typeof EFFECTS)[number][], extra: Parameters<typeof table>[1] = {}) {
  const tab = table(effects, { heroes: [{ code: WARRIOR, seat: 0 }], victory: [OATH], ...extra });
  const quest = idsOf(tab, OATH);
  const event = queueEvent({ ...tab.state, window: null }, { trigger: "questDefeated", seat: 0, cardId: quest, subject: quest });
  return { tab, quest, state: settle(event, tab.ctx, []) };
}

describe("Fulfil Your Oath (309049:A:3, B:1)", () => {
  // "Forced: After this card is added to the victory display, flip it over.": its side B is up afterwards.
  lineSpec("309049:A:3", "Fulfil Your Oath: it flips over when it is added to the victory display", (effects) => {
    const { state, quest } = defeated(effects);
    expect(state.cards[quest]?.face).not.toBe(table(effects, { victory: [OATH] }).state.cards[quest]?.face);
  });

  // "Response: After this side is flipped faceup in the victory display, choose a player. That player searches their hand and deck for up to 3 Oathbreaker allies, puts those allies into play, and shuffles their deck.":
  lineSpec("309049:B:1", "Fulfil Your Oath: the chosen player puts up to 3 Oathbreaker allies from the hand and deck into play", (effects) => {
    const { tab, quest, state } = defeated(effects, { hand: [{ code: OATHBREAKER, seat: 0 }], playerDeck: [{ code: OATHBREAKER, seat: 0 }, { code: OATHBREAKER, seat: 0 }, { code: OATHBREAKER, seat: 0 }, { code: CARD, seat: 0 }] });
    expect(triggers(state, tab)).toContain("309049:response:1");
    let run = trigger({ state, steps: [] }, tab, quest, "309049:response:1");
    for (let guard = 0; guard < 12 && run.state.window?.kind === "choose"; guard += 1) {
      const offered = choices(run.state, tab);
      run = send(run, { type: "Choose", optionId: offered.find((option) => option === "seat:0") ?? offered.find((option) => option === "hand") ?? offered.find((option) => option === "deck") ?? offered[0] ?? "" }, tab.ctx);
    }
    const inPlay = Object.values(run.state.cards).filter((card) => card.code === OATHBREAKER && card.zone === "play");
    expect(inPlay.length).toBe(3);
    expect(run.state.seats[0]?.hand.some((id) => run.state.cards[id]?.code === OATHBREAKER)).toBe(false);
  });
});

describe("Fulfil Your Oath (309049:B:2)", () => {
  // "While this quest is in the victory display, any player can play Oathbreaker allies in their discard pile as if they were in their hand by also raising their own threat by 1 as an additional cost. (Limit 3 times per round for each player.)":
  // with side B up in the victory display, the Oathbreaker allies in the discard pile are playable, each play raises the threat by 1, the fourth in a round is refused; side A up grants nothing.
  const grantCheck = (effects: readonly Effect[]) => {
    const scene = { start: "planning" as const, heroes: [{ code: LEADER, seat: 0 }] };
    const { tab, ids } = discarded(table(effects, { ...scene, victory: [OATH] }), [[OATHBREAKER, 0], [OATHBREAKER, 0], [OATHBREAKER, 0], [OATHBREAKER, 0], [CARD, 0]]);
    const quest = idsOf(tab, OATH);
    const state = settle(queueEvent({ ...tab.state, window: null }, { trigger: "questDefeated", seat: 0, cardId: quest, subject: quest }), tab.ctx, []);
    const flipped = begin({ ...state, window: { kind: "pass" }, mode: "planning", phase: "Planning", activeSeat: 0 });
    const inDiscard = (run: { state: typeof state }) => run.state.seats[0]!.discard.filter((id) => run.state.cards[id]?.code === OATHBREAKER);
    let run = flipped;
    const start = run.state.seats[0]?.threat ?? 0;
    for (let index = 0; index < 3; index += 1) {
      const next = inDiscard(run)[0];
      expect(next).toBeDefined();
      run = play(run, tab, next!);
      expect(run.state.cards[next!]?.zone).toBe("play");
      expect(run.state.seats[0]?.threat).toBe(start + index + 1);
    }
    expect(inDiscard(run).length).toBe(1);
    expect(canPlayCard(run.state, tab, inDiscard(run)[0]!)).toBe(false);
    expect(canPlayCard(begin(tab.state).state, tab, ids[0]!)).toBe(false);
  };
  lineSpec("309049:B:2", "Fulfil Your Oath: plays Oathbreaker allies from the discard pile, threat +1 each, 3 times per round", grantCheck);
  it("309049:constant:2 the fourth play is refused again in the round", () => grantCheck(EFFECTS));
});

describe("Dweller of Dunharrow and Man of the Mountain (309039:A:2, 309040:A:2)", () => {
  // "Action: Attach to an enemy. Counts as a Fear attachment with the text: "Attached enemy cannot be dealt shadow cards."": the ally attaches to the enemy, counts as a Fear attachment, and the enemy is dealt no shadow card.
  lineSpec("309039:A:2", "Dweller of Dunharrow: attaches to an enemy as a Fear attachment, the enemy cannot be dealt shadow cards", (effects) => {
    const tab = table(effects, { heroes: [{ code: WARRIOR, seat: 0 }], allies: [{ code: DWELLER, seat: 0 }], engaged: [{ code: FOE, seat: 0 }] });
    const dweller = idsOf(tab, DWELLER);
    const foe = idsOf(tab, FOE);
    expect(triggers(tab.state, tab)).toContain("309039:action:1");
    const run = trigger(begin(tab.state), tab, dweller, "309039:action:1");
    expect(run.state.cards[dweller]?.host).toBe(foe);
    expect(run.state.cards[dweller]?.zone).toBe("play");
    expect(matchesPick(run.state, dweller, FEAR_ATTACHMENT, { seat: 0, sourceId: null }, tab.ctx)).toBe(true);
    expect(flagged(run.state, foe, "noShadowDealt")).toBe(true);
    expect(flagged(tab.state, foe, "noShadowDealt")).toBe(false);
  });

  // "Action: Attach to an enemy. Counts as a Fear attachment with the text: "Treat all Forced effects in the attached enemy's text box as blank."": the enemy hears no Forced effect.
  lineSpec("309040:A:2", "Man of the Mountain: attaches to an enemy as a Fear attachment, the enemy's Forced effects are blank", (effects) => {
    const tab = table(effects, { heroes: [{ code: WARRIOR, seat: 0 }], allies: [{ code: MAN_OF_MOUNTAIN, seat: 0 }], engaged: [{ code: FOE, seat: 0 }] });
    const man = idsOf(tab, MAN_OF_MOUNTAIN);
    const foe = idsOf(tab, FOE);
    const run = trigger(begin(tab.state), tab, man, "309040:action:1");
    expect(run.state.cards[man]?.host).toBe(foe);
    expect(matchesPick(run.state, man, FEAR_ATTACHMENT, { seat: 0, sourceId: null }, tab.ctx)).toBe(true);
    expect(flagged(run.state, foe, "cannotTriggerForced")).toBe(true);
    expect(flagged(tab.state, foe, "cannotTriggerForced")).toBe(false);
  });
});

describe("Man of the Mountain on Eastern Crows (309040:A:2, alep.faq-309040)", () => {
  // alep.faq-309040: the Crows' Forced effect triggers after they are destroyed, when the attachment is off them, so it is not blank and they shuffle themselves back.
  it("309040:A:2 alep.faq-309040: the destroyed Eastern Crows still shuffle back into the encounter deck", () => {
    const tab = table(EFFECTS, { heroes: [{ code: WARRIOR, seat: 0 }], allies: [{ code: MAN_OF_MOUNTAIN, seat: 0 }], engaged: [{ code: CROWS, seat: 0 }] });
    const [man, crows] = [idsOf(tab, MAN_OF_MOUNTAIN), idsOf(tab, CROWS)];
    const attached = trigger(begin(tab.state), tab, man, "309040:action:1");
    expect(flagged(attached.state, crows, "cannotTriggerForced")).toBe(true);
    const done = passAll(destroyed(attached.state, tab, crows), tab.ctx);
    expect(done.state.encounterDeck).toContain(crows);
  });
});

describe("King of the Dead (309041:A:2)", () => {
  const strikeAttack = (run: { steps: readonly { kind: string; side?: string; attack?: number }[] }): number[] => run.steps.flatMap((step) => (step.kind === "strike" && step.side === "player" ? [step.attack ?? 0] : []));
  // "Oathbreaker characters get +2 Attack while attacking an enemy with a Fear attachment.": the Oathbreaker ally attacking the enemy that carries a Fear attachment strikes with +2, the same ally attacking an enemy with none does not.
  lineSpec("309041:A:2", "King of the Dead: Oathbreaker characters get +2 Attack while attacking an enemy with a Fear attachment", (effects) => {
    const tab = table(effects, { heroes: [{ code: WARRIOR, seat: 0 }], allies: [{ code: KING, seat: 0 }, { code: OATHBREAKER, seat: 0 }], engaged: [{ code: FOE, seat: 0 }, { code: BRUTE, seat: 0 }] });
    const oath = idsOf(tab, OATHBREAKER);
    const dweller = spawn(tab.state, DWELLER, { zone: "play", seat: 0 });
    const fearful = syncConstants(attachTo(dweller.state, dweller.id, idsOf(tab, FOE)), tab.ctx);
    const strike = (enemy: string) => passAll(send(begin(attacking(fearful)), { type: "DeclareAttackers", enemyId: enemy, attackerIds: [oath] }, tab.ctx), tab.ctx, { responses: true });
    expect(strikeAttack(strike(idsOf(tab, FOE)))).toEqual([1 + 2]);
    expect(strikeAttack(strike(idsOf(tab, BRUTE)))).toEqual([1]);
  });

  // "Oathbreaker characters get +2": each Oathbreaker that attacks the Fear enemy gets it, King of the Dead among them.
  it("309041:A:2 King of the Dead: every attacking Oathbreaker character gets +2 Attack", () => {
    const tab = table(EFFECTS, { heroes: [{ code: WARRIOR, seat: 0 }], allies: [{ code: KING, seat: 0 }, { code: OATHBREAKER, seat: 0 }], engaged: [{ code: FOE, seat: 0 }, { code: BRUTE, seat: 0 }] });
    const dweller = spawn(tab.state, DWELLER, { zone: "play", seat: 0 });
    const fearful = syncConstants(attachTo(dweller.state, dweller.id, idsOf(tab, FOE)), tab.ctx);
    const strike = (enemy: string) => strikeAttack(passAll(send(begin(attacking(fearful)), { type: "DeclareAttackers", enemyId: enemy, attackerIds: [idsOf(tab, OATHBREAKER), idsOf(tab, KING)] }, tab.ctx), tab.ctx, { responses: true })).sort();
    const plain = strike(idsOf(tab, BRUTE));
    // The attackers strike together: the total Attack is the sum of both, +2 for each.
    expect(strike(idsOf(tab, FOE))).toEqual(plain.map((attack) => attack + 4));
  });
});

describe("Army of the Dead (309044:A:1, A:2)", () => {
  // "Play only if Fulfil Your Oath is in the victory display.": the event is playable with the quest in the display and not without it.
  lineSpec("309044:A:1", "Army of the Dead: play only if Fulfil Your Oath is in the victory display", (effects) => {
    const without = table(effects, { start: "planning", heroes: [{ code: LEADER, seat: 0 }], hand: [{ code: ARMY, seat: 0 }] });
    expect(canPlayCard(begin(without.state).state, without, idsOf(without, ARMY))).toBe(false);
    const withOath = table(effects, { start: "planning", heroes: [{ code: LEADER, seat: 0 }], hand: [{ code: ARMY, seat: 0 }], victory: [OATH] });
    expect(canPlayCard(begin(withOath.state).state, withOath, idsOf(withOath, ARMY))).toBe(true);
  });

  // "Action: Choose an enemy with a Fear attachment you control. Deal 2 damage to the enemy and return that attachment to your play area as an ally, if able. Repeat this effect any number of times. Remove Army of the Dead from the game.":
  // two enemies carry a Fear attachment, both are chosen: each takes 2 damage and its attachment is an ally again; the event leaves the game.
  lineSpec("309044:A:2", "Army of the Dead: damages each chosen enemy by 2, returns the Fear attachments as allies, removes the event from the game", (effects) => {
    const tab = table(effects, { heroes: [{ code: LEADER, seat: 0 }], hand: [{ code: ARMY, seat: 0 }], victory: [OATH], engaged: [{ code: FOE, seat: 0 }, { code: BRUTE, seat: 0 }], allies: [{ code: DWELLER, seat: 0 }, { code: MAN_OF_MOUNTAIN, seat: 0 }] });
    const [foe, brute] = [idsOf(tab, FOE), idsOf(tab, BRUTE)];
    const [dweller, man] = [idsOf(tab, DWELLER), idsOf(tab, MAN_OF_MOUNTAIN)];
    const attached = syncConstants(attachTo(attachTo(tab.state, dweller, foe), man, brute), tab.ctx);
    const army = idsOf(tab, ARMY);
    let run = play(begin(attached), { ...tab, state: attached }, army);
    run = pickEach(run, tab, [dweller, man]);
    expect(run.state.cards[foe]?.damage).toBe(2);
    expect(run.state.cards[brute]?.damage).toBe(2);
    expect(run.state.cards[dweller]?.host).toBeNull();
    expect(run.state.cards[man]?.host).toBeNull();
    expect(run.state.cards[dweller]?.zone).toBe("play");
    expect(run.state.cards[army]?.zone).toBe("removed");
  });
});

describe("Oathbreaker allies (309039:A:1, 309040:A:1, 309041:A:1)", () => {
  // "Cannot enter play unless Fulfil Your Oath is in the victory display.": the ally is not playable until the quest is in the victory display, then it is.
  for (const code of [DWELLER, MAN_OF_MOUNTAIN, KING]) {
    lineSpec(`${code}:A:1`, `${code}: cannot enter play unless Fulfil Your Oath is in the victory display`, (effects) => {
      const without = table(effects, { start: "planning", heroes: [{ code: LEADER, seat: 0 }], hand: [{ code, seat: 0 }] });
      expect(canPlayCard(begin(without.state).state, without, idsOf(without, code))).toBe(false);
      const withOath = table(effects, { start: "planning", heroes: [{ code: LEADER, seat: 0 }], hand: [{ code, seat: 0 }], victory: [OATH] });
      expect(canPlayCard(begin(withOath.state).state, withOath, idsOf(withOath, code))).toBe(true);
    });
  }
  it("309039:constant:1 the three Oathbreakers share the printed bar", () => {
    expect(EFFECTS.filter((effect) => effect.lines.some((line) => /^30903[9]|^30904[01]/.test(line) && line.endsWith(":A:1")) && effect.instructions.some((instruction) => instruction.verb === "CannotEnterUnless")).length).toBe(3);
  });
});

