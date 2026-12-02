// Rules: dcce.sailing-tests (data/rules/entries.json); ledger line 904610:A:2 (Raging Squall, Nightmare). DamageSailors hits "each character committed to that test", the list `sea.committed` the test kept (sailing-nightmare.ts).
import type { Instruction } from "../../../catalog/boundary.ts";

import { currentCause, UNATTRIBUTED } from "../../core/cause.ts";
import type { EngineStep } from "../../core/intents.ts";
import { frameScope, resolveAmount } from "../../interpret/amounts.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { placeDamage } from "../../core/keywords.ts";
import type { ScenarioState } from "../../core/state.ts";
import { inPlay } from "../../core/state.ts";
import type { Focus } from "../index.ts";

/** DamageSailors: each character the last Sailing test committed that is still in play takes the damage, from the card whose effect it is (an encounter card, so no player card rule applies). */
export function damageSailors(state: ScenarioState, instruction: Extract<Instruction, { verb: "DamageSailors" }>, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const amount = resolveAmount(state, instruction.amount, frameScope(state, focus.seat, focus.sourceId), ctx);
  if (amount <= 0) return state;
  let next = state;
  for (const id of state.sea?.committed ?? []) {
    const card = next.cards[id];
    if (card && inPlay(card.zone)) next = placeDamage(next, id, amount, ctx.cards, steps, "framework", currentCause(steps, UNATTRIBUTED));
  }
  return next;
}
