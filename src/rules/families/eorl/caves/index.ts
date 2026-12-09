// Rules: alep.cave, alep.caves-map-setup, alep.clues (data/rules/entries.json). The verbs of The Glittering Caves, run by the eorl family (../index.ts): one dispatch, the files of this folder hold the rest.
import type { Instruction } from "../../../../catalog/boundary.ts";
import type { EngineStep } from "../../../core/intents.ts";
import type { ScenarioState } from "../../../core/state.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import type { Focus } from "../../index.ts";
import { setUpClues } from "./clue-setup.ts";
import { attachToCave, dealToHelm, helmAttacks, placeProgressOnCave, swapCaves } from "./cards.ts";
import { discardUntilEngage, nameAndDiscardMatch, revealChosenTreachery } from "./choices.ts";
import { discardAttachmentsUntil, discardCharactersUntil, discardCostly, discardOneAttachmentEach, removeEvents } from "./costs.ts";
import { flipHelm, moveHelm } from "./helm.ts";
import { movePlayerToken } from "./move.ts";
import { distributeCaveProgress } from "./progress.ts";
import { attachHorn, completeSearch, removeProgressFromCave, searchThisCave } from "./search.ts";
import { setUpCavesMap } from "./setup.ts";

/** The verbs of this folder, listed in the family manifest. */
export const CAVES_VERBS = ["SetUpCavesMap", "SetUpClues", "MovePlayerToken", "SearchThisCave", "CompleteSearch", "AttachHornToUndamaged", "RemoveProgressFromCave", "DistributeCaveProgress", "MoveHelm", "FlipHelm", "DiscardCostly", "RemoveEventsFromGame", "DiscardCharactersUntil", "DiscardAttachmentsUntil", "DiscardOneAttachmentEach", "NameAndDiscardMatch", "RevealChosenTreachery", "DiscardUntilEngage", "PlaceProgressOnCave", "DealToHelm", "HelmAttacks", "AttachToCave", "SwapCaves"] as const;

/** Runs a verb of The Glittering Caves, or returns null when the instruction is not one of them. */
export function runCaves(state: ScenarioState, instruction: Instruction, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState | null {
  switch (instruction.verb) {
    case "SetUpCavesMap":
      return setUpCavesMap(state, focus, ctx, steps);
    case "SetUpClues":
      return setUpClues(state, focus, ctx, steps);
    case "MovePlayerToken":
      return movePlayerToken(state, instruction, focus, ctx, steps);
    case "SearchThisCave":
      return searchThisCave(state, focus, ctx, steps);
    case "CompleteSearch":
      return completeSearch(state, focus, ctx);
    case "AttachHornToUndamaged":
      return attachHorn(state, instruction);
    case "RemoveProgressFromCave":
      return removeProgressFromCave(state, instruction, focus);
    case "DistributeCaveProgress":
      return distributeCaveProgress(state, instruction, focus, ctx, steps);
    case "DiscardCostly":
      return discardCostly(state, instruction, focus, ctx, steps);
    case "RemoveEventsFromGame":
      return removeEvents(state, focus, ctx);
    case "DiscardCharactersUntil":
      return discardCharactersUntil(state, instruction, focus, ctx, steps);
    case "DiscardAttachmentsUntil":
      return discardAttachmentsUntil(state, instruction, focus, ctx, steps);
    case "DiscardOneAttachmentEach":
      return discardOneAttachmentEach(state, instruction, focus, ctx, steps);
    case "NameAndDiscardMatch":
      return nameAndDiscardMatch(state, instruction, focus, ctx, steps);
    case "RevealChosenTreachery":
      return revealChosenTreachery(state, instruction, focus, ctx, steps);
    case "DiscardUntilEngage":
      return discardUntilEngage(state, focus, ctx, steps);
    case "PlaceProgressOnCave":
      return placeProgressOnCave(state, instruction, focus, steps);
    case "DealToHelm":
      return dealToHelm(state, instruction, focus);
    case "HelmAttacks":
      return helmAttacks(state, instruction, ctx, steps);
    case "AttachToCave":
      return attachToCave(state, instruction, focus, steps);
    case "SwapCaves":
      return swapCaves(state, instruction, focus, steps);
    case "MoveHelm":
      return moveHelm(state, instruction, focus, steps);
    case "FlipHelm":
      return flipHelm(state, instruction);
    default:
      return null;
  }
}
