// Rules: hrd.archery, rr.staging, rr.in-play-and-out-of-play (data/rules/entries.json); ledger line 22127:A:2.
// The Easterling Guard's "X is the current archery total": the archery total of the cards in play (combat.ts archeryTotal), less the Archery of the source card itself, which is not in play while its own When Revealed effect resolves.
import type { AmountExpr } from "../../../catalog/boundary.ts";
import { archeryTotal, cardArchery } from "../../combat/archery.ts";
import { inPlay } from "../../core/state.ts";
import type { ScenarioState } from "../../core/state.ts";
import type { AmountScope } from "../../interpret/amounts.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";

/** The amount's value, or null when it is not `archeryTotal`. */
export function archeryTotalAmount(state: ScenarioState, amount: AmountExpr, scope: AmountScope, ctx: ReduceContext): number | null {
  if (!amount.archeryTotal) return null;
  const source = scope.sourceId ? state.cards[scope.sourceId] : undefined;
  const own = source && inPlay(source.zone) ? cardArchery(state, ctx.cards, source) : { keyword: 0, own: 0 };
  return Math.max(0, archeryTotal(state, ctx.cards) - Math.max(0, own.keyword) - own.own);
}
