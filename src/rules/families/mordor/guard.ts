// Rules: rr.engaged, rr.cannot, rr.attachment-cards, rr.shadow-effects (data/rules/entries.json); ledger lines 22037:A:3, 22042:A:1, 22045:A:2.
// City Guard (The City of Ulfast): an enemy in the staging area that is considered engaged with each player whose threat is equal to or higher than its engagement cost, read live. The shared engine calls `engagedByCost` where it reads the
// seat-rule flags (core/engaged.ts) and `threatLockedByGuard` where a threat reduction is applied (families/quest/threat.ts); both are false in a game with no card that holds the flag.
import type { Condition, Instruction } from "../../../catalog/boundary.ts";

import { modifiedStat } from "../../core/modified-stat.ts";
import { printedOf, type PrintedCard } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import { flagged, heldAmount, livingSeats, modifierActive } from "../../core/state.ts";
import { ENEMIES_CLASS, STAGING_CLASS } from "../../core/holder-classes.ts";
import type { Scope } from "../../interpret/conditions.ts";
import { attachBlocked } from "../../interpret/restrictions.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { attachSelf } from "../../interpret/effect-targeted.ts";
import type { Focus } from "../index.ts";

/** `engagedByCost`: the staging enemy is considered engaged with the seat while the seat's threat is equal to or higher than its engagement cost (22037:A:3). The flag's amount is the printed engagement cost; the modifiers the card holds on the stat are added and the total is 0 at the least (rr.modifiers). */
export function engagedByCost(state: ScenarioState, id: string, seat: number): boolean {
  if (state.modifiers.length === 0 || state.cards[id]?.zone !== "staging" || state.seats[seat]?.eliminated === true) return false;
  const cost = guardCostNow(state, id);
  return cost != null && (state.seats[seat]?.threat ?? 0) >= cost;
}

/** The engagement cost City Guard has now, or null for a card that holds no `engagedByCost`. With the printed `cards` it is `modifiedStat` (what the card's badge and foot pill say). The shared engine has no cards map, so it reads the flag's printed amount and the `engagementCost` modifiers the card holds itself or through the classes every enemy (`enemies`) or every staging enemy (`staging`) belongs to, 0 at the least. A modifier held by a class named by a Trait is not read there (it needs the printed Traits); a test holds the two paths equal for the classes read. */
export function guardCostNow(state: ScenarioState, id: string, cards?: ReadonlyMap<string, PrintedCard>): number | null {
  const printed = heldAmount(state, id, "engagedByCost");
  if (printed <= 0) return null;
  const card = state.cards[id];
  if (cards && card) return modifiedStat(state, card, "engagementCost", cards);
  let total = printed;
  for (const modifier of state.modifiers) {
    if (modifier.stat !== "engagementCost" || !modifierActive(state, modifier)) continue;
    if (modifier.instanceId === id || modifier.instanceId === ENEMIES_CLASS || (modifier.instanceId === STAGING_CLASS && card?.zone === "staging")) total += modifier.amount;
  }
  return Math.max(0, total);
}

/** Whether the staging enemy is considered engaged by cost with every living seat now (with only some it stays in the staging area and adds its Threat: rr.staging-area). */
export function engagedByCostEach(state: ScenarioState, id: string): boolean {
  const seats = livingSeats(state);
  return seats.length > 0 && seats.every((seat) => engagedByCost(state, id, seat));
}

/** The condition `engagedByCostWithEach`: the source is considered engaged by cost with each player (22037:A:3: only then it adds no Threat to the staging area, as Dagnir: ruling 2 of fire-in-the-night). Null for any other condition. */
export function guardCondition(state: ScenarioState, condition: Condition, scope: Scope): boolean | null {
  return condition.kind === "engagedByCostWithEach" ? scope.sourceId != null && engagedByCostEach(state, scope.sourceId) : null;
}

/** The table flag `engagedThreatLock` (22042:A:1): a seat engaged with an enemy that is considered engaged by cost cannot reduce its threat, whatever the effect as Hold the Door bars it (19070:A:1). */
export function threatLockedByGuard(state: ScenarioState, seat: number): boolean {
  return state.modifiers.length > 0 && flagged(state, "table", "engagedThreatLock") && state.staging.some((id) => engagedByCost(state, id, seat));
}

/** AttachShadowToAttacker: the shadow card the source is attaches to the attacking enemy when its title is `title` and leaves the shadow cards, so the attack does not discard it; for another attacker nothing happens (22045:A:2). */
export function attachShadowToAttacker(state: ScenarioState, instruction: Extract<Instruction, { verb: "AttachShadowToAttacker" }>, focus: Focus, ctx: ReduceContext): ScenarioState {
  const attacker = state.pendingAttack ? state.cards[state.pendingAttack.enemyId] : undefined;
  const source = focus.sourceId ? state.cards[focus.sourceId] : undefined;
  if (!attacker || !source || source.zone !== "shadow" || printedOf(ctx.cards, attacker.code).name !== instruction.title) return state;
  if (attachBlocked(state, ctx, attacker.id, source.code)) return state;
  return attachSelf(state, source.id, attacker.id, ctx);
}
