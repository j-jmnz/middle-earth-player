// Rules: rr.replacement-effects, rr.step-6-4-3 (data/rules/entries.json); ledger lines 307051:A:2.
// Westfarthing Rascals: the combat damage its attack would deal to a character of the engaged player is replaced by 1 discarded Food token, once for the attack however many characters it would damage (docs/scenarios/fell-summer/pies-for-the-party.md, Readings).
import { ruleCause } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { placeDamage } from "../../../core/keywords.ts";
import { addModifier } from "../../../core/modified-stat.ts";
import { flagged, type ScenarioState } from "../../../core/state.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { foodOf, loseFood } from "./food.ts";

export function foodForDamage(state: ScenarioState, enemyId: string, assigned: string, raw: number, ctx: ReduceContext, steps: EngineStep[]): ScenarioState | null {
  const seat = state.pendingAttack?.seat;
  if (seat == null || raw <= 0 || !flagged(state, enemyId, "piesFoodForDamage") || state.cards[assigned]?.controller !== seat) return null;
  if (flagged(state, enemyId, "piesFoodPaid")) return state;
  // Only damage the character would really be dealt is replaced: one that cannot take damage takes no token.
  const tried: EngineStep[] = [];
  placeDamage(state, assigned, raw, ctx.cards, tried, "combat", ruleCause("rr.step-6-4-3"));
  if (!tried.some((step) => step.kind === "damage" && step.amount > 0)) return null;
  const food = foodOf(state, seat, ctx);
  if (!food || (state.cards[food]?.resources ?? 0) <= 0) return null;
  return loseFood(addModifier(state, enemyId, enemyId, "piesFoodPaid", 1, "endOfAttack"), seat, ctx, steps);
}
