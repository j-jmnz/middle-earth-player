// Rules: rr.step-6-4-3, rr.response (data/rules/entries.json); ledger line 500026:A:1. The enemy's attack is about to deal combat damage: the shadow effects are resolved and the defender is declared, so a Response of the enemy ("When Gang of Ruffians would deal damage") is offered now.
import type { ScenarioState } from "../../core/state.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { queueHeard } from "../defense/listen.ts";

/** Announces `wouldDealDamage` about the attacking enemy when some card hears it; every other table is left as it was. */
export function announceWouldDeal(state: ScenarioState, ctx: ReduceContext): ScenarioState {
  const attack = state.pendingAttack;
  return attack ? queueHeard(state, ctx, { trigger: "wouldDealDamage", seat: attack.seat, cardId: attack.enemyId, subject: attack.enemyId }) : state;
}
