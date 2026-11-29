// Rules: rr.attachment-cards, rr.lasting-effects, rr.shadow-effects, rr.travel, rr.guarded, rr.reveal, rr.engaged, rr.threat-threat-dial (data/rules/entries.json); ledger lines 22037:A:3, 22042:A:1, 22045:A:2, 21017:A:1, 21021:A:1, 21024:A:2, 21025:A:1, 21027:A:2 and those of Danger in Dorwinion (21030 to 21052, 21077 to 21079) and The Temple of Doom (21053 to 21070, 21080 to 21085).
// The circuit of Challenge of the Wainriders (circuit.ts: the stages, the objectives, the damage on The Wainriders' stage, the sweep) and its racing X tests (race.ts) run only while the table holds `circuit`. The verbs src/catalog/families/mordor.ts adds: a treachery of the discard pile attached to an enemy (attach.ts), a lasting effect held by a class of cards (held.ts), the ally Secret Cultist makes an enemy (convert.ts), the Travel effect of the active location resolved as an effect (travel.ts), the
// shadow cards Black Númenórean keeps (shadows.ts), the cards facedown under Seedy Tavern and the events Bribes counts (under.ts), the random set-aside Plot and Cultist cards (set-aside.ts), the damage Overwhelmed bars and the threat raise Darkness in the East reads (rounds.ts), the Power of Mordor deck (power.ts), the cards under a threat dial (dial.ts), the enemies that engage by a constant line (engage.ts) and what the stage 2B cards read of discards (cards.ts).

import type { Instruction } from "../../../catalog/boundary.ts";

import type { EngineStep } from "../../core/intents.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import type { RulesFamily } from "../../interpret/family-manifest.ts";
import type { ScenarioState } from "../../core/state.ts";
import type { Focus } from "../index.ts";
import { archeryTotalAmount } from "./archery.ts";
import { attachTreachery } from "./attach.ts";
import { attachRandomCaptives, freeCampCaptive, placeWardensUnderCamps, releaseWarden } from "./camps.ts";
import { advanceChallengers, buildCircuit, finishRaceStage, circuitAmount, circuitCondition, circuitSweep, placeCircuitObjectives, placeWainridersDamage, removeWainridersDamage, undefeatRaceStage } from "./circuit.ts";
import { racingTest } from "./race.ts";
import { convertAttachedAlly, returnConvertedAlly } from "./convert.ts";
import { modifyHeld } from "./held.ts";
import { discardedTypesAmount, discardCopiesOfLooked } from "./cards.ts";
import { attachShadowToAttacker, guardCondition } from "./guard.ts";
import { discardUnderDial, putUnderDial } from "./dial.ts";
import { eliminateIfDeckEmpty, pickSideQuestInEncounter, shuffleUnderIntoDecks, shuffleUnderThenDraw, trimDeck } from "./deck.ts";
import { defenderBarredByEngagement, mordorSweep } from "./engage.ts";
import { controlsOutnumberStaging } from "./outnumber.ts";
import { pickLowestDefense } from "./pick.ts";
import { revealPowerOfMordor } from "./power.ts";
import { castleTravelUnpayable, damageExhaustedDiscardAttachment, limitDeckSize, shuffleStagedCodes } from "./castle.ts";
import { discardRandomUnder, placeDeckCardsUnder, placePowerCardUnderSideQuests, placeUnderPicked, revealFaceupUnder, takeFromUnderPicked } from "./under-quest.ts";
import { shuffleStages } from "../quest/order.ts";
import { barDamageToEngaged, mordorCondition } from "./rounds.ts";
import { addRandomSetAsideToStaging } from "./set-aside.ts";
import { keepDealtShadow, resolveHeldShadowEffects } from "./shadows.ts";
import { resolveActiveTravel } from "./travel.ts";
import { placeResourcePerDiscarded, revealFacedownUnder } from "./under.ts";

export function run(state: ScenarioState, instruction: Instruction, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState | null {
  switch (instruction.verb) {
    case "AttachTreachery":
      return attachTreachery(state, instruction, focus, ctx);
    case "ModifyHeld":
      return modifyHeld(state, instruction, focus, ctx);
    case "AddRandomSetAsideToStaging":
      return addRandomSetAsideToStaging(state, instruction, focus, ctx, steps);
    case "ConvertAttachedAlly":
      return convertAttachedAlly(state, focus, ctx, steps);
    case "ReturnConvertedAlly":
      return returnConvertedAlly(state, instruction, focus, ctx);
    case "ResolveActiveTravel":
      return resolveActiveTravel(state, focus, ctx, steps);
    case "KeepDealtShadow":
      return keepDealtShadow(state, focus, ctx);
    case "ResolveHeldShadowEffects":
      return resolveHeldShadowEffects(state, focus, ctx, steps);
    case "PlaceResourcePerDiscarded":
      return placeResourcePerDiscarded(state, instruction, focus, ctx);
    case "RevealFacedownUnder":
      return revealFacedownUnder(state, focus, ctx, steps);
    case "BarDamageToEngaged":
      return barDamageToEngaged(state, focus);
    case "ShuffleStagesUnder":
      return shuffleStages(state, instruction.codes);
    case "PickLowestDefense":
      return pickLowestDefense(state, instruction, focus, ctx, steps);
    case "RevealPowerOfMordor":
      return revealPowerOfMordor(state, instruction, ctx, steps);
    case "PutUnderDial":
      return putUnderDial(state, instruction, focus);
    case "DiscardUnderDial":
      return discardUnderDial(state, focus);
    case "DiscardCopiesOfLooked":
      return discardCopiesOfLooked(state, focus, ctx, steps);
    case "AttachShadowToAttacker":
      return attachShadowToAttacker(state, instruction, focus, ctx);
    case "BuildCircuit":
      return buildCircuit(state);
    case "PlaceCircuitObjectives":
      return placeCircuitObjectives(state, instruction);
    case "RacingTest":
      return racingTest(state, instruction, focus, ctx, steps);
    case "PlaceWainridersDamage":
      return placeWainridersDamage(state, instruction, focus, ctx, steps);
    case "RemoveWainridersDamage":
      return removeWainridersDamage(state, instruction, focus, ctx);
    case "UndefeatRaceStage":
      return undefeatRaceStage(state);
    case "AdvanceChallengers":
      return advanceChallengers(state, ctx, steps);
    case "FinishRaceStage":
      return finishRaceStage(state);
    case "TrimDeck":
      return trimDeck(state, instruction, focus);
    case "PickSideQuestInEncounter":
      return pickSideQuestInEncounter(state, instruction, focus, ctx, steps);
    case "ShuffleUnderIntoDecks":
      return instruction.draw == null ? shuffleUnderIntoDecks(state, focus) : shuffleUnderThenDraw(state, instruction.draw, focus, ctx, steps);
    case "EliminateIfDeckEmpty":
      return eliminateIfDeckEmpty(state, focus, steps);
    case "AttachRandomCaptives":
      return attachRandomCaptives(state, instruction, ctx);
    case "PlaceWardensUnderCamps":
      return placeWardensUnderCamps(state, instruction, ctx);
    case "ReleaseWarden":
      return releaseWarden(state, instruction, focus, ctx, steps);
    case "FreeCampCaptive":
      return freeCampCaptive(state, focus, steps);
    case "LimitDeckSize":
      return limitDeckSize(state, instruction, focus);
    case "ShuffleStagedCodes":
      return shuffleStagedCodes(state, instruction);
    case "PlacePowerCardUnderSideQuests":
      return placePowerCardUnderSideQuests(state, ctx);
    case "PlaceDeckCardsUnder":
      return placeDeckCardsUnder(state, instruction, focus, ctx, steps);
    case "PlaceUnderPicked":
      return placeUnderPicked(state, steps);
    case "RevealFaceupUnder":
      return revealFaceupUnder(state, focus, ctx, steps);
    case "DiscardRandomUnder":
      return discardRandomUnder(state, instruction, focus, steps);
    case "TakeFromUnderPicked":
      return takeFromUnderPicked(state, instruction, focus, steps);
    case "DamageExhaustedDiscardAttachment":
      return damageExhaustedDiscardAttachment(state, instruction, focus, ctx, steps);
    default:
      return null;
  }
}

export const manifest: RulesFamily = {
  name: "mordor",
  verbs: ["AttachTreachery", "ModifyHeld", "AddRandomSetAsideToStaging", "ConvertAttachedAlly", "ReturnConvertedAlly", "ResolveActiveTravel", "KeepDealtShadow", "ResolveHeldShadowEffects", "PlaceResourcePerDiscarded", "RevealFacedownUnder", "BarDamageToEngaged", "ShuffleStagesUnder", "PickLowestDefense", "RevealPowerOfMordor", "PutUnderDial", "DiscardUnderDial", "DiscardCopiesOfLooked", "AttachShadowToAttacker", "BuildCircuit", "PlaceCircuitObjectives", "RacingTest", "PlaceWainridersDamage", "RemoveWainridersDamage", "UndefeatRaceStage", "AdvanceChallengers", "FinishRaceStage", "TrimDeck", "PickSideQuestInEncounter", "ShuffleUnderIntoDecks", "EliminateIfDeckEmpty", "AttachRandomCaptives", "PlaceWardensUnderCamps", "ReleaseWarden", "FreeCampCaptive", "LimitDeckSize", "ShuffleStagedCodes", "PlacePowerCardUnderSideQuests", "PlaceDeckCardsUnder", "PlaceUnderPicked", "RevealFaceupUnder", "DiscardRandomUnder", "TakeFromUnderPicked", "DamageExhaustedDiscardAttachment"],
  run,
  condition: (state, condition, scope, ctx) => mordorCondition(state, condition, scope) ?? circuitCondition(state, condition, scope) ?? guardCondition(state, condition, scope) ?? controlsOutnumberStaging(state, condition, ctx),
  amount: (state, found, scope, ctx) => discardedTypesAmount(state, found, ctx) ?? circuitAmount(state, found, ctx) ?? archeryTotalAmount(state, found, scope, ctx),
  settle: { sweep: (state, ctx, steps) => circuitSweep(mordorSweep(state, ctx, steps), ctx) },
  combat: { defense: defenderBarredByEngagement },
  travel: { unpayable: castleTravelUnpayable },
};
