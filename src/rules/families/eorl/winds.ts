// Rules: rr.damage, rr.hit-points (data/rules/entries.json); ledger line 300028:A:1.
// "Deal 1 damage to each character with more than 1 remaining hit point. Exhaust each character not damaged this way": the characters, any player's, that have more than 1 hit point left are fixed first (a character with 1 left
// is exhausted, and so is one whose damage was prevented: it was not damaged this way), each is dealt 1 damage, and then every other character is exhausted.
import type { Instruction } from "../../../catalog/boundary.ts";
import { currentCause, UNATTRIBUTED } from "../../core/cause.ts";
import type { EngineStep } from "../../core/intents.ts";
import { placeDamage } from "../../core/keywords.ts";
import { modifiedStat } from "../../core/modified-stat.ts";
import type { ScenarioState } from "../../core/state.ts";
import { livingSeats } from "../../core/state.ts";
import { characters } from "../../combat/combat.ts";
import { exhaustCard } from "../../interpret/player-verbs.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import type { Focus } from "../index.ts";

type Verb<Name extends Instruction["verb"]> = Extract<Instruction, { verb: Name }>;

export function damageOrExhaustEach(state: ScenarioState, instruction: Verb<"DamageOrExhaustEach">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const all = livingSeats(state).flatMap((seat) => characters(state, seat, ctx.cards));
  const hit = all.filter((id) => {
    const card = state.cards[id];
    return card != null && modifiedStat(state, card, "hitPoints", ctx.cards) - card.damage > 1;
  });
  let next = state;
  for (const id of hit) next = placeDamage(next, id, instruction.amount, ctx.cards, steps, "framework", currentCause(steps, UNATTRIBUTED), focus.sourceId);
  for (const id of all) {
    const before = state.cards[id];
    const after = next.cards[id];
    if (!before || !after) continue;
    if (!hit.includes(id) || after.damage <= before.damage) next = exhaustCard(next, id);
  }
  return next;
}
