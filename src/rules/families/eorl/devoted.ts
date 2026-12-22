// Rules: alep.devoted, alep.errata.devoted, rr.resource-match (data/rules/entries.json).
//
// Devoted (A Long-extended Party's Children of Eorl, docs/scenarios/oaths-of-the-rohirrim.md, Vocabulary): "While each non-Baggins, non-Fellowship, non-objective hero you control shares at
// least one Trait with a card with the devoted keyword, that card does not require a resource match." The Trait that is shared need not be the same for each hero. A Baggins, Fellowship or
// objective hero is ignored (alep.errata.devoted, updated 16 December 2026). The card still costs its printed cost: only the match of a hero's resource icon to the card's sphere is dropped, so any hero's resources pay for it.
import type { ReduceContext } from "../../interpret/interpret.ts";
import { traitsOf } from "../misc/traits.ts";
import { printedOf } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";

/** Whether the card needs no resource match for this seat because of its Devoted keyword: it prints the keyword and each hero of the seat that is not a Baggins, a Fellowship or an objective hero shares a Trait with it. */
export function devotedNeedsNoMatch(state: ScenarioState, seat: number, cardId: string, ctx: ReduceContext): boolean {
  const card = state.cards[cardId];
  if (!card || !printedOf(ctx.cards, card.code).keywords.devoted) return false;
  const own = new Set(traitsOf(state, cardId, ctx));
  // With no hero left to compare (only Baggins, Fellowship or objective heroes) nothing stands in the way: "each" of none holds (docs/scenarios/oaths-of-the-rohirrim.md, Vocabulary readings, Devoted with no hero to compare).
  return (state.seats[seat]?.heroes ?? []).every((heroId) => {
    const { sphere, type } = printedOf(ctx.cards, state.cards[heroId]?.code ?? "");
    return sphere === "baggins" || sphere === "fellowship" || type === "objective" || traitsOf(state, heroId, ctx).some((trait) => own.has(trait));
  });
}
