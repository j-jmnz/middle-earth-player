// Rules: rr.restricted (data/rules/entries.json).
// Which cards are restricted attachments, and how many each counts as. A card is one when it prints the Restricted keyword or its
// text says it counts as Restricted attachments ("Raiment of War counts as 2 Restricted attachments", 12034:A:1), unless it loses
// the keyword (Snowmane on Théoden, 144010:A:2). Every check of the keyword (a discount, a flip, a count) reads it here.
import type { ReduceContext } from "../../interpret/interpret.ts";
import { hasKeyword } from "../../core/keywords.ts";
import { flagged, heldAmount, inPlay, type ScenarioState } from "../../core/state.ts";
import { effectsOf } from "../../windows/listen.ts";

// How many Restricted attachments the card's own text says it counts as, with no condition: Wild Stallion counts only while it is
// on an ally (19033:A:2), so it does not count here. Read for a card not in play (in hand, about to be played).
export function printedCountsAs(ctx: ReduceContext, code: string): number {
  let total = 0;
  for (const effect of effectsOf(ctx, code)) {
    if (effect.timing !== "constant") continue;
    for (const instruction of effect.instructions) {
      if (instruction.verb === "ModifyStat" && instruction.stat === "countsAsRestricted" && instruction.when == null && typeof instruction.amount === "number") total += instruction.amount;
    }
  }
  return total;
}

// In play, the `countsAsRestricted` amount the card holds; out of play, what its text says.
function countsAs(state: ScenarioState, id: string, ctx: ReduceContext): number {
  const instance = state.cards[id];
  if (!instance) return 0;
  return inPlay(instance.zone) ? heldAmount(state, id, "countsAsRestricted") : printedCountsAs(ctx, instance.code);
}

export function isRestricted(state: ScenarioState, id: string, ctx: ReduceContext): boolean {
  if (flagged(state, id, "losesRestricted")) return false;
  return hasKeyword(state, id, "restricted", ctx.cards) || countsAs(state, id, ctx) > 0;
}

// How many restricted attachments the card counts as: one, or the number its text gives.
export function restrictedWeight(state: ScenarioState, id: string, ctx: ReduceContext): number {
  return Math.max(1, countsAs(state, id, ctx));
}

// The extra a count of restricted attachments gets from the cards that count as more than one ("+1 Willpower for each restricted
// attachment on it", 22049:B:1; War Axe 22032:A:3).
export function restrictedExtra(state: ScenarioState, found: readonly string[], ctx: ReduceContext): number {
  return found.reduce((sum, id) => sum + restrictedWeight(state, id, ctx) - 1, 0);
}
