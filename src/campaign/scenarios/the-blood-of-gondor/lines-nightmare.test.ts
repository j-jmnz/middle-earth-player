// Rules: ats.hidden-cards, ats.hidden-cards-turn-faceup, faq.blood-of-gondor-hidden-cards, rr.then, rr.effects, rr.replacement-effects, rr.damage, rr.forced, mec109.archery, rr.defending-player (data/rules/entries.json); ledger lines 902602:A:3, 902603:A:2, 902605:A:1, 902605:A:2, 902605:A:3, 902606:A:1, 902606:A:2, 902607:A:2, 902608:A:1, 902608:A:2.
// The Nightmare cards of The Blood of Gondor that a spec row cannot show: the threat raised by each player's own hidden cards, the damage that would destroy Orc Trickster, Archery X as the highest hidden count, a treachery turned by Edge of Ithilien, the piles that run out under
// Mountains of Shadow and Sudden Onslaught, the heroes Surrounded by Shadow removes and the cards Sudden Onslaught turns and takes for each player. Each is played on the real table of the scene kit; a line's test runs again without the line's records and must fail there (`lineSpec`).
import { expect } from "vitest";

import { settle } from "../../../rules/engine/machine.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { archeryTotal } from "../../../rules/combat/archery.ts";
import { announce, answer, attack, resolve } from "../../../../test/harness/card-spec.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { idOf, run as runInstruction, statOf } from "../../../../test/harness/scene-kit.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { hiddenCodes, opened, takes, table } from "../../../../test/scenarios/the-blood-of-gondor/table.ts";
import { endOfRound } from "./audit-kit.ts";

const SCENARIO = "the-blood-of-gondor";
const NUMENOREAN = "902602";
const TRICKSTER = "902603";
const EDGE = "902605";
const MOUNTAINS = "902606";
const LATER_STAGE = "06118";
const cardOf = (state: ScenarioState, code: string) => state.cards[idOf(state, code)];
const hiddenCount = (state: ScenarioState, seat?: number): number => hiddenCodes(state, seat).length;

lineSpec("902602:A:3", "Forced: at the end of the round each player raises his threat by 1 for each hidden card in his own play area, while Black Númenorean is in the staging area", (effects) => {
  const round = (staged: boolean): ScenarioState => {
    const made = table({ seats: 2, phase: "Refresh", ...(staged ? { staging: [NUMENOREAN] } : {}), deck: ["f0", "f0", "f0", "f0", "f0"] }, effects);
    return endOfRound(made, takes(made, takes(made, made.state, 0, 2), 1)).state;
  };
  const apart = round(true);
  const plain = round(false);
  expect([(apart.seats[0]?.threat ?? 0) - (plain.seats[0]?.threat ?? 0), (apart.seats[1]?.threat ?? 0) - (plain.seats[1]?.threat ?? 0)]).toEqual([2, 1]);
});

lineSpec("902603:A:2", "Forced: damage that would destroy Orc Trickster is canceled and a random player takes it facedown as a hidden card, undamaged and not destroyed", (effects) => {
  const made = table({ seats: 2, engaged: [TRICKSTER], deck: ["f0", "f0"] }, effects);
  const id = idOf(made.state, TRICKSTER);
  // Orc Trickster has 2 hit points: 2 damage is lethal, and it is canceled before the card is destroyed.
  const settled = settle(opened(made).state, made.ctx, []);
  const hit = runInstruction(made, settled, { verb: "DamageCard", amount: 2, target: "self" }, { sourceId: id });
  const taken = hit.cards[id];
  expect(taken).toMatchObject({ zone: "setAside", face: "down", damage: 0 });
  expect([0, 1]).toContain(taken?.owner);
  expect(hiddenCodes(hit, taken?.owner)).toContain(TRICKSTER);
  expect(hit.seats.every((seat) => !seat.engaged.includes(id))).toBe(true);
  expect(hit.encounterDiscard).not.toContain(id);
});

lineSpec("902605:A:1", "Archery X, X the highest number of hidden cards in any one player's play area, not the total", (effects) => {
  const made = table({ seats: 2, staging: [EDGE], hidden: [{ code: "f0", seat: 0 }, { code: "f0", seat: 0 }, { code: "f0", seat: 1 }] }, effects);
  expect(statOf(made.state, made.ctx.cards, EDGE, "archery")).toBe(2);
  expect(archeryTotal(made.state, made.ctx.cards)).toBe(2);
});

lineSpec("902605:A:2", "X is the highest number of hidden cards in any player's play area, read again as the cards are taken", (effects) => {
  const made = table({ seats: 2, staging: [EDGE], deck: ["f0", "f0", "f0", "f0", "f0", "f0"] }, effects);
  expect(statOf(made.state, made.ctx.cards, EDGE, "archery")).toBe(0);
  const state = takes(made, takes(made, made.state, 1, 1), 0, 2);
  expect(statOf(state, made.ctx.cards, EDGE, "archery")).toBe(2);
  expect(statOf(takes(made, state, 1, 2), made.ctx.cards, EDGE, "archery")).toBe(3);
});

lineSpec("902605:A:3", "Shadow: the hidden card of his own turned faceup is a treachery, so the attacking enemy makes an additional attack after this one; a card that is no treachery gives none", (effects) => {
  const damage = (hidden: string) => cardOf(playedLayout(SCENARIO, { stage: LATER_STAGE, hidden: [hidden] }, attack("f3", { shadow: EDGE, undefended: true }), effects, true).run.state, "dh1")?.damage ?? 0;
  // f3 has Attack 1: undefended it deals 1; the additional attack deals 1 more.
  expect(damage("treachery")).toBe(2);
  expect(damage("place")).toBe(1);
});

lineSpec("902606:A:1", "Forced: while it is the active location, after a player turns 1 or more hidden cards faceup he takes 1 hidden card; as a staged location or with no card turned it does not", (effects) => {
  const taken = (layout: object, hidden: string[]) => hiddenCount(playedLayout(SCENARIO, { engaged: [NUMENOREAN], hidden, deck: ["f3"], ...layout }, announce("engaged", NUMENOREAN), effects, true).run.state);
  // Black Númenorean engages the player and turns his hidden card faceup (the enemy engages him); Mountains of Shadow then gives him the card on top.
  expect(taken({ active: MOUNTAINS }, ["f0"])).toBe(1);
  expect(taken({ staging: [MOUNTAINS] }, ["f0"])).toBe(0);
  expect(taken({ active: MOUNTAINS }, [])).toBe(0);
});

lineSpec("902606:A:2", "Shadow: with only 1 card left in the encounter deck and its discard pile the defending player may take 2 hidden cards and takes 1; with none left the attack is considered undefended", (effects) => {
  const done = (deck: string[]) => playedLayout(SCENARIO, { stage: LATER_STAGE, deck }, [attack("f3", { shadow: MOUNTAINS }), answer("take")], effects, true).run.state;
  expect(hiddenCount(done(["f0"]))).toBe(1);
  expect(hiddenCount(done(["f0", "f0"]))).toBe(2);
  // Both piles empty: "take 2 hidden cards" changes nothing, so the other choice is the only one: the attack is undefended and the hero takes 1 damage.
  const empty = playedLayout(SCENARIO, { stage: LATER_STAGE, deck: [] }, attack("f3", { shadow: MOUNTAINS }), effects, true).run.state;
  expect(hiddenCount(empty)).toBe(0);
  expect(cardOf(empty, "dh1")?.damage).toBe(1);
});

lineSpec("902607:A:2", "When Revealed: the player removes 1 hero from the quest for each hidden card he holds, choosing the heroes, as many as he has when fewer, and an ally stays committed", (effects) => {
  const questing = (hidden: string[]) => playedLayout(SCENARIO, { play: ["ally"], committed: ["dh1", "dh2", "ally"], hidden }, [resolve("902607", "whenRevealed"), answer("remove"), answer("dh2")], effects, true).run.state;
  const one = questing(["f0"]);
  expect([cardOf(one, "dh1")?.committed, cardOf(one, "dh2")?.committed, cardOf(one, "ally")?.committed]).toEqual([true, false, true]);
  const many = questing(["f0", "f0", "f0"]);
  expect([cardOf(many, "dh1")?.committed, cardOf(many, "dh2")?.committed, cardOf(many, "ally")?.committed]).toEqual([false, false, true]);
});

lineSpec("902607:A:2", "When Revealed: each player in turn takes 1 hidden card for each hero he controls that is committed to the quest", (effects) => {
  const done = playedLayout(SCENARIO, { seats: 2, committed: ["dh1", "dh2", "dh3"], deck: ["f0", "f0", "f0", "f0", "f0"] }, resolve("902607", "whenRevealed"), effects, true).run.state;
  expect([hiddenCount(done, 0), hiddenCount(done, 1)]).toEqual([2, 1]);
});

lineSpec("902608:A:1", "When Revealed: each player turns each hidden card in his play area faceup, then takes as many hidden cards as he turned", (effects) => {
  const done = playedLayout(SCENARIO, { seats: 2, hidden: [{ code: "f3", seat: 0 }, { code: "f0", seat: 0 }, { code: "f0", seat: 1 }], deck: ["f0", "f0", "f0", "f0"] }, resolve("902608", "whenRevealed"), effects, true).run.state;
  expect([hiddenCount(done, 0), hiddenCount(done, 1)]).toEqual([2, 1]);
  expect(cardOf(done, "f3")?.zone).toBe("engaged");
});

lineSpec("902608:A:2", "Shadow: when the take finds no card the turn does not happen (rr.then); with a card taken the player turns 1 hidden card", (effects) => {
  const done = (deck: string[], hidden: string[]) => playedLayout(SCENARIO, { stage: LATER_STAGE, hidden, deck }, attack("f0", { shadow: "902608" }), effects, true).run.state;
  // Both piles empty after the Shadow is dealt: nothing is taken, and the hidden card he held stays facedown.
  expect(hiddenCount(done([], ["f3"]))).toBe(1);
  expect(cardOf(done([], ["f3"]), "f3")?.zone).toBe("setAside");
  // With a card on top: he takes it (the deck is empty after) and then turns 1 of his 2 hidden cards, so 1 is left.
  const taken = done(["f0"], ["f3"]);
  expect(taken.encounterDeck).toHaveLength(0);
  expect(hiddenCount(taken)).toBe(1);
});
