// Rules: rr.blank, rr.attachment-cards (data/rules/entries.json); ledger lines 02084:A:2, 12103:A:1, 907104:A:1. Ruling 3.021.
// An attachment that would enter play with a blank text box has lost its "Attach to" line, so nothing may take it (docs/scenarios/shadows-of-mirkwood/the-hills-of-emyn-muil.md: a recommended reading).
// The blank constants that reach such a card are marked `entering`; one that names cards "in play" (503053:A:2) is not.
import { printedOf } from "../../core/printed.ts";
import type { CardInstance, ScenarioState } from "../../core/state.ts";
import { constantInstructions } from "../../interpret/constant-records.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";

/** The card in play that would blank an attachment of this code as it enters, if any. */
export function blankingSource(state: ScenarioState, code: string, ctx: ReduceContext): CardInstance | undefined {
  if (printedOf(ctx.cards, code).type !== "attachment") return undefined;
  return constantInstructions(state, ctx).find(({ instruction }) => instruction.verb === "ModifyStat" && instruction.entering === true)?.source;
}

/** Whether a card of this code would enter play with a blank text box. */
export const entersBlank = (state: ScenarioState, code: string, ctx: ReduceContext): boolean => blankingSource(state, code, ctx) != null;
