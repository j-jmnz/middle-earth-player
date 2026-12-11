// Rules: rr.attachment-cards (data/rules/entries.json); ledger line 306203:A:1. The pick filter `hostedBy` (src/catalog/effect-schema-pick.ts): an attachment attached to an enemy, to a location or (`encounter`) to an enemy, a location or an objective.
import type { PickSpec } from "../../../../catalog/boundary.ts";
import { printedOf } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";

/** False when the filter names a kind of host and the card is not attached to a card of that kind; a pick without the filter is left to the core. */
export function hostedByPick(state: ScenarioState, id: string, spec: PickSpec, ctx: ReduceContext): boolean {
  if (spec.hostedBy == null) return true;
  const host = state.cards[state.cards[id]?.host ?? ""];
  if (host == null) return false;
  const type = printedOf(ctx.cards, host.code).type;
  // `encounter`: any card an encounter card can be attached to, an enemy, a location or an objective (310078:A:1), as Reattach's `encounterCard` reads it.
  return spec.hostedBy === "encounter" ? type === "enemy" || type === "location" || type === "objective" : type === spec.hostedBy;
}
