// Whether the enemy would count its Defense against attackers not yet declared: the screen reads it for the Attack it arms and for its readout (rr.step-6-8-2).
// A constant like "While Mirkwood Runner is attacking alone, the defending enemy does not count its Defense" (02123:A:1) holds only while a strike lists its holder, so the
// preview reads the state a declaration of these attackers would give, constants applied. An attack already declared is read as it is.
import type { ReduceContext } from "../../interpret/interpret.ts";
import { syncConstants } from "../../interpret/constants.ts";
import type { ScenarioState } from "../../core/state.ts";
import { countsDefense } from "./strike.ts";

export function countsDefenseIfDeclared(state: ScenarioState, enemyId: string, attackerIds: readonly string[], ctx: ReduceContext): boolean {
  if (state.pendingStrike != null || attackerIds.length === 0) return countsDefense(state, enemyId, attackerIds);
  const declared = syncConstants({ ...state, pendingStrike: { seat: state.activeSeat, enemyId, attackerIds } }, ctx);
  return countsDefense(declared, enemyId, attackerIds);
}
