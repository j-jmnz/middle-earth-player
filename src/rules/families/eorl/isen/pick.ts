// Rules: rr.attachment-cards (data/rules/entries.json); ledger line 306203:A:1. The pick filter `hostedBy` (src/catalog/effect-schema-pick.ts): an attachment attached to an enemy or to a location.
import type { PickSpec } from "../../../../catalog/boundary.ts";
import { printedOf } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";

/** False when the filter names a kind of host and the card is not attached to a card of that kind; a pick without the filter is left to the core. */
export function hostedByPick(state: ScenarioState, id: string, spec: PickSpec, ctx: ReduceContext): boolean {
  if (spec.hostedBy == null) return true;
  const host = state.cards[state.cards[id]?.host ?? ""];
  return host != null && printedOf(ctx.cards, host.code).type === spec.hostedBy;
}
