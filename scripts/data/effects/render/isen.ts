// The pieces Blood in the Isen adds (src/catalog/families/isen.ts, engine src/rules/families/eorl/isen/): the templates of its verbs and of the three eorl verbs its Dunlending Warriors use, the words of the `isen` condition, the amount `fordsShortfall`, the pick key `hostedBy` and the stat flags, with the samples read-fields.test.ts checks them with.
import { str, type Obj } from "./kit.ts";
import { amt, pck, type ConditionTemplates, type Samples, type Templates } from "./family-kit.ts";

export const ISEN_TEMPLATES: Templates = {
  PlaceFordsTokens: (i, ctx) => ({
    text: `${amt(i.amount, ctx)} resource token(s) are placed on the Fords objective, on whichever side is up: first, while a card holds placementTax (Grimrede), the first player decides for the group whether each player deals 1 damage to an undamaged character they control (all or none, open only when every player has one) or the number is 1 less, not asked when the cap would leave the same tokens either way; then, with side A up, the tokens that would take it above the least cap the table holds (Narrow Crossing: 10 with West Bank, 15 in stage 2B) are not placed${i.taxed === true ? " (the tax is answered: the placement goes on to the cap)" : ""}`,
    read: ["amount", "taxed"],
  }),
  RemoveFordsTokens: (i, ctx) => ({ text: `up to ${amt(i.amount, ctx)} resource token(s) are removed from the Fords objective; with side B up and a card in play that holds removalToSelf (Ealdwulf), each token moves to that card instead`, read: ["amount"] }),
  FlipFords: () => ({ text: "the Fords objective is turned over to its other side, keeping its resource tokens", read: [] }),
  DiscardKinds: (i) => ({
    text: `the first player must choose ${str(i.count)} different things they control to discard, among: 1 resource (from a hero's pool), 1 ally, 1 character attachment, 1 enemy attachment, 1 location attachment, 1 player side quest in the staging area, and 1 random card from their hand (only a thing they can discard may be chosen; with fewer available they discard what they can); the things are chosen first and then discarded together${Array.isArray(i.kinds) ? ` (engine use: chosen so far ${i.kinds.map(str).join(", ") || "none"})` : ""}`,
    read: ["count", "kinds"],
  }),
  DiscardAnyCharacters: () => ({ text: "the acting player may discard characters they control, choosing one at a time and stopping when they like", read: [] }),
  DamageEachRaiseByTrait: (i, ctx) => ({
    text: `the acting player deals ${str(i.amount)} damage to each ${pck(i.pick, ctx)}, then raises their threat by 1 for each of them with the trait ${str(i.trait)} that took the damage (a card the damage destroyed counts; one whose damage was prevented does not)`,
    read: ["pick", "amount", "trait"],
  }),
  // The three eorl verbs of the Dunlending Warriors (src/rules/families/eorl/engage.ts).
  DiscardHeldCopies: () => ({ text: "each other copy of the card last discarded at random (same title and card type) that lies in the acting player's hand or in play under their control is discarded", read: [] }),
  EngageRandomPlayer: () => ({ text: "this enemy engages a player chosen at random among the players still in the game (no engagement check; an enemy already engaged with that player stays)", read: [] }),
  MarkNextEngaged: () => ({ text: "the next enemy to be engaged this round, by any means, cannot take damage until the end of the round and returns to the staging area after it attacks this round", read: [] }),
};

export const ISEN_SAMPLES: Samples = {
  PlaceFordsTokens: [{ verb: "PlaceFordsTokens", amount: 3 }, { verb: "PlaceFordsTokens", amount: 2, taxed: true }],
  RemoveFordsTokens: [{ verb: "RemoveFordsTokens", amount: 1 }],
  FlipFords: [{ verb: "FlipFords" }],
  DiscardKinds: [{ verb: "DiscardKinds", count: 3 }, { verb: "DiscardKinds", count: 3, kinds: ["ally"] }],
  DiscardAnyCharacters: [{ verb: "DiscardAnyCharacters" }],
  DamageEachRaiseByTrait: [{ verb: "DamageEachRaiseByTrait", pick: { type: "hero", control: "you", hasResources: true }, amount: 1, trait: "Noble" }],
  DiscardHeldCopies: [{ verb: "DiscardHeldCopies" }],
  EngageRandomPlayer: [{ verb: "EngageRandomPlayer" }],
  MarkNextEngaged: [{ verb: "MarkNextEngaged" }],
};

const WHERE: Readonly<Record<string, string>> = {
  fordsTokens: "the Fords objective holds at least 1 resource token",
  fordsRoom: "the Fords objective is in play and could hold one more resource token (side B has no cap; side A holds fewer than the least cap in play, when one is)",
  everySeatUndamaged: "every player in the game controls a character (hero or ally) with no damage",
  pointsLeft: "the quest stage in play holds fewer progress tokens than its quest points",
};

export const ISEN_CONDITIONS: ConditionTemplates = {
  isen: (c) => ({ text: `${c.is === false ? "not: " : ""}${WHERE[str(c.where)] ?? str(c.where)}`, read: ["where", "is"] }),
};

export const ISEN_CONDITION_SAMPLES: Samples = {
  isen: Object.keys(WHERE).map((where): Obj => ({ kind: "isen", where })).concat([{ kind: "isen", where: "fordsTokens", is: false }]),
};

/** The words for the amount `fordsShortfall`, or null for any other. */
export function isenAmountText(expr: Obj): string | null {
  return expr.fordsShortfall === true ? "the printed cost of the cards in play the acting player controls (a hero or a printed X cost counts 0; a card in a hand, deck or discard pile does not count), less the resource tokens on the Fords objective, or 0 when that is not more" : null;
}

/** The words for the pick key `hostedBy`, or null without it. */
export function isenPickNote(pick: Obj): string | null {
  return typeof pick.hostedBy === "string" ? `that is attached to ${pick.hostedBy === "enemy" ? "an enemy" : pick.hostedBy === "location" ? "a location" : "an encounter card (an enemy, a location or an objective)"}, whoever controls it` : null;
}

export const ISEN_STAT_NOTES: Readonly<Record<string, string>> = {
  fordsCap: " (the Fords objective cannot hold more resource tokens than this while side A is up: the tokens that would pass it are not placed; the least of the caps held applies)",
  placementTax: " (each placement of resource tokens on the Fords objective is reduced by 1 unless each player deals 1 damage to an undamaged character they control; the first player decides for the group, once for each placement)",
  removalToSelf: " (while the card is in play, a resource token removed from the Fords objective's side B moves to this card instead of leaving the objective)",
  engagesFirst: " (the enemy is engaged with the first player at all times: the table engages it again whenever it is not, each time an engagement that Forced effects hear; an effect that moves it to the next player is moved back at once)",
  heroDefenseIgnored: " (a hero defending against the enemy does not count its Defense: printed and bonus; an ally does)",
  repeatsEngagedForced: " (the table: each Dunland enemy's Forced effect that an engagement triggers resolves a second time, at once, once for each enemy in each phase, even when the first did nothing)",
  chaosRepeated: " (engine use: the enemy's Forced effect has been repeated this phase)",
  currentQuestBattle: " (the table: the quest card that is the current quest, the main quest card or a side quest, has the Battle keyword)",
  damagesAttackers: " (until the end of the phase, each character declared as an attacker against the enemy takes 1 damage)",
};
