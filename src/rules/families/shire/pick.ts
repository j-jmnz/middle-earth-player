// Rules: rr.attachment-cards, rr.resource-match (data/rules/entries.json); ledger line 307004:A:2, alep.faq-307004.
// The pick filter `payableAttach`: an attachment Lobelia Sackville-Baggins may pay for with any of her player's heroes' resources and attach to herself "even if she is ineligible for it". The card's own "attach to" rule is
// ignored (its sphere, its Trait, its type of host), but a Limit 1 per hero she already holds and a bar on her attachments (cannot have restricted attachments) still apply.
import type { PickSpec } from "../../../catalog/boundary.ts";
import { printedOf } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import type { PickContext } from "../../interpret/pick.ts";
import { attachBlocked } from "../../interpret/restrictions.ts";
import { attachRule } from "../../player/attach.ts";
import { spendablePools } from "../costs/verbs.ts";

/** False for a card the filter takes out; true for any other pick. */
export function shirePickMatches(state: ScenarioState, id: string, spec: PickSpec, at: PickContext, ctx: ReduceContext): boolean {
  if (!spec.payableAttach) return true;
  const card = state.cards[id];
  const host = at.sourceId ? state.cards[at.sourceId] : undefined;
  if (!card || !host || card.host === host.id) return false;
  const printed = printedOf(ctx.cards, card.code);
  if (spendablePools(state, at.seat, { anyPool: true }, ctx).total < (printed.cost ?? 0)) return false;
  if (attachRule(ctx, card.code)?.limitPerHost && host.attachments.some((other) => state.cards[other]?.code === card.code)) return false;
  return !attachBlocked(state, ctx, host.id, card.code, at.seat);
}
