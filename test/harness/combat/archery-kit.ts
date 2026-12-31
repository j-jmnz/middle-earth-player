// Rules: mec109.archery (data/rules/entries.json), rulings 3.088 and 3.326: the archery assignment a test or script policy makes. No character takes more than the hit points it has left, so the damage is spread.
import { assignableDamage } from "../../../src/rules/core/damage.ts";
import { legalIntents, legalTargets, type PlayerIntent, type ReduceContext, type ScenarioState } from "../../../src/rules/engine/reduce.ts";

/** The Distribute that fills the recipients in the order of `preferred`, then the rest the engine lists in its own order; null when no archery window is open. */
export function archeryAssignment(state: ScenarioState, ctx: ReduceContext, preferred: readonly string[] = []): Extract<PlayerIntent, { type: "Distribute" }> | null {
  const window = legalIntents(state, ctx).find((intent) => intent.type === "Distribute");
  if (!window) return null;
  const listed = legalTargets(state, { type: "Distribute" }, ctx);
  const assignments: { cardId: string; amount: number }[] = [];
  let left = window.total;
  for (const cardId of new Set([...preferred.filter((id) => listed.includes(id)), ...listed])) {
    const amount = Math.min(left, assignableDamage(state, cardId, ctx.cards));
    if (amount <= 0) continue;
    assignments.push({ cardId, amount });
    left -= amount;
  }
  return { type: "Distribute", assignments };
}
