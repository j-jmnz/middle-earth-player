// Rules: dcce.stormcallers-area, dcce.stormcallers-area-stages, dcce.campaign-mode (data/rules/entries.json). The verbs src/catalog/families/stormcaller.ts adds. The area and its cards are in
// stormcaller/area.ts, the Stormcaller's quest stage in stormcaller/stage.ts, what a record reads in stormcaller/values.ts.
import type { RulesFamily } from "../../interpret/family-manifest.ts";
import type { Instruction } from "../../../catalog/boundary.ts";

import { lastPicked } from "../../interpret/player-verbs.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import type { ScenarioState } from "../../core/state.ts";
import type { Focus } from "../index.ts";
import { hasTrait } from "../../interpret/conditions.ts";
import { printedOf } from "../../core/printed.ts";
import { flipStormcaller, moveToStormcallerArea, prepareStormcallerArea, syncStormcallerArea } from "./area.ts";
import { moveProgressToStormcaller, placeProgressOnStormcaller, stormcallerProgress } from "./stage.ts";

export function run(state: ScenarioState, instruction: Instruction, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState | null {
  switch (instruction.verb) {
    case "PrepareStormcallerArea":
      return prepareStormcallerArea(state, instruction, ctx);
    case "FlipStormcaller":
      return flipStormcaller(state);
    case "MoveProgressToStormcaller":
      return moveProgressToStormcaller(state, instruction, focus, ctx, steps);
    case "StormcallerProgress":
      return stormcallerProgress(state, ctx, steps);
    case "MoveToStormcallerArea":
      return moveToStormcallerArea(state, instruction.target === "picked" ? lastPicked(state) : focus.sourceId, ctx, focus.seat);
    case "PlaceProgressOnStormcaller":
      return placeProgressOnStormcaller(state, instruction, focus, ctx, steps);
    // The stage's definition carries the number (catalog/scenario-data.ts stageOf): nothing runs when the record is resolved.
    case "CatchUpWins":
      return state;
    default:
      return null;
  }
}

// "Discard cards from the top of the encounter deck until a Ship enemy is discarded" is a Travel cost the players cannot pay when no card in the deck or its discard pile matches (904906:A:2, rr.travel).
function travelUnpayable(state: ScenarioState, instruction: Instruction, ctx: ReduceContext): boolean {
  if (instruction.verb !== "DiscardUntil" || instruction.reshuffle !== true) return false;
  const wanted = (id: string) => state.cards[id] != null && instruction.type === printedOf(ctx.cards, state.cards[id]!.code).type && (instruction.trait == null || hasTrait(state, id, instruction.trait, ctx));
  return ![...state.encounterDeck, ...state.encounterDiscard].some(wanted);
}

export const manifest: RulesFamily = { name: "stormcaller", travel: { unpayable: travelUnpayable }, settle: { after: (state) => syncStormcallerArea(state) }, verbs: ["PrepareStormcallerArea", "FlipStormcaller", "MoveProgressToStormcaller", "StormcallerProgress", "MoveToStormcallerArea", "CatchUpWins", "PlaceProgressOnStormcaller"], run };
