// Rules: alep.faq-player-objectives, rr.setup (data/rules/entries.json); ledger lines 307021:A:1, 308011:A:1, 309050:A:1, 310084:A:1.
// The verbs and hooks src/catalog/families/player-objectives.ts adds: where a player objective waits and when it comes into play (place.ts), who opted in and who may use its side B (opt-in.ts), what Masters of the Forest lifts and Tower of Orthanc shields (immunity.ts, shield.ts).
import type { Instruction } from "../../../catalog/boundary.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { Focus, RulesFamily } from "../../interpret/family-manifest.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import type { ScenarioState } from "../../core/state.ts";
import { drawForOptedIn, optedInHolds, optIn, triggerBar } from "./opt-in.ts";
import { putObjectivesInPlay } from "./place.ts";
import { settleDoomed, shieldOthers } from "./shield.ts";
import { eachInSecrecyHolds } from "./secrecy.ts";

export function run(state: ScenarioState, instruction: Instruction, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState | null {
  switch (instruction.verb) {
    case "OptIn":
      return optIn(state, focus);
    case "DrawForOptedIn":
      return drawForOptedIn(state, focus, ctx, steps);
    case "ShieldOthers":
      return shieldOthers(state, focus);
    default:
      return null;
  }
}

export const manifest: RulesFamily = {
  name: "player-objectives",
  verbs: ["OptIn", "DrawForOptedIn", "ShieldOthers"],
  run,
  settle: { sweep: (state, ctx, steps) => settleDoomed(putObjectivesInPlay(state, ctx, steps), ctx, steps) },
  condition: (state, condition, scope) => optedInHolds(state, condition, scope) ?? eachInSecrecyHolds(state, condition),
  triggerBar,
};
