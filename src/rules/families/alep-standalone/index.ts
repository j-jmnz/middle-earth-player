// Rules: alep.sharkey-deck, alep.saga-rules-the-scouring-of-the-shire (data/rules/entries.json); docs/scenarios/alep-standalone-scenarios/the-scouring-of-the-shire.md. The alep-standalone family: the Sharkey deck (sharkey.ts, sharkey-cancel.ts), Roused Hobbits' attach (rouse.ts) and the stage
// capped by the tokens on Saruman (token-cap.ts). The core calls the hooks (interpret/family-hooks.ts), not this file by name.
import type { Condition, Instruction, PickSpec } from "../../../catalog/boundary.ts";

import type { EngineStep } from "../../core/intents.ts";
import type { Scope } from "../../interpret/conditions.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import type { RulesFamily } from "../../interpret/family-manifest.ts";
import type { ScenarioState } from "../../core/state.ts";
import type { Focus } from "../index.ts";
import { attachToEngagedEnemy } from "./rouse.ts";
import { addRandomSideQuestToStaging, removeEnemiesWithTrait } from "./side-quests.ts";
import { discardAllHeroResources, discardMostAttachments, pickRandom } from "./random.ts";
import { threatAboveEngagement } from "./threat-gap.ts";
import { imprisonAlly } from "./imprison.ts";
import { printedOf } from "../../core/printed.ts";
import { flipToBack } from "./flip.ts";
import { buildSecondDeck, revealFromDeck } from "./sharkey.ts";

export function run(state: ScenarioState, instruction: Instruction, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState | null {
  switch (instruction.verb) {
    case "BuildSecondDeck":
      return buildSecondDeck(state, instruction, ctx);
    case "RevealFromDeck":
      return revealFromDeck(state, instruction, ctx, steps);
    case "AttachToEngagedEnemy":
      return attachToEngagedEnemy(state, instruction, focus, ctx, steps);
    case "AddRandomSideQuestToStaging":
      return addRandomSideQuestToStaging(state, instruction, focus, ctx, steps);
    case "RemoveEnemiesWithTrait":
      return removeEnemiesWithTrait(state, instruction, ctx);
    case "FlipToBackWhenDefeated":
      return state;
    case "FlipToBack":
      return focus.sourceId ? flipToBack(state, focus.sourceId, ctx, steps) : state;
    case "PickRandom":
      return pickRandom(state, instruction, focus, ctx);
    case "DiscardMostAttachments":
      return discardMostAttachments(state, instruction, focus, ctx, steps);
    case "DiscardAllHeroResources":
      return discardAllHeroResources(state, focus, ctx);
    case "ImprisonAlly":
      return imprisonAlly(state, focus, ctx, steps);
    case "ReturnsCapturedAllies":
      return state;
    default:
      return null;
  }
}

function condition(state: ScenarioState, found: Condition, scope: Scope, ctx: ReduceContext): boolean | null {
  return found.kind === "threatAboveEngagement" ? threatAboveEngagement(state, found, scope, ctx) : null;
}

// The pick filter `printedAttack`: the character prints at least that much Attack, whatever modifies it now.
function pick(state: ScenarioState, id: string, spec: PickSpec, ctx: ReduceContext): boolean {
  return spec.printedAttack == null || (printedOf(ctx.cards, state.cards[id]?.code ?? "").attack ?? 0) >= spec.printedAttack;
}

export const manifest: RulesFamily = {
  name: "alep-standalone",
  verbs: ["BuildSecondDeck", "RevealFromDeck", "AttachToEngagedEnemy", "AddRandomSideQuestToStaging", "RemoveEnemiesWithTrait", "FlipToBack", "FlipToBackWhenDefeated", "PickRandom", "DiscardMostAttachments", "DiscardAllHeroResources", "ImprisonAlly", "ReturnsCapturedAllies"],
  run,
  condition,
  pick: (state, id, spec, _at, ctx) => pick(state, id, spec, ctx),
};
