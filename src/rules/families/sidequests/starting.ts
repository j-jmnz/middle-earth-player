// Rules: rr.setup, rr.deckbuilding (data/rules/entries.json); ledger line 501053:A:1.
// "Your starting heroes" (At the End of All Things): the heroes a player chose before the game began. A game whose records read the pick filter `startingHero` marks each seat's heroes at the Setup, once its contracts are in play, so a hero
// another effect brings into play later is none. `startingPartner` names the printed sphere of the seat's other starting hero ("a resource icon matching the other hero's printed sphere").
import type { PickSpec } from "../../../catalog/boundary.ts";
import { gameReads } from "../../core/game-reads.ts";
import { printedOf } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import { updateCard } from "../../core/state.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";

/** Marks the heroes of `seat` as starting heroes, in a game with a record that reads them; the same state otherwise. */
export function markStartingHeroes(state: ScenarioState, seat: number, ctx: ReduceContext): ScenarioState {
  if (!gameReads(state, ctx, '"startingHero"') && !gameReads(state, ctx, '"startingPartner"')) return state;
  let next = state;
  for (const id of state.seats[seat]?.heroes ?? []) next = updateCard(next, id, { startingHero: true });
  return next;
}

/** False for a card the `startingHero` and `startingPartner` filters take out; true for any other pick. */
export function startingPickMatches(state: ScenarioState, id: string, spec: PickSpec, ctx: ReduceContext): boolean {
  if (!spec.startingHero && !spec.startingPartner) return true;
  const card = state.cards[id];
  if (!card || card.zone !== "heroes" || card.startingHero !== true) return false;
  if (!spec.startingPartner) return true;
  return (state.seats[card.controller ?? -1]?.heroes ?? []).some((other) => other !== id && state.cards[other]?.startingHero === true && printedOf(ctx.cards, state.cards[other]?.code ?? "").sphere === spec.startingPartner);
}
