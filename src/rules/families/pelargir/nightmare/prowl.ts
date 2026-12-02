// Rules: ats.prowl, ats.prowl-example (data/rules/entries.json); ledger lines 902304:A:3, 902308:A:1.
// The Prowl keyword read from the enemies' own records (06047 to 06049, 06054, 902303: a Forced record that holds the group discard): its value as an amount (`prowl`), and its trigger on the enemies engaged with a player (TriggerProwl).
import type { Amount, Instruction } from "../../../../catalog/boundary.ts";

import type { ScenarioState } from "../../../core/state.ts";
import { refCard, resolveAmount, type AmountScope } from "../../../interpret/amounts.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { pickCandidates } from "../../../interpret/pick.ts";
import { patchTop, topFrame } from "../../../windows/windows.ts";
import type { Focus } from "../../index.ts";

type Discard = Extract<Instruction, { verb: "GroupDiscardResources" }>;

// The group discard of the Prowl record of this card code, or null when the card has none.
function prowlOf(code: string, ctx: ReduceContext): Discard | null {
  for (const effect of ctx.effects) {
    if (effect.cardCode !== code || effect.timing !== "forced") continue;
    const found = effect.instructions.find((instruction): instruction is Discard => instruction.verb === "GroupDiscardResources");
    if (found) return found;
  }
  return null;
}

/** The `prowl` amount: the value of the Prowl on the card the reference names, 0 when it has none. Null for any other amount. */
export function prowlAmount(state: ScenarioState, amount: Exclude<Amount, number>, scope: AmountScope, ctx: ReduceContext): number | null {
  if (amount.prowl == null) return null;
  const id = refCard(state, amount.prowl, scope);
  const card = id ? state.cards[id] : undefined;
  const discard = card ? prowlOf(card.code, ctx) : null;
  return discard ? resolveAmount(state, discard.amount, scope, ctx) : 0;
}

/** TriggerProwl: the Prowl of each enemy engaged with the actor is queued ahead of the rest of the effect, the enemy that engaged him first coming first. */
export function triggerProwl(state: ScenarioState, focus: Focus, ctx: ReduceContext): ScenarioState {
  const data = topFrame(state)?.data;
  if (data?.kind !== "effect") return state;
  const engaged = pickCandidates(state, { type: "enemy", control: "any", engaged: "you" }, focus.seat, [], focus.sourceId, ctx);
  const items = engaged.flatMap((id) => {
    const discard = prowlOf(state.cards[id]?.code ?? "", ctx);
    return discard ? [{ instruction: discard as Instruction, seat: focus.seat, chosen: null }] : [];
  });
  if (items.length === 0) return state;
  return patchTop(state, { data: { ...data, queue: [...items, ...data.queue] } });
}
