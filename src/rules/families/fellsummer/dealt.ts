// Rules: rr.damage, rr.cancel, rr.replacement-effects (data/rules/entries.json); ledger lines 307051:A:2, 310102:A:2. What a combat.instead hook that answers an amount of damage reads: the damage the character would really be dealt.
import { ruleCause } from "../../core/cause.ts";
import type { EngineStep } from "../../core/intents.ts";
import { placeDamage } from "../../core/keywords.ts";
import type { PrintedCard } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";

/** How much of `raw` combat damage `target` would take, by placing it and throwing the result away: 0 for a character that cannot take damage, less than `raw` under a cap or a shield. */
export function damageDealt(state: ScenarioState, target: string, raw: number, cards: ReadonlyMap<string, PrintedCard>): number {
  const tried: EngineStep[] = [];
  placeDamage(state, target, raw, cards, tried, "combat", ruleCause("rr.step-6-4-3"));
  return tried.reduce((sum, step) => (step.kind === "damage" && step.amount > 0 ? sum + step.amount : sum), 0);
}
