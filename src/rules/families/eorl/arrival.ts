// Rules: dwd.ambush (data/rules/entries.json); ledger line 300087:B:1.
// "After an enemy enters play, it makes engagement checks": the enemy the answered event is about (added to the staging area) is checked against each player in turn from the first, as an ambush enemy is when it is revealed; the first player
// whose threat reaches its engagement cost engages it. An enemy put into play engaged is no longer in the staging area, so it makes no check.
import type { EngineStep } from "../../core/intents.ts";
import type { ScenarioState } from "../../core/state.ts";
import { frameScope, refCard } from "../../interpret/amounts.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { ambushChecks } from "../encounter/ambush.ts";
import type { Focus } from "../index.ts";

export function checkSubjectEngagement(state: ScenarioState, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  return ambushChecks(state, refCard(state, "subject", frameScope(state, focus.seat, focus.sourceId)) ?? null, ctx, steps);
}
