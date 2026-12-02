// Rules: rr.cannot, rr.in-play-and-out-of-play, mec109.toughness (data/rules/entries.json); ledger lines 906501:A:2, 906605:A:2 (docs/scenarios/fellowship-of-the-ring/, Nightmare).
// The Pick filters the Journey in the Dark and Breaking of the Fellowship Nightmare decks add; rules/interpret/pick.ts calls them.
import { toughnessOf } from "../../core/keywords.ts";
import { cardTypeOf, printedOf } from "../../core/printed.ts";
import { flagged, type ScenarioState } from "../../core/state.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { tiedExtreme } from "../../interpret/tied-extreme.ts";

/**
 * Whether the card is a hero lying in a discard pile that the table keeps there ("Each hero in each player's discard pile cannot leave the discard pile", 906501:A:2; the table flag `heroesDiscardLocked`). It bars any effect, a player card's or an encounter card's: a pick never offers
 * such a hero and a discard pile shuffled into a deck keeps its heroes. A state with no modifiers holds no flag, so the check costs nothing in other games.
 */
export function heroLockedInDiscard(state: ScenarioState, id: string, ctx: ReduceContext): boolean {
  // Only a card lying in a discard pile can be locked there, so the table's flags are read for no other.
  if (state.modifiers.length === 0 || state.cards[id]?.zone !== "discard") return false;
  // "Cards in each player's discard pile cannot leave that discard pile" (904204:A:2): every card, not only a hero.
  const all = flagged(state, "table", "allDiscardsLocked");
  if (!all && !flagged(state, "table", "heroesDiscardLocked")) return false;
  const card = state.cards[id];
  return card != null && card.zone === "discard" && (all || cardTypeOf(card, printedOf(ctx.cards, card.code)) === "hero");
}

/** "The highest toughness enemy in the staging area" (906605:A:2): of the cards that matched, those with the highest Toughness, the printed keyword and what effects gave; every one when tied, and the chooser decides. */
export function highestToughness(state: ScenarioState, found: readonly string[], ctx: ReduceContext): string[] {
  return tiedExtreme(found, (id) => (state.cards[id] ? toughnessOf(state, id, printedOf(ctx.cards, state.cards[id].code)) : 0), "highest");
}

/** The table flag `shadowCardsImmune` (904410:A:2): the pick of an enemy for the shadow card it holds, and the discard of that card, are barred to a player card's effect. */
export function shadowCardsLocked(state: ScenarioState): boolean {
  return state.modifiers.length > 0 && flagged(state, "table", "shadowCardsImmune");
}
