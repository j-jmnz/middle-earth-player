// Rules: rr.attachment-cards, rr.resource-match (data/rules/entries.json); ledger lines 307004:A:2, 307009:A:1, 307016:A:1, 307018:A:3, alep.faq-307004.
// The pick filters `printedTrait` (a printed Trait of the card, not one it was granted: 307016:A:1), `hasFlavor` (307009:A:1), `higherThanHost` (307018:A:3) and `payableAttach`: an attachment Lobelia Sackville-Baggins may pay for with any of her player's heroes' resources and attach to herself "even if she is ineligible for it". The card's own "attach to" rule is
// ignored (its sphere, its Trait, its type of host), but a Limit 1 per hero she already holds and a bar on her attachments (cannot have restricted attachments) still apply.
import type { PickSpec } from "../../../catalog/boundary.ts";
import { printedOf } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import type { PickContext } from "../../interpret/pick.ts";
import { attachBlocked } from "../../interpret/restrictions.ts";
import { attachRule } from "../../player/attach.ts";
import { traitWords } from "../alliance/widen.ts";
import { higherThreatCostThanHost } from "../costs/pick.ts";
import { spendablePools } from "../costs/verbs.ts";

/** False for a card the filter takes out; true for any other pick. */
export function shirePickMatches(state: ScenarioState, id: string, spec: PickSpec, at: PickContext, ctx: ReduceContext): boolean {
  const card = state.cards[id];
  const printedCard = card ? printedOf(ctx.cards, card.code) : null;
  // A card whose printed Traits hold the word, "A or B" being either (a Trait another card grants does not count: 307016:A:1, rr.printed).
  if (spec.printedTrait && !(printedCard && traitWords(spec.printedTrait).some((word) => printedCard.traits.includes(word)))) return false;
  // A card that prints flavor text (307009:A:1).
  if (spec.hasFlavor && !printedCard?.hasFlavor) return false;
  // A hero whose threat cost is higher than the host's (307018:A:3).
  if (spec.higherThanHost && !higherThreatCostThanHost(state, id, at.sourceId, ctx)) return false;
  if (!spec.payableAttach) return true;
  const host = at.sourceId ? state.cards[at.sourceId] : undefined;
  if (!card || !printedCard || !host || card.host === host.id) return false;
  if (spendablePools(state, at.seat, { anyPool: true }, ctx).total < (printedCard.cost ?? 0)) return false;
  if (attachRule(ctx, card.code)?.limitPerHost && host.attachments.some((other) => state.cards[other]?.code === card.code)) return false;
  return !attachBlocked(state, ctx, host.id, card.code, at.seat);
}
