// Rules: rr.blank, rr.attachment-cards (data/rules/entries.json); ledger lines 02084:A:2, 12103:A:1, 907104:A:1. Ruling 3.021.
// An attachment that would enter play with a blank text box has lost its "Attach to" line, so nothing may take it (docs/brief.md, Three layers: a recommended reading).
// The blank constants that reach such a card are marked `entering`; one that names cards "in play" (503053:A:2) is not.
import { codesWhere } from "../../../catalog/effect-index.ts";
import type { Effect } from "../../../catalog/boundary.ts";
import { printedOf } from "../../core/printed.ts";
import { inPlay, type ScenarioState } from "../../core/state.ts";
import { holds } from "../../interpret/conditions.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { effectsOf } from "../../windows/listen.ts";
import { textBlank } from "./hold.ts";

const reaches = (effect: Effect): boolean => effect.timing === "constant" && effect.instructions.some((instruction) => instruction.verb === "ModifyStat" && instruction.entering === true);

/** Whether a card of this code would enter play with a blank text box. */
export function entersBlank(state: ScenarioState, code: string, ctx: ReduceContext): boolean {
  const sources = codesWhere(ctx.effects, "blankEntering", reaches);
  if (sources.size === 0 || printedOf(ctx.cards, code).type !== "attachment") return false;
  return Object.values(state.cards).some(
    (source) =>
      sources.has(source.code) &&
      inPlay(source.zone) &&
      !textBlank(state, source.id, ctx.cards) &&
      effectsOf(ctx, source.code).some((effect) => reaches(effect) && (!effect.condition || holds(state, effect.condition, { actor: source.controller ?? state.firstPlayer, sourceId: source.id, returned: 0 }, ctx))),
  );
}
