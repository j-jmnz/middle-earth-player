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
import { discardAllHeroResources, discardMostAttachments } from "./random.ts";
import { threatAboveEngagement } from "./threat-gap.ts";
import { imprisonAlly, returnCapturedAlly } from "./imprison.ts";
import { printedOf } from "../../core/printed.ts";
import { flipToBack } from "./flip.ts";
import { hitPointsOf } from "../angmar/quest.ts";
import { fightBarred } from "./fight-bar.ts";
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
    case "DiscardMostAttachments":
      return discardMostAttachments(state, instruction, focus, ctx, steps);
    case "DiscardAllHeroResources":
      return discardAllHeroResources(state, focus, ctx);
    case "ImprisonAlly":
      return imprisonAlly(state, focus, ctx, steps);
    case "ReturnCapturedAlly":
      return returnCapturedAlly(state, focus);
    default:
      return null;
  }
}

function condition(state: ScenarioState, found: Condition, scope: Scope, ctx: ReduceContext): boolean | null {
  return found.kind === "threatAboveEngagement" ? threatAboveEngagement(state, found, scope, ctx) : null;
}

// The pick filters `printedAttack` (the character prints at least that much Attack, whatever modifies it now) and `hitPointsLeft` (its damage is below its hit points).
function pick(state: ScenarioState, id: string, spec: PickSpec, ctx: ReduceContext): boolean {
  if (spec.hitPointsLeft === true) {
    const card = state.cards[id];
    if (!card || card.damage >= hitPointsOf(state, card, ctx)) return false;
  }
  return spec.printedAttack == null || (printedOf(ctx.cards, state.cards[id]?.code ?? "").attack ?? 0) >= spec.printedAttack;
}

export const manifest: RulesFamily = {
  name: "alep-standalone",
  verbs: ["BuildSecondDeck", "RevealFromDeck", "AttachToEngagedEnemy", "AddRandomSideQuestToStaging", "RemoveEnemiesWithTrait", "FlipToBack", "FlipToBackWhenDefeated", "DiscardMostAttachments", "DiscardAllHeroResources", "ImprisonAlly", "ReturnCapturedAlly"],
  run,
  condition,
  pick: (state, id, spec, _at, ctx) => pick(state, id, spec, ctx),
  combat: { attack: (state, _enemyId, _attacker, _target, attackerId) => fightBarred(state, attackerId), defense: (state, _defender, _cards, defenderId) => fightBarred(state, defenderId) },
};
