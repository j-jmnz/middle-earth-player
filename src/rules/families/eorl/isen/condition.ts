// Rules: rr.damage, rr.quest-advancement (data/rules/entries.json); ledger lines 306194:A:2, 306197:A:1, 306200:A:2, 306208:B:3, 306209:B:1 (docs/scenarios/oaths-of-the-rohirrim/blood-in-the-isen.md).
// The conditions of Blood in the Isen: the Fords objective holds a token, every player controls an undamaged character, the quest stage in play has quest points left, `fordsRoom` the objective could hold one more token.
import type { Condition } from "../../../../catalog/boundary.ts";
import { modifiedStat } from "../../../core/modified-stat.ts";
import { printedOf } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { inPlayerArea, livingSeats } from "../../../core/state.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { fordsHasRoom, fordsOf } from "./fords.ts";

/** Whether a character the seat controls has no damage. */
function hasUndamaged(state: ScenarioState, seat: number, ctx: ReduceContext): boolean {
  return Object.values(state.cards).some((card) => card.controller === seat && inPlayerArea(card) && card.damage === 0 && ["hero", "ally"].includes(printedOf(ctx.cards, card.code).type));
}

function pointsLeft(state: ScenarioState, ctx: ReduceContext): boolean {
  const stage = state.questStage ? state.cards[state.questStage] : undefined;
  return stage != null && stage.progress < modifiedStat(state, stage, "questPoints", ctx.cards);
}

/** The answer to an `isen` condition, or null for any other kind. */
export function isenCondition(state: ScenarioState, condition: Condition, ctx: ReduceContext): boolean | null {
  if (condition.kind !== "isen") return null;
  const found = condition.where === "fordsTokens" ? (fordsOf(state)?.resources ?? 0) > 0 : condition.where === "fordsRoom" ? fordsHasRoom(state) : condition.where === "everySeatUndamaged" ? livingSeats(state).every((seat) => hasUndamaged(state, seat, ctx)) : pointsLeft(state, ctx);
  return found === (condition.is !== false);
}
