// Rules: rr.engaged (data/rules/entries.json); ledger lines 500023:A:2, 500034:A:2, 500035:A:2. The condition `threatAboveEngagement`: the threat of the player the enemy is engaged with is higher than the enemy's engagement cost.
import type { Condition } from "../../../catalog/boundary.ts";

import { modifiedStat } from "../../core/keywords.ts";
import { printedOf } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import type { Scope } from "../../interpret/conditions.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { seatThreat } from "../play/hooks.ts";

/** `of: self` reads the source enemy, `of: attacker` the enemy of the attack in progress; the player is the one it is engaged with (the defending player for an attack with no one engaged). False with no such enemy or an enemy with no engagement cost. */
export function threatAboveEngagement(state: ScenarioState, found: Extract<Condition, { kind: "threatAboveEngagement" }>, scope: Scope, ctx: ReduceContext): boolean {
  const id = found.of === "self" ? scope.sourceId : (state.pendingAttack?.enemyId ?? null);
  const enemy = id ? state.cards[id] : undefined;
  if (!enemy || printedOf(ctx.cards, enemy.code).engagementCost == null) return false;
  const seat = enemy.controller ?? scope.actor;
  return seatThreat(state, seat) > modifiedStat(state, enemy, "engagementCost", ctx.cards);
}
