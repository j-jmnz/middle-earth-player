// Rules: alep.turncoat, alep.attribute-tokens, rr.step-3-4 (data/rules/entries.json); the player cards of the Fell Summer cycle.
// The verbs of the player cards in src/catalog/families/fellsummer.ts: turncoat (turncoat.ts), attribute tokens (tokens.ts), the threat a failed quest raises (quest-threat.ts) and the Staff attachments of Rods of the Five (staff.ts). index.ts composes this part with the parts of the shared sets and of each scenario.
import type { Instruction } from "../../../catalog/boundary.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { ScenarioState } from "../../core/state.ts";
import type { Focus } from "../../interpret/family-manifest.ts";
import type { FellPart } from "./compose.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { clearWallRow, enterReason } from "./bars.ts";
import { attachPickedToSource, returnFearAttachment } from "./fear.ts";
import { increaseDamageDealt } from "./damage.ts";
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
    case "CannotEnterUnless":
    case "ControlLimit":
    case "DiscardPlayGrant":
    case "AttachBeyondTraits":
      return state;
    case "AttachPickedToSource":
      return attachPickedToSource(state, focus);
    case "ReturnFearAttachment":
      return returnFearAttachment(state, instruction, focus, ctx, steps);
    case "IncreaseDamageDealt":
      return increaseDamageDealt(state, instruction, focus, ctx, steps);
    case "ClearWallRow":
      return clearWallRow(state, focus);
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

export const part: FellPart = {
  verbs: ["GrantTurncoat", "LimitPerTrait", "PlaceAttributeToken", "AttributeTokenCap", "ReduceQuestThreat", "ResolveStaffOptions", "HostOfPicked", "CannotEnterUnless", "ControlLimit", "ClearWallRow", "ReturnFearAttachment", "IncreaseDamageDealt", "AttachPickedToSource", "DiscardPlayGrant", "AttachBeyondTraits"],
  run,
  settle: { sweep: turncoatSweep },
  condition: (state, condition, scope, ctx) => fellSummerHolds(state, condition, scope, ctx),
  pick: fellSummerPickMatches,
  play: (state, cardId, ctx, how) => enterReason(state, cardId, ctx, how) != null,
  playReason: (state, cardId, ctx) => enterReason(state, cardId, ctx),
};
