// Rules: rr.printed, rr.limits (data/rules/entries.json); ledger lines 303073:A:1, 303082:A:1.
// The pick filters of the player cards of The Gap of Rohan (src/catalog/effect-schema-pick.ts): `lacksFlag` (a card with no lasting effect of the stat on it: the hero Harry Goatleaf's cancel was used for this round) and `printedWillpower` (a character whose printed Willpower
// is at least the number, whatever modifies it: Gift of Foresight's "at least 2 printed Willpower").
import type { PickSpec } from "../../../../catalog/boundary.ts";
import { printedOf } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { flagged } from "../../../core/state.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";

/** The family's filters: false takes the card out of the pick; a pick that names neither filter is left to the core. */
export function breePick(state: ScenarioState, id: string, spec: PickSpec, ctx: ReduceContext): boolean {
  if (spec.lacksFlag === "goatleafCover" && flagged(state, id, "goatleafCover")) return false;
  if (spec.printedWillpower != null && (printedOf(ctx.cards, state.cards[id]?.code ?? "").willpower ?? 0) < spec.printedWillpower) return false;
  return true;
}
