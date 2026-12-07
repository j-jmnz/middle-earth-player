// Rules: rr.quest-advancement (data/rules/entries.json). Reads a number off the condition of a stage's own record, for the dials that show it (Belegost, Ambush at Erelas): the first condition `read` answers in the tree of `any` and `all` (and of `not`, where `through` says so). Pure.
import type { Condition } from "../../../catalog/boundary.ts";
import type { ReduceContext } from "../../../rules/engine/reduce.ts";
import { effectsOf } from "../../../rules/windows/listen.ts";

/** The first number `read` returns for a condition of the tree, or null. `through: "not"` looks inside a `not` too. */
export function searchCondition(condition: Condition | undefined, read: (condition: Condition) => number | null, through?: "not"): number | null {
  if (condition == null) return null;
  const own = read(condition);
  if (own != null) return own;
  if (condition.kind === "not") return through === "not" ? searchCondition(condition.condition, read, through) : null;
  if (condition.kind === "any" || condition.kind === "all") for (const inner of condition.conditions) { const number = searchCondition(inner, read, through); if (number != null) return number; }
  return null;
}

/** The first number `read` returns for the condition of a record of the card `code`, or null. */
export function recordCondition(ctx: ReduceContext, code: string, read: (condition: Condition) => number | null, through?: "not"): number | null {
  for (const effect of effectsOf(ctx, code)) { const number = searchCondition(effect.condition, read, through); if (number != null) return number; }
  return null;
}
