// Rules: alep.turncoat, alep.attribute-tokens, rr.step-3-4 (data/rules/entries.json); the player cards of Strange News in Bree (308001 to 308011).
// The verbs src/catalog/families/fellsummer.ts adds: turncoat (turncoat.ts), attribute tokens (tokens.ts), the threat a failed quest raises (quest-threat.ts) and the Staff attachments of Rods of the Five (staff.ts).
import type { Instruction } from "../../../catalog/boundary.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { ScenarioState } from "../../core/state.ts";
import type { Focus, RulesFamily } from "../../interpret/family-manifest.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { fellSummerHolds } from "./conditions.ts";
import { fellSummerPickMatches } from "./pick.ts";
import { reduceQuestThreat } from "./quest-threat.ts";
import { hostOfPicked, resolveStaffOptions } from "./staff.ts";
import { placeAttributeToken } from "./tokens.ts";
import { turncoatSweep } from "./turncoat.ts";

export function run(state: ScenarioState, instruction: Instruction, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState | null {
  switch (instruction.verb) {
    case "GrantTurncoat":
    case "LimitPerTrait":
    case "AttributeTokenCap":
      return state;
    case "PlaceAttributeToken":
      return placeAttributeToken(state, instruction, focus, ctx);
    case "ReduceQuestThreat":
      return reduceQuestThreat(state, instruction, focus, ctx);
    case "ResolveStaffOptions":
      return resolveStaffOptions(state, instruction, focus, ctx, steps);
    case "HostOfPicked":
      return hostOfPicked(state, instruction, ctx);
    default:
      return null;
  }
}

export const manifest: RulesFamily = {
  name: "fellsummer",
  verbs: ["GrantTurncoat", "LimitPerTrait", "PlaceAttributeToken", "AttributeTokenCap", "ReduceQuestThreat", "ResolveStaffOptions", "HostOfPicked"],
  run,
  settle: { sweep: turncoatSweep },
  condition: (state, condition, scope, ctx) => (condition.kind === "fellSummer" ? fellSummerHolds(state, condition, scope, ctx) : null),
  pick: fellSummerPickMatches,
};
