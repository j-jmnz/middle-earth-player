// Rules: rr.cannot, rr.in-play-and-out-of-play (data/rules/entries.json); ledger line 906501:A:2 (docs/scenarios/fellowship-of-the-ring/journey-in-the-dark.md, Nightmare).
// "Each hero in each player's discard pile cannot leave the discard pile": the table flag `heroesDiscardLocked`, held while the Nightmare setup card of Journey in the Dark is in its zone. It bars any effect, a player card's or an encounter card's: a pick never offers such a hero and a discard pile
// shuffled into a deck keeps its heroes.
import { cardTypeOf, printedOf } from "../../core/printed.ts";
import { flagged, type ScenarioState } from "../../core/state.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";

/** Whether the card is a hero lying in a discard pile that the table keeps there. A state with no modifiers holds no flag, so the check costs nothing in other games. */
export function heroLockedInDiscard(state: ScenarioState, id: string, ctx: ReduceContext): boolean {
  if (state.modifiers.length === 0 || !flagged(state, "table", "heroesDiscardLocked")) return false;
  const card = state.cards[id];
  return card != null && card.zone === "discard" && cardTypeOf(card, printedOf(ctx.cards, card.code)) === "hero";
}
