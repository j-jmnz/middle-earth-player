// Rules: alep.the-hobbit-stages (data/rules/entries.json); ledger lines 503004:A:1, 503004:A:2, 503004:B:2, 503004:B:3, 503049:A:1, 503051:A:1, 503056:A:1. The poison tokens of The Hobbit: tokens on characters (kept by card id in `hobbit.poison`), each taking 1 hit point from the character (503004:A:1).
// They are no cards: the official poison family (cards under a character) is another rule.
import type { InstructionOf } from "../../../../catalog/boundary.ts";

import type { ScenarioState } from "../../../core/state.ts";
import { inPlay, updateCard } from "../../../core/state.ts";
import { lastPickedCard, namedCard } from "../../play/refs.ts";
import type { Focus } from "../../index.ts";
import { hobbitOf } from "./types.ts";

/** The poison tokens on a character in play. */
export const poisonOn = (state: ScenarioState, id: string): number => (inPlay(state.cards[id]?.zone ?? "removed") ? (state.hobbit?.poison[id] ?? 0) : 0);

/** The characters in play with at least 1 poison token. */
export const poisoned = (state: ScenarioState): string[] => Object.keys(state.hobbit?.poison ?? {}).filter((id) => poisonOn(state, id) > 0);

/** The settle sweep: tokens leave with their card, so a poison or barrel entry of a card that left play goes, and a card that returns starts clean (503004:A:1, 503005:A:1). */
export function clearLeft(state: ScenarioState): ScenarioState {
  const held = state.hobbit;
  if (held == null) return state;
  const gone = (id: string) => !inPlay(state.cards[id]?.zone ?? "removed");
  const kept = (tokens: Readonly<Record<string, number>>) => Object.fromEntries(Object.entries(tokens).filter(([id]) => !gone(id)));
  if (!Object.keys(held.poison).some(gone) && !Object.keys(held.barrels).some(gone)) return state;
  return { ...state, hobbit: { ...held, poison: kept(held.poison), barrels: kept(held.barrels) } };
}

/** The most poison tokens a ready character among `ids` holds (0 when none), the count Crazy Cob's and the spider venom's "most poison" reads (503052:A:1). */
export const topPoison = (state: ScenarioState, ids: readonly string[]): number => Math.max(0, ...ids.filter((id) => state.cards[id]?.exhausted !== true).map((id) => poisonOn(state, id)));

// The one hit point modifier a card's poison puts on it: held by the card itself, no constant effect's (no origin), lasting while it is in play.
const isPoisonModifier = (modifier: ScenarioState["modifiers"][number], id: string): boolean => modifier.stat === "hitPoints" && modifier.instanceId === id && modifier.sourceId === id && modifier.origin === undefined && modifier.until === "whileSourceInPlay";

/** The card holds this many poison tokens: its hit points fall by as many (503004:A:1). */
export function setPoison(state: ScenarioState, id: string, count: number): ScenarioState {
  if (!state.cards[id]) return state;
  const held = hobbitOf(state);
  const poison = { ...held.poison, [id]: Math.max(0, count) };
  const modifiers = state.modifiers.filter((modifier) => !isPoisonModifier(modifier, id));
  return { ...state, hobbit: { ...held, poison }, modifiers: count > 0 ? [...modifiers, { instanceId: id, sourceId: id, stat: "hitPoints", amount: -count, until: "whileSourceInPlay" }] : modifiers };
}

// The card an instruction names: the last picked card, the one the answered event is about, or the defending character of the attack in progress.
function targetOf(state: ScenarioState, target: "picked" | "subject" | "defender" | undefined, focus: Focus): string | null {
  return target === "defender" ? (state.pendingAttack?.defenderId ?? null) : namedCard(state, target ?? "picked", focus);
}

/** PlacePoison: the target (the picked card by default) takes poison tokens, a character in play only. */
export function placePoison(state: ScenarioState, instruction: InstructionOf<"PlacePoison">, focus: Focus): ScenarioState {
  const id = targetOf(state, instruction.target, focus);
  return id == null || !inPlay(state.cards[id]?.zone ?? "removed") ? state : setPoison(state, id, poisonOn(state, id) + (instruction.amount ?? 1));
}

/** RemovePoison: up to `amount` tokens leave the picked character (all of them with no amount). */
export function removePoison(state: ScenarioState, instruction: InstructionOf<"RemovePoison">): ScenarioState {
  const id = lastPickedCard(state);
  return id == null ? state : setPoison(state, id, instruction.amount == null ? 0 : poisonOn(state, id) - instruction.amount);
}

/** ReplacePoisonWithDamage (503004:B:3): each poison token on a character becomes a damage token on it, put there and not dealt (nothing cancels it). */
export function replacePoisonWithDamage(state: ScenarioState): ScenarioState {
  let next = state;
  for (const id of poisoned(state)) {
    const count = poisonOn(state, id);
    next = updateCard(setPoison(next, id, 0), id, { damage: (state.cards[id]?.damage ?? 0) + count });
  }
  return next;
}
