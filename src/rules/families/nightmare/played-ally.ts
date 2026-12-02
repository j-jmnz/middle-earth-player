// Rules: rr.play-and-put-into-play (data/rules/entries.json); ledger line 905904:A:1. "Each player who played at least 1 ally this phase": an ally played from the hand in the Planning phase of this round
// (state.played holds the cards played this round, an entry with no phase is one of the Planning phase, core/played.ts); an ally put into play by an effect is not played.
import type { Condition } from "../../../catalog/boundary.ts";

import { printedOf } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import type { Scope } from "../../interpret/conditions.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";

/** The condition `playedAllyThisPhase`: the actor played an ally in the Planning phase of this round. Null for any other condition. */
export function playedAllyCondition(state: ScenarioState, found: Condition, scope: Scope, ctx: ReduceContext): boolean | null {
  if (found.kind !== "playedAllyThisPhase") return null;
  return (state.played ?? []).some((entry) => entry.round === state.round && entry.seat === scope.actor && entry.phase == null && printedOf(ctx.cards, entry.code).type === "ally");
}
