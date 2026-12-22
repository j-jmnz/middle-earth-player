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
import { flipTarget } from "./flip.ts";
import { hitPointsOf } from "../angmar/quest.ts";
import { fightBarred } from "./fight-bar.ts";
import { buildSecondDeck, revealFromDeck } from "./sharkey.ts";
import { siegeAmount, siegeCondition, siegePool, siegeSweep, siegeTriggerBar } from "./siege/hooks.ts";
import { regionCondition, regionPick, offRegionBar, placeOnReveal, regionSweep, sentinelImmune } from "./regions/hooks.ts";
import { handMostAmount } from "./regions/amounts.ts";
import { REGION_RUNS, runRegions } from "./regions/index.ts";
import { regionTravel } from "./regions/move.ts";
import { SIEGE_RUNS, runSiege } from "./siege/index.ts";
import { askStages, siegeRevealSeats } from "./siege/choose.ts";
import { placeByMark } from "./siege/mark.ts";
import { MIRROR_RUNS, faceOnReveal, mirrorAmount, mirrorCondition, runMirror } from "./mirror/index.ts";
import { mirrorEngageBarred, mirrorTravelUnpayable } from "./mirror/active.ts";
import { deckTopSweep } from "./mirror/deck-top.ts";
import { mirrorPick } from "./mirror/pick.ts";
import { HOBBIT_RUNS, runHobbit } from "./hobbit/index.ts";
import { longingSweep } from "./hobbit/longing.ts";
import { clearLeft } from "./hobbit/poison.ts";
import { notePuts, twoByTwoBars, twoByTwoRefusal, termsReshuffle } from "./hobbit/limits.ts";
import { boonTriggerBar, hobbitAmount, hobbitCondition, hobbitPick, hobbitPool, spiderDefenseReason } from "./hobbit/hooks.ts";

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
      return flipTarget(state, instruction.target, focus.sourceId, ctx, steps);
    case "DiscardMostAttachments":
      return discardMostAttachments(state, instruction, focus, ctx, steps);
    case "DiscardAllHeroResources":
      return discardAllHeroResources(state, focus, ctx);
    case "ImprisonAlly":
      return imprisonAlly(state, focus, ctx, steps);
    case "ReturnCapturedAlly":
      return returnCapturedAlly(state, focus);
    default:
      return runSiege(state, instruction, focus, ctx, steps) ?? runRegions(state, instruction, focus, ctx, steps) ?? runHobbit(state, instruction, focus, ctx, steps) ?? runMirror(state, instruction, focus, ctx, steps);
  }
}

function condition(state: ScenarioState, found: Condition, scope: Scope, ctx: ReduceContext): boolean | null {
  if (found.kind === "threatAboveEngagement") return threatAboveEngagement(state, found, scope, ctx);
  return siegeCondition(state, found, scope, ctx) ?? regionCondition(state, found, scope, ctx) ?? hobbitCondition(state, found, scope, ctx) ?? mirrorCondition(state, found, scope, ctx);
}

// The pick filters `printedAttack` (the character prints at least that much Attack, whatever modifies it now) and `hitPointsLeft` (its damage is below its hit points).
function pick(state: ScenarioState, id: string, spec: PickSpec, ctx: ReduceContext, seat: number): boolean {
  if (regionPick(state, id, spec, ctx) === false || !hobbitPick(state, id, spec, ctx, seat) || !mirrorPick(state, id, spec, ctx)) return false;
  if (spec.hitPointsLeft === true) {
    const card = state.cards[id];
    if (!card || card.damage >= hitPointsOf(state, card, ctx)) return false;
  }
  return spec.printedAttack == null || (printedOf(ctx.cards, state.cards[id]?.code ?? "").attack ?? 0) >= spec.printedAttack;
}

export const manifest: RulesFamily = {
  name: "alep-standalone",
  verbs: ["BuildSecondDeck", "RevealFromDeck", "AttachToEngagedEnemy", "AddRandomSideQuestToStaging", "RemoveEnemiesWithTrait", "FlipToBack", "FlipToBackWhenDefeated", "DiscardMostAttachments", "DiscardAllHeroResources", "ImprisonAlly", "ReturnCapturedAlly", ...REGION_RUNS, ...SIEGE_RUNS, ...HOBBIT_RUNS, ...MIRROR_RUNS],
  run,
  wholeState: SIEGE_RUNS,
  round: { start: askStages, reveals: siegeRevealSeats },
  condition,
  amount: (state, amount, scope) => siegeAmount(state, amount, scope) ?? handMostAmount(state, amount) ?? hobbitAmount(state, amount) ?? mirrorAmount(state, amount, scope),
  pool: (state, spec, _asking, sourceId) => siegePool(state, spec, sourceId) ?? hobbitPool(state, spec),
  triggerBar: (state, effect, sourceId, seat) => boonTriggerBar(state, sourceId, seat) ?? siegeTriggerBar(state, effect, sourceId, seat),
  travel: { ...regionTravel, unpayable: mirrorTravelUnpayable },
  revealed: (state, id, ctx) => placeByMark(placeOnReveal(faceOnReveal(state, id, ctx), id, ctx), id, ctx),
  optionalEngage: (state, enemyId, seat) => offRegionBar(state, enemyId) || mirrorEngageBarred(state, enemyId, seat),
  settle: { sweep: (state, ctx, steps) => deckTopSweep(termsReshuffle(notePuts(longingSweep(clearLeft(siegeSweep(regionSweep(state, ctx), ctx)), ctx, steps), ctx), steps), ctx, steps) },
  play: (state, cardId, _ctx, how) => twoByTwoBars(state, cardId, how.seat ?? state.activeSeat),
  playReason: (state, cardId) => twoByTwoRefusal(state, cardId),
  pick: (state, id, spec, at, ctx) => pick(state, id, spec, ctx, at.seat),
  combat: { attack: (state, _enemyId, _attacker, _target, attackerId) => fightBarred(state, attackerId), defense: (state, _defender, _cards, defenderId) => fightBarred(state, defenderId) ?? sentinelImmune(state, defenderId) ?? spiderDefenseReason(state, defenderId) },
};
