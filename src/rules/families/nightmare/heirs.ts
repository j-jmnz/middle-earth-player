// Rules: rr.damage, rr.defending-player, rr.step-6-4-3, hon.archery, ats.cair-andros-location-damage (data/rules/entries.json); ledger lines 902005:A:2, 902006:A:2, 902102:A:2, 902103:A:1.
//
// The reads the combat, legal and damage files make for the Heirs of Númenor Nightmare decks: the excess damage that goes to a Ranger objective, the damage an attack must put on a chosen card, and the two archery flags (one character takes the damage until destroyed;
// Battleground locations take it too). Only state and printed-card reads are imported, so those files can call it without a cycle; the verbs are in hon-verbs.ts.
import { modifiedStat } from "../../core/modified-stat.ts";
import { printedOf, type PrintedCard } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import { flagged, inPlay } from "../../core/state.ts";

type Cards = ReadonlyMap<string, PrintedCard>;

const BATTLEGROUND = "Battleground";
export const RANGER_TAG = "trait:Ranger";

/** Whether a card is one the attack's excess damage may go to: the card of the title `named`, or a Ranger objective for the Ranger tag. */
export function excessCardMatches(printed: PrintedCard, named: string): boolean {
  return named === RANGER_TAG ? printed.type === "objective" && printed.traits.includes("Ranger") : printed.name === named;
}

/**
 * The card an attack's combat damage is placed on when the attacking enemy holds `damageToChosen` and a card in play holds `takesChosenDamage` (the Battleground location the defending player named when the attack began): the card is the target whoever the damage was assigned to,
 * for a character with a controller. Null otherwise, so the damage stays where it was assigned ("if able"). Called by damageGoesTo (families/defense/damage.ts).
 */
export function chosenDamageTarget(state: ScenarioState, assigned: string, source?: string): string | null {
  const attack = state.pendingAttack;
  if (source !== "combat" || !attack || state.modifiers.length === 0 || !flagged(state, attack.enemyId, "damageToChosen")) return null;
  if (state.cards[assigned]?.controller == null) return null;
  return Object.values(state.cards).find((card) => inPlay(card.zone) && flagged(state, card.id, "takesChosenDamage"))?.id ?? null;
}

/** The Battleground locations in play, in the staging area and active, that archery damage may go to while the table holds `archeryToBattleground`. */
export function archeryBattlegrounds(state: ScenarioState, cards: Cards): string[] {
  if (state.modifiers.length === 0 || !flagged(state, "table", "archeryToBattleground")) return [];
  return [...state.staging, ...[state.activeLocation, state.secondActiveLocation].filter((id): id is string => id != null)].filter((id) => {
    const card = state.cards[id];
    const printed = card ? printedOf(cards, card.code) : undefined;
    return printed != null && printed.type === "location" && printed.traits.includes(BATTLEGROUND) && inPlay(card?.zone ?? "removed");
  });
}

/** Whether archery damage stays on one character until it is destroyed (`archeryFocus`). */
export function archeryFocused(state: ScenarioState): boolean {
  return state.modifiers.length > 0 && flagged(state, "table", "archeryFocus");
}

/**
 * Why an archery assignment is refused under `archeryFocus`: a character that is not the last one named does not receive the damage it needs to be destroyed (a Battleground location may take its share too). The damage stays on a character until it is destroyed, so the points over the
 * hit points of a character the assignment destroys go on to the next one. Null when the assignment is allowed.
 */
export function focusReason(state: ScenarioState, assignments: readonly { cardId: string; amount: number }[], cards: Cards): string | null {
  if (!archeryFocused(state)) return null;
  const onCharacters = assignments.filter((assignment) => assignment.amount > 0 && printedOf(cards, state.cards[assignment.cardId]?.code ?? "").type !== "location");
  for (const assignment of onCharacters.slice(0, -1)) {
    const card = state.cards[assignment.cardId];
    const room = card ? modifiedStat(state, card, "hitPoints", cards) - card.damage : 0;
    if (assignment.amount < room) return "Archery damage must stay on one character until it is destroyed";
  }
  return null;
}
