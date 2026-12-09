// Rules: rr.restricted (data/rules/entries.json).
// Which cards are restricted attachments, and how many each counts as. A card is one when it prints the Restricted keyword or its
// text says it counts as Restricted attachments ("Raiment of War counts as 2 Restricted attachments", 12034:A:1), unless it loses
// the keyword (Snowmane on Théoden, 144010:A:2). Every check of the keyword (a discount, a flip, a count) reads it here.
import type { PickSpec } from "../../../catalog/boundary.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { printedOf } from "../../core/printed.ts";
import { hasKeyword } from "../../core/keywords.ts";
import { flagged, heldAmount, inPlay, type ScenarioState } from "../../core/state.ts";
import { effectsOf } from "../../windows/listen.ts";

// How many Restricted attachments the card's own text says it counts as. Read for a card not in play (in hand, about to be played
// or attached). A record with a condition on its host counts when `hostMatches` says the host fits it: Wild Stallion counts only on
// an ally (19033:A:2). With no host to ask, or another condition, the record does not count.
export function printedCountsAs(ctx: ReduceContext, code: string, hostMatches?: (pick: PickSpec) => boolean): number {
  let total = 0;
  for (const effect of effectsOf(ctx, code)) {
    if (effect.timing !== "constant") continue;
    for (const instruction of effect.instructions) {
      if (instruction.verb !== "ModifyStat" || instruction.stat !== "countsAsRestricted" || typeof instruction.amount !== "number") continue;
      const when = instruction.when;
      const holds = when == null || (when.kind === "matches" && when.card === "host" && when.pick != null && hostMatches != null && hostMatches(when.pick));
      if (holds) total += instruction.amount;
    }
  }
  return total;
}

// Whether a card of this code is a restricted attachment by its printed keyword or its text (a card not in play).
export function restrictedByText(ctx: ReduceContext, code: string, hostMatches?: (pick: PickSpec) => boolean): boolean {
  return printedOf(ctx.cards, code).keywords.restricted || printedCountsAs(ctx, code, hostMatches) > 0;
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
// attachment on it", 22049:B:1; War Axe 22032:A:3). A count of other cards gets none.
export function restrictedExtra(state: ScenarioState, found: readonly string[], spec: Pick<PickSpec, "keyword">, ctx: ReduceContext): number {
  if (spec.keyword !== "restricted") return 0;
  return found.reduce((sum, id) => sum + restrictedWeight(state, id, ctx) - 1, 0);
}
