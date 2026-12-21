// Rules: alep.the-mirror-of-galadriel-modular, alep.faq-the-mirror-of-galadriel-decks (data/rules/entries.json). The verbs and hooks of The Mirror of Galadriel (src/catalog/families/alep-standalone/mirror.ts), run by the alep-standalone family (../index.ts).
// Every function stops at `state.mirror` or at a card only this scenario deals, so a game of another scenario never reads past it.
import type { Amount, Condition, Instruction } from "../../../../catalog/boundary.ts";
import type { EngineStep } from "../../../core/intents.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { flagged, heldAmount, updateCard } from "../../../core/state.ts";
import type { Scope } from "../../../interpret/conditions.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { moveCard } from "../../../core/zones.ts";
import { retreat } from "./active.ts";
import { boonsEarned } from "./boons.ts";
import { searchForAlly } from "./search.ts";
import { playDeckTop } from "./deck-top.ts";
import { earnMirrorBoon, putBoonIntoPlay, putLogBoonsIntoPlay, setAsideBoons } from "./earn.ts";
import { attachDiscarded, discardAttachment, discardOrRetreat, fewAttachments } from "./attachments.ts";
import { doubleHeroValue } from "./double.ts";
import { attachRingToSauron, flipGandalf, triggerGandalfFlip, triggerGiveMeTheRing, triggerRingAttached, turnCharacter, turnEveryFifth } from "./ring.ts";
import type { Focus } from "../../index.ts";
import { printedOf } from "../../../core/printed.ts";
import { waveOf } from "./faces.ts";
import { attachAllyUnder, damageDeserters, discardAllyUnder, discardCommonTrait, keepEngagedWith, markSubject, placeProgressOnLocations, undoThreatTokens } from "./locations.ts";
import { chooseModules, removeUnchosen, resolveChosen } from "./setup.ts";
import { buildVillainDeck, buildWaveDeck, engageWaveCard, offerWaveEngage, revealFromWaveDeck, revealWaveObjective, setCurrentWave, shuffleWaveIntoEncounter } from "./waves.ts";

/** The verbs of this folder, listed in the family manifest. */
export const MIRROR_RUNS = ["ChooseModuleObjectives", "ShowSideB", "RemoveUnchosenObjectives", "ResolveChosenObjectives", "BuildWaveDeck", "RevealWaveObjective", "SetCurrentWave", "ShuffleWaveIntoEncounter", "RevealFromWaveDeck", "OfferWaveEngage", "EngageWaveCard", "FlipIntoStaging", "Retreat", "BuildVillainDeck", "TurnCharacter", "AttachRingToSauron", "TriggerGiveMeTheRing", "PlaceProgressOnLocations", "AttachAllyUnder", "DiscardAllyUnder", "UndoThreatTokens", "DiscardCommonTrait", "MarkSubject", "TriggerRingAttached", "DoubleHeroValue", "DiscardOrRetreat", "DiscardAttachment", "AttachDiscarded", "DamageDeserters", "KeepEngagedWith", "TriggerGandalfFlip", "FlipGandalf", "TurnEveryFifth", "CutRetreat", "SetAsideBoons", "EarnMirrorBoon", "PutBoonIntoPlay", "PutLogBoonsIntoPlay", "SearchForAlly", "DeckTopsPlay", "PlayDeckTop"] as const;

/** Runs a verb of The Mirror of Galadriel, or returns null when the instruction is not one of them. */
export function runMirror(state: ScenarioState, instruction: Instruction, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState | null {
  switch (instruction.verb) {
    case "ChooseModuleObjectives":
      return chooseModules(state, instruction, focus, ctx);
    case "RemoveUnchosenObjectives":
      return removeUnchosen(state, ctx);
    case "ResolveChosenObjectives":
      return resolveChosen(state, ctx, steps);
    case "BuildVillainDeck":
      return buildVillainDeck(state, instruction, ctx);
    case "BuildWaveDeck":
      return buildWaveDeck(state, instruction, focus);
    case "RevealWaveObjective":
      return revealWaveObjective(state, instruction, ctx, steps);
    case "SetCurrentWave":
      return setCurrentWave(state, instruction);
    case "ShuffleWaveIntoEncounter":
      return shuffleWaveIntoEncounter(state, instruction);
    case "RevealFromWaveDeck":
      return revealFromWaveDeck(state, focus, ctx, steps);
    case "OfferWaveEngage":
      return offerWaveEngage(state, instruction, focus, ctx);
    case "EngageWaveCard":
      return engageWaveCard(state, instruction, focus, steps);
    case "FlipIntoStaging":
      return focus.sourceId && state.cards[focus.sourceId] ? updateCard(moveCard(state, focus.sourceId, { zone: "staging" }), focus.sourceId, { face: "B", controller: null }) : state;
    case "ShowSideB":
      return focus.sourceId && state.cards[focus.sourceId]?.zone === "attached" ? updateCard(state, focus.sourceId, { face: "B" }) : state;
    case "SetAsideBoons":
      return setAsideBoons(state, ctx);
    case "EarnMirrorBoon":
      return earnMirrorBoon(state, instruction, focus, ctx, steps);
    case "PutBoonIntoPlay":
      return putBoonIntoPlay(state, instruction, focus, ctx, steps);
    case "PutLogBoonsIntoPlay":
      return putLogBoonsIntoPlay(state, instruction, focus, ctx, steps);
    case "DeckTopsPlay":
      return state;
    case "PlayDeckTop":
      return playDeckTop(state, instruction, focus, ctx, steps);
    case "SearchForAlly":
      return searchForAlly(state, instruction, focus, ctx, steps);
    case "CutRetreat":
      return state.mirror ? { ...state, mirror: { ...state.mirror, retreatCut: (state.mirror.retreatCut ?? 0) + instruction.amount } } : state;
    case "Retreat":
      return retreat(state, instruction, focus, ctx, steps);
    case "TurnCharacter":
      return turnCharacter(state, instruction, focus, ctx, steps);
    case "AttachRingToSauron":
      return attachRingToSauron(state);
    case "TriggerGiveMeTheRing":
      return triggerGiveMeTheRing(state, focus, ctx, steps);
    case "PlaceProgressOnLocations":
      return placeProgressOnLocations(state, instruction, focus, ctx, steps);
    case "AttachAllyUnder":
      return attachAllyUnder(state, focus, ctx);
    case "DiscardAllyUnder":
      return discardAllyUnder(state, focus);
    case "UndoThreatTokens":
      return undoThreatTokens(state, instruction, focus, ctx);
    case "DiscardCommonTrait":
      return discardCommonTrait(state, instruction, focus, ctx);
    case "TriggerRingAttached":
      return triggerRingAttached(state, focus, ctx, steps);
    case "DoubleHeroValue":
      return doubleHeroValue(state, instruction, focus, ctx);
    case "DiscardOrRetreat":
      return discardOrRetreat(state, instruction, focus, ctx);
    case "DamageDeserters":
      return damageDeserters(state, instruction, focus, ctx, steps);
    case "AttachDiscarded":
      return attachDiscarded(state, instruction, focus, ctx, steps);
    case "DiscardAttachment":
      return discardAttachment(state, instruction, ctx, steps);
    case "KeepEngagedWith":
      return keepEngagedWith(state, focus);
    case "TriggerGandalfFlip":
      return triggerGandalfFlip(state, focus, ctx, steps);
    case "FlipGandalf":
      return flipGandalf(state);
    case "TurnEveryFifth":
      return turnEveryFifth(state, focus, ctx);
    case "MarkSubject":
      return markSubject(state, focus);
    default:
      return null;
  }
}

/** A Wave or Villain objective revealed shows side B, whatever the reveal turned it to (faces.ts). */
export function faceOnReveal(state: ScenarioState, id: string, ctx: ReduceContext): ScenarioState {
  const card = state.cards[id];
  return state.mirror && card && card.face !== "B" && waveOf(printedOf(ctx.cards, card.code).traits) != null ? updateCard(state, id, { face: "B" }) : state;
}

/** The condition `mirror`: null for any other kind. */
export function mirrorCondition(state: ScenarioState, condition: Condition, scope: Scope, ctx: ReduceContext): boolean | null {
  if (condition.kind !== "mirror") return null;
  // `subjectUnmarked`: the card the event is about holds no `fellBackUsed` mark (no copy of Fall Back! resolved for this location yet).
  if (condition.is === "fiveBoons") return boonsEarned(state, scope.actor) >= 5;
  if (condition.is === "easy") return flagged(state, "table", "easyMode");
  // `siegeForced` (505019:A:2, 506068:A:2): the Forced of Siege of Middle-earth is ignored in even-numbered rounds when playing easy mode.
  if (condition.is === "siegeForced") return state.round % 2 === 1 || !mirrorCondition(state, { ...condition, is: "easy" }, scope, ctx);
  // `byYou`: the `exhausted` event was not made by an encounter card's effect (`exhaustedBy` notes that card as `other`): "After you exhaust" (506063:A:2).
  if (condition.is === "byYou") return scope.other == null;
  if (condition.is === "handAtLeastThree") return (state.seats[scope.actor]?.hand.length ?? 0) >= 3;
  if (condition.is === "fewAttachments") return fewAttachments(state, scope.actor, ctx);
  if (condition.is === "subjectUnmarked") return scope.subject == null || heldAmount(state, scope.subject, "fellBackUsed") === 0;
  return state.round % 2 === 1;
}

/** The amount `mirrorBoons`, the boons the actor has earned, or null for any other amount. */
export function mirrorAmount(state: ScenarioState, amount: Exclude<Amount, number>, scope: { readonly actor: number; readonly x?: number }): number | null {
  if (!amount.mirrorBoons) return null;
  const earned = boonsEarned(state, scope.actor);
  return amount.mirrorBoons === "cappedByX" ? Math.min(earned, scope.x ?? 0) : earned;
}
