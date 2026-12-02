// Rules: rr.cannot, rr.attachment-cards, rm.current-trial, rr.lasting-effects, faq.lasting-effects, rr.surge (data/rules/entries.json); ledger lines 903207:A:2, 903208:A:1, 903306:A:1, 903108:A:1.
// The reads the Ring-maker Nightmare decks make of the table: the staging Threat the first player's hand adds (Stalked by Dunlendings), the characters that cannot attack or defend an enemy that shares a Trait with a Key (Cursed Burden, Trial of Ancestors) and the treachery that gains surge (Dark Pathway).
import type { Instruction } from "../../../catalog/boundary.ts";

import { gameReads } from "../../core/game-reads.ts";
import { printedOf, type PrintedCard } from "../../core/printed.ts";
import type { CardInstance, ScenarioState } from "../../core/state.ts";
import { flagged, modifierActive } from "../../core/state.ts";
import { flaggedTraits, lostTrait } from "../misc/traits.ts";
import { constantInstructions } from "../../interpret/constant-records.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { markSurge } from "../../interpret/verbs.ts";
import { topFrame } from "../../windows/windows.ts";
import { currentTrialKey } from "./trial-sweeps.ts";

type Cards = ReadonlyMap<string, PrintedCard>;

/** The staging Threat the table's `firstHandThreat` modifiers add: each active one adds the cards in the first player's hand, read live (faq.lasting-effects: an encounter card's lasting effect is recalculated). */
export function firstHandRaise(state: ScenarioState): number {
  if (state.modifiers.length === 0) return 0;
  const raises = state.modifiers.filter((modifier) => modifier.stat === "firstHandThreat" && modifierActive(state, modifier)).length;
  return raises === 0 ? 0 : raises * (state.seats[state.firstPlayer]?.hand.length ?? 0);
}

/** The Traits a card has now, as the combat hooks can read them (they hold the printed cards, not the effect records): the printed ones unless blanked, and those a modifier gives it, less any it lost. */
function traitsNow(state: ScenarioState, id: string, printed: PrintedCard): string[] {
  const own = flagged(state, id, "blanksTraits") ? [] : printed.traits;
  return [...new Set([...own, ...flaggedTraits(state, id)])].filter((trait) => !lostTrait(state, id, trait));
}

/** The Traits of the Key objectives attached to a card ("a Trait shared by any of that hero's attached Key objectives"), the Key Trait itself left out. */
function keyTraits(state: ScenarioState, host: CardInstance, cards: Cards): string[] {
  const found = host.attachments.flatMap((id) => {
    const key = state.cards[id];
    const traits = key ? traitsNow(state, id, printedOf(cards, key.code)) : [];
    return traits.includes("Key") ? traits.filter((trait) => trait !== "Key") : [];
  });
  return [...new Set(found)];
}

/** Whether the character cannot attack or defend the enemy: Cursed Burden bars its hero against an enemy that shares a Trait with a Key attached to that hero (`keyTraitBar`); Trial of Ancestors bars each non-unique character from attacking an enemy that shares a Trait with the current trial's Key (`trialKeyBar`, attack only). Traits are read as they are now. */
function barredAgainst(state: ScenarioState, character: CardInstance, printed: PrintedCard, enemyId: string, enemy: PrintedCard, attacking: boolean, cards: Cards): boolean {
  const enemyTraits = traitsNow(state, enemyId, enemy);
  if (flagged(state, character.id, "keyTraitBar") && keyTraits(state, character, cards).some((trait) => enemyTraits.includes(trait))) return true;
  if (!attacking || !flagged(state, "table", "trialKeyBar") || printed.isUnique) return false;
  const key = currentTrialKey(state);
  return key != null && traitsNow(state, key.id, printedOf(cards, key.code)).some((trait) => trait !== "Key" && enemyTraits.includes(trait));
}

/** The combat hook `attack`: why the attacker cannot be declared against the enemy, or null. */
export function attackBar(state: ScenarioState, enemyId: string, attacker: PrintedCard, target: PrintedCard, attackerId: string, cards: Cards): string | null {
  if (state.modifiers.length === 0) return null;
  const instance = state.cards[attackerId];
  return instance && barredAgainst(state, instance, attacker, enemyId, target, true, cards) ? "This character cannot attack an enemy that shares a Trait with a Key it is tied to" : null;
}

/** The combat hook `defense`: why the character cannot defend the attack in progress, or null. */
export function defenseBar(state: ScenarioState, defender: PrintedCard, cards: Cards, defenderId: string): string | null {
  if (state.modifiers.length === 0 || !state.pendingAttack) return null;
  const instance = state.cards[defenderId];
  const enemy = state.cards[state.pendingAttack.enemyId];
  return instance && enemy && barredAgainst(state, instance, defender, enemy.id, printedOf(cards, enemy.code), false, cards) ? "This hero cannot defend against an enemy that shares a Trait with a Key attached to it" : null;
}

const MARKER: Instruction["verb"] = "FirstTreacheryWithoutSurgeSurges";

/** The `revealed` hook: the first treachery the encounter deck reveals in a quest phase that prints no surge gains surge while a record with the marker holds (Dark Pathway, 903306:A:1). A treachery that prints surge does not use the "first" (the table notes only the others). */
export function darkPathwaySurge(state: ScenarioState, cardId: string, ctx: ReduceContext): ScenarioState {
  const card = state.cards[cardId];
  const top = topFrame(state);
  if (!card || state.phase !== "Quest" || top?.data.kind !== "reveal" || top.data.fromDeck !== true || top.cardId !== cardId) return state;
  const printed = printedOf(ctx.cards, card.code);
  if (printed.type !== "treachery" || printed.keywords.surge) return state;
  if (flagged(state, "table", "pathwayNoted") || !gameReads(state, ctx, `"${MARKER}"`)) return state;
  const noted = { ...state, modifiers: [...state.modifiers, { instanceId: "table", sourceId: "table", stat: "pathwayNoted" as const, amount: 1, until: "endOfPhase" as const }] };
  return constantInstructions(noted, ctx).some(({ instruction }) => instruction.verb === MARKER) ? markSurge(noted, cardId) : noted;
}
