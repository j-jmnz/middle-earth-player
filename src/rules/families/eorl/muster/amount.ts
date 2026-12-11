// Rules: rr.printed, rr.damage (data/rules/entries.json); ledger line 305151:A:1.
// The amounts of the player cards of Mustering of the Rohirrim (src/catalog/effect-schema-amount.ts): `damageUpToPrinted`.
import type { Amount } from "../../../../catalog/boundary.ts";
import { refCard, type AmountScope } from "../../../interpret/amounts.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { printedOf } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";

/** The damage tokens on the card the amount names, at most its printed hit points (a hit point modifier the card lost does not raise the count); null for any other amount. */
export function musterAmount(state: ScenarioState, amount: Exclude<Amount, number>, scope: AmountScope, ctx: ReduceContext): number | null {
  if (!("damageUpToPrinted" in amount) || amount.damageUpToPrinted == null) return null;
  const id = refCard(state, amount.damageUpToPrinted, scope);
  const card = id ? state.cards[id] : undefined;
  return card ? Math.min(card.damage, printedOf(ctx.cards, card.code).health ?? card.damage) : 0;
}
