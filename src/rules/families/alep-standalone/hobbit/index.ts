// Rules: alep.the-hobbit-quest-structure, alep.the-hobbit-boons-area, alep.the-hobbit-resolution-effects (data/rules/entries.json). The verbs and hooks of The Hobbit (src/catalog/families/alep-standalone/hobbit.ts), run by the alep-standalone family (../index.ts): one dispatch,
// the files of this folder hold the rest. Every function stops at `state.hobbit` or at a card only this scenario deals, so a game of another scenario never reads past it.
import type { Instruction } from "../../../../catalog/boundary.ts";
import type { EngineStep } from "../../../core/intents.ts";
import type { ScenarioState } from "../../../core/state.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import type { Focus } from "../../index.ts";
import { attackPickedCharacter, moveFromStagePile, searchStagePile } from "./army.ts";
import { clearBarrels, distributeBarrels } from "./barrels.ts";
import { dealBurdens, earnBoon } from "./boons.ts";
import { discardTopMatching, nameCardType, noteMerrymaking } from "./smaug.ts";
import { flipHeldStage, flipToFront, revealByCode, triggerResolution } from "./flow.ts";
import { noteBolgSeats } from "./hooks.ts";
import { attachLongingToPicked } from "./longing.ts";
import { placePoison, removePoison, replacePoisonWithDamage } from "./poison.ts";
import { buildRiddleDeck, noteRiddled, removeRiddleDeck, revealRiddle, scoreRiddle } from "./riddles.ts";
import { advanceStageFromPile, buildFinalDeck, createStagePiles, moveToStagePile } from "./piles.ts";

/** The verbs of this folder, listed in the family manifest. */
export const HOBBIT_RUNS = ["CreateStagePiles", "AdvanceStageFromPile", "MoveToStagePile", "BuildFinalDeck", "TriggerResolution", "FlipToFront", "HoldStageFaceup", "FlipHeldStage", "EarnBoon", "DealBurdens", "RevealByCode", "BuildRiddleDeck", "RevealRiddle", "NoteRiddled", "ScoreRiddle", "RemoveRiddleDeck", "PlacePoison", "RemovePoison", "ReplacePoisonWithDamage", "DistributeBarrels", "ClearBarrels", "NameCardType", "DiscardTopMatching", "MoveFromStagePile", "SearchStagePile", "AttackPickedCharacter", "NoteMerrymaking", "AttachLongingToPicked", "NoteBolgSeats"] as const;

/** Runs a verb of The Hobbit, or returns null when the instruction is not one of them. */
export function runHobbit(state: ScenarioState, instruction: Instruction, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState | null {
  switch (instruction.verb) {
    case "CreateStagePiles":
      return createStagePiles(state, ctx);
    case "AdvanceStageFromPile":
      return advanceStageFromPile(state, ctx);
    case "MoveToStagePile":
      return moveToStagePile(state, instruction, ctx);
    case "BuildFinalDeck":
      return buildFinalDeck(state, ctx);
    case "TriggerResolution":
      return triggerResolution(state, instruction, focus, ctx, steps);
    case "FlipToFront":
      return flipToFront(state, focus.sourceId, ctx, steps);
    case "HoldStageFaceup":
      return state;
    case "FlipHeldStage":
      return flipHeldStage(state, focus.sourceId, ctx, steps);
    case "EarnBoon":
      return earnBoon(state, instruction, ctx);
    case "DealBurdens":
      return dealBurdens(state);
    case "RevealByCode":
      return revealByCode(state, instruction, ctx, steps);
    case "BuildRiddleDeck":
      return buildRiddleDeck(state, ctx);
    case "RevealRiddle":
      return revealRiddle(state, ctx);
    case "NoteRiddled":
      return noteRiddled(state, ctx);
    case "ScoreRiddle":
      return scoreRiddle(state, focus, steps);
    case "RemoveRiddleDeck":
      return removeRiddleDeck(state);
    case "PlacePoison":
      return placePoison(state, instruction, focus);
    case "RemovePoison":
      return removePoison(state, instruction);
    case "ReplacePoisonWithDamage":
      return replacePoisonWithDamage(state);
    case "DistributeBarrels":
      return distributeBarrels(state, instruction, focus, ctx, steps);
    case "ClearBarrels":
      return clearBarrels(state);
    case "NameCardType":
      return nameCardType(state, instruction, focus, steps);
    case "DiscardTopMatching":
      return discardTopMatching(state, focus, ctx);
    case "MoveFromStagePile":
      return moveFromStagePile(state, instruction, ctx);
    case "SearchStagePile":
      return searchStagePile(state, instruction, focus, ctx, steps);
    case "AttackPickedCharacter":
      return attackPickedCharacter(state, focus, ctx, steps);
    case "NoteMerrymaking":
      return noteMerrymaking(state);
    case "NoteBolgSeats":
      return noteBolgSeats(state);
    case "AttachLongingToPicked":
      return attachLongingToPicked(state, focus.sourceId);
    default:
      return null;
  }
}
