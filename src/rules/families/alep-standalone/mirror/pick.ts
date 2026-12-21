// Rules: alep.the-mirror-of-galadriel-deserter, alep.faq-the-mirror-of-galadriel-deserter-traits (data/rules/entries.json); ledger lines 505020:B:1, 505057:A:1. The pick filters of The Mirror of Galadriel (src/catalog/effect-schema-pick.ts): a character's printed Willpower (the printed Trait filter is the shire family's)
// (what a card effect cannot change: the deserter loses its Traits but keeps what is printed) and whether it is a deserter (its Traits blanked, the flag `blanksTraits`).
import type { PickSpec } from "../../../../catalog/boundary.ts";
import { fallenBase, isTurnedCode, printedOf } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { flagged } from "../../../core/state.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { effectData } from "../../encounter/moves.ts";

/** False takes the card out of the pick; a pick that names none of the filters is left to the core. */
export function mirrorPick(state: ScenarioState, id: string, spec: PickSpec, ctx: ReduceContext): boolean {
  if (spec.zeroAttackOrDefense == null && spec.printedMaxWillpower == null && spec.deserter == null && spec.discardedHere == null && spec.turnedAlly == null) return true;
  // "Printed allies with turncoat" (506087:B:3): an enemy that is a printed ally turned by turncoat (its code is the ally's with the suffix of core/derived-card.ts).
  if (spec.turnedAlly === true && !(state.cards[id] != null && isTurnedCode(state.cards[id].code) && printedOf(ctx.cards, fallenBase(state.cards[id].code)).type === "ally")) return false;
  // "Each player chooses a different treachery discarded in this way" (506074:A:2): only a card the running effect discarded from the top of the encounter deck (the cards it looked at).
  if (spec.discardedHere === true && !(effectData(state)?.looked ?? []).includes(id)) return false;
  const printed = printedOf(ctx.cards, state.cards[id]?.code ?? "");
  if (spec.zeroAttackOrDefense === true && printed.attack !== 0 && printed.defense !== 0) return false;
  if (spec.printedMaxWillpower != null && (printed.willpower ?? Infinity) > spec.printedMaxWillpower) return false;
  return spec.deserter !== true || flagged(state, id, "blanksTraits");
}
