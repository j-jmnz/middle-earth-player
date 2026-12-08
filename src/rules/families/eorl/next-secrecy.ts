// Rules: trg.secrecy, rr.keywords (data/rules/entries.json); ledger line 301004:A:2.
//
// "The next card you play this phase gains Secrecy 1." The gain stacks on a printed Secrecy (rr.keywords: each instance stacks). It waits on the state as a discount of the actor's next card, which the card
// spends as it is played; it counts only while the actor's threat is 20 or less and lapses at the end of the phase (docs/brief.md, Player card readings, 301004:A:2).
import type { Instruction } from "../../../catalog/boundary.ts";
import type { ScenarioState } from "../../core/state.ts";
import type { Focus } from "../index.ts";

/** GrantNextSecrecy: a Secrecy discount for the next card the actor plays this phase. */
export function grantNextSecrecy(state: ScenarioState, instruction: Extract<Instruction, { verb: "GrantNextSecrecy" }>, focus: Focus): ScenarioState {
  const discount = { seat: focus.seat, sourceId: focus.sourceId ?? "", pick: { type: "card", control: "you" } as const, amount: instruction.amount, until: "endOfPhase", secrecy: true, stacks: true } as const;
  return { ...state, discounts: [...(state.discounts ?? []), discount] };
}
