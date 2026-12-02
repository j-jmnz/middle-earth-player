// Rules: mec108.time-x, rr.cannot, rr.engaged, rr.current-quest (data/rules/entries.json); ledger lines 07020:A:2, 07022:A:1, 07023:A:1, 07047:A:1.
// The verbs src/catalog/families/ring-maker.ts adds: time counters taken off the current quest (time.ts), a treachery that goes into a hand and stays there (hand.ts) and the enemy a discard puts into play engaged (engage.ts).
import type { Instruction } from "../../../catalog/boundary.ts";

import { currentCause, UNATTRIBUTED } from "../../core/cause.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import type { RulesFamily } from "../../interpret/family-manifest.ts";
import type { ScenarioState } from "../../core/state.ts";
import type { Focus } from "../index.ts";
import { engageCaptiveHolders, returnAttachedByName } from "./captor.ts";
import { engageTopDiscarded } from "./engage.ts";
import { engageAttachedEnemy, pickOutOfPlayEnemy } from "./mugash.ts";
import { buryDamaged, placeCardUnder, placeDestroyedUnder, placeRandomHandUnder } from "./orcs-search.ts";
import { damageCostUnpayable } from "../nightmare/travel.ts";
import { engageHighestUnpayable } from "./travel.ts";
import { triggerScour } from "./scour.ts";
import { announceThreatZero, attackNalir, eliminateAtLevel } from "./nalir.ts";
import { drawSelfIntoHand, optionalEngageHandBarred } from "./hand.ts";
import { createOutOfPlayDecks, discardEliminatedDecks, revealOutOfPlay, shuffleCopyIntoOutOfPlayDecks, shuffleHandCardIntoOutOfPlay, shuffleIntoOutOfPlayDecks } from "./outofplay.ts";
import { capRefresh } from "./refresh-cap.ts";
import { revealChosenFromDiscard } from "./reveal-chosen.ts";
import { inOwnSurgeChain } from "./surge-chain.ts";
import { darkPathwaySurge, attackBar, defenseBar } from "./nightmare-bars.ts";
import { engageEachDiscarded, engageSeatOfKeyOrGuardian, putTopmostEnemyFromDiscard, removeAllEnemyTime, removeAllEnemyTimeUnpayable } from "./nightmare-moves.ts";
import { removeTimeFromQuest } from "./time.ts";
import { announceProgressRemoved } from "./progress-removed.ts";
import { announceAlliesOverLimit, announceTrialKey, engageSeats } from "./trial-sweeps.ts";
import { addInPlayToVictory, addPickedToStaging, advanceToChosenStage, attachPickedToPrevious, pickSetAside, revealFromVictory, shufflePickedIntoBottom } from "./trials.ts";

export function run(state: ScenarioState, instruction: Instruction, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState | null {
  switch (instruction.verb) {
    case "RemoveTimeFromQuest":
      return removeTimeFromQuest(state, instruction, focus, ctx, steps);
    case "DrawSelfIntoHand":
      return drawSelfIntoHand(state, instruction, focus);
    case "EngageTopDiscarded":
      return engageTopDiscarded(state, instruction, focus, ctx, steps);
    case "CreateOutOfPlayDecks":
      return createOutOfPlayDecks(state, instruction);
    case "ShuffleIntoOutOfPlayDecks":
      return shuffleIntoOutOfPlayDecks(state, instruction);
    case "ShuffleCopyIntoOutOfPlayDecks":
      return shuffleCopyIntoOutOfPlayDecks(state, instruction);
    case "PickOutOfPlayEnemy":
      return pickOutOfPlayEnemy(state, instruction, focus, ctx, steps);
    case "EngageAttachedEnemy":
      return engageAttachedEnemy(state, instruction, ctx, steps);
    case "RevealOutOfPlay":
      return revealOutOfPlay(state, instruction, focus, ctx, steps);
    case "ReturnAttachedEnemy":
      return returnAttachedByName(state, instruction, ctx);
    case "ShuffleHandCardIntoOutOfPlay":
      return shuffleHandCardIntoOutOfPlay(state, focus);
    case "CapRefresh":
      return capRefresh(state, instruction, focus, ctx, steps);
    case "RevealChosenFromDiscard":
      return revealChosenFromDiscard(state, instruction, focus, ctx, steps);
    case "AdvanceToChosenStage":
      return advanceToChosenStage(state, instruction, focus, steps);
    case "PickSetAside":
      return pickSetAside(state, instruction, focus, ctx);
    case "AttachPickedToPrevious":
      return attachPickedToPrevious(state);
    case "AddPickedToStaging":
      return addPickedToStaging(state, focus, ctx, steps);
    case "ShufflePickedIntoBottom":
      return shufflePickedIntoBottom(state, instruction);
    case "RevealFromVictory":
      return revealFromVictory(state, instruction, focus, ctx, steps);
    case "AddInPlayToVictory":
      return addInPlayToVictory(state, instruction, ctx);
    case "NoteEncounterDiscards":
      return { ...state, modifiers: [...state.modifiers, { instanceId: "table", sourceId: focus.sourceId ?? "table", stat: "noteEncounterDiscards", amount: 1, until: "endOfGame" }] };
    case "AttackNalir":
      return attackNalir(state, ctx, steps, instruction.enemy);
    case "EliminateAtLevel":
      return eliminateAtLevel(state, steps);
    case "TriggerScour":
      return triggerScour(state, instruction, focus, ctx, steps);
    case "PlaceRandomHandUnder":
      return placeRandomHandUnder(state, instruction, steps);
    case "PlaceDestroyedUnder":
      return placeDestroyedUnder(state, instruction, focus);
    case "PlaceCardUnder":
      return placeCardUnder(state, instruction, focus, steps);
    case "ExcessToActiveLocation":
      return state.pendingAttack ? { ...state, pendingAttack: { ...state.pendingAttack, excessToActive: currentCause(steps, UNATTRIBUTED) } } : state;
    case "PutTopmostEnemyFromDiscard":
      return putTopmostEnemyFromDiscard(state, instruction, focus, ctx, steps);
    case "EngageEachDiscarded":
      return engageEachDiscarded(state, focus, ctx, steps);
    case "EngageSeatOfKeyOrGuardian":
      return engageSeatOfKeyOrGuardian(state, instruction, focus, ctx, steps);
    case "RemoveAllEnemyTime":
      return removeAllEnemyTime(state, ctx);
    case "FirstTreacheryWithoutSurgeSurges":
    case "EngageCaptiveHolder":
    case "EngageSeat":
    case "BuryDamagedLocations":
      return state;
    default:
      return null;
  }
}

export const manifest: RulesFamily = { name: "ring-maker", verbs: ["NoteEncounterDiscards", "RemoveTimeFromQuest", "DrawSelfIntoHand", "EngageTopDiscarded", "CreateOutOfPlayDecks", "ShuffleIntoOutOfPlayDecks", "RevealOutOfPlay", "ShuffleHandCardIntoOutOfPlay", "ReturnAttachedEnemy", "RevealChosenFromDiscard", "CapRefresh", "EngageCaptiveHolder", "AdvanceToChosenStage", "PickSetAside", "AttachPickedToPrevious", "AddPickedToStaging", "ShufflePickedIntoBottom", "RevealFromVictory", "AddInPlayToVictory", "EngageSeat", "AttackNalir", "EliminateAtLevel", "TriggerScour", "BuryDamagedLocations", "PlaceRandomHandUnder", "PlaceDestroyedUnder", "ExcessToActiveLocation", "PutTopmostEnemyFromDiscard", "EngageEachDiscarded", "EngageSeatOfKeyOrGuardian", "RemoveAllEnemyTime", "FirstTreacheryWithoutSurgeSurges", "PlaceCardUnder", "ShuffleCopyIntoOutOfPlayDecks", "PickOutOfPlayEnemy", "EngageAttachedEnemy"], run, settle: { sweep: (state, ctx, steps) => buryDamaged(announceProgressRemoved(announceThreatZero(announceAlliesOverLimit(announceTrialKey(engageSeats(discardEliminatedDecks(engageCaptiveHolders(state, ctx, steps)), ctx, steps), ctx), ctx), ctx), ctx, steps), ctx, steps) }, deckReset: { hold: inOwnSurgeChain }, revealed: darkPathwaySurge, combat: { attack: attackBar, defense: defenseBar }, optionalEngage: optionalEngageHandBarred, travel: { unpayable: (state, instruction, ctx, locationId) => removeAllEnemyTimeUnpayable(state, instruction, ctx) || damageCostUnpayable(state, instruction, ctx, locationId) || engageHighestUnpayable(state, instruction, ctx) } };
