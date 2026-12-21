// Rules: alep.the-mirror-of-galadriel-deserter, alep.faq-the-mirror-of-galadriel-deserter-traits (data/rules/entries.json); ledger lines 505020:B:1, 505057:A:1. The pick filters of The Mirror of Galadriel (src/catalog/effect-schema-pick.ts): a character's printed Willpower (the printed Trait filter is the shire family's)
// (what a card effect cannot change: the deserter loses its Traits but keeps what is printed) and whether it is a deserter (its Traits blanked, the flag `blanksTraits`).
import type { PickSpec } from "../../../../catalog/boundary.ts";
import { printedOf } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { flagged } from "../../../core/state.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";

/** False takes the card out of the pick; a pick that names none of the filters is left to the core. */
export function mirrorPick(state: ScenarioState, id: string, spec: PickSpec, ctx: ReduceContext): boolean {
  if (spec.zeroAttackOrDefense == null && spec.printedMaxWillpower == null && spec.deserter == null) return true;
  const printed = printedOf(ctx.cards, state.cards[id]?.code ?? "");
  if (spec.zeroAttackOrDefense === true && printed.attack !== 0 && printed.defense !== 0) return false;
  if (spec.printedMaxWillpower != null && (printed.willpower ?? Infinity) > spec.printedMaxWillpower) return false;
  return spec.deserter !== true || flagged(state, id, "blanksTraits");
}
