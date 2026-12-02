// Rules: dcce.island-map, dcce.exploration (data/rules/entries.json). The verbs src/catalog/families/island.ts adds. The map itself is island/map.ts, traveling on it island/travel.ts, the Gate Key,
// the secrets and the Temple Guardian island/cards.ts, and what a pick or an amount reads of the map island/pick.ts.
import type { RulesFamily } from "../../interpret/family-manifest.ts";
import type { Instruction } from "../../../catalog/boundary.ts";

import { lastPicked } from "../../interpret/player-verbs.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import type { ScenarioState } from "../../core/state.ts";
import type { Focus } from "../index.ts";
import { attachGuarded, engageFromVictory, flipSecret, lookAtSecret, placeProgressInStaging, placeSecrets, raiseThreatToAttach, shuffleIntoPlayerDeck } from "./cards.ts";
import { prepareMap, revealCorners, setActive, syncIsland } from "./map.ts";
import { announceExits } from "./hand.ts";
import { leftCount, playBarred, PLAY_BAR_REASON, switchActiveLocation } from "./nightmare.ts";

export function run(state: ScenarioState, instruction: Instruction, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState | null {
  switch (instruction.verb) {
    case "PrepareIslandMap":
      return prepareMap(state, instruction.temple);
    case "RevealIslandCorners":
      return revealCorners(state);
    case "SetIslandActive":
      return setActive(state, lastPicked(state));
    case "AttachGuarded":
      return attachGuarded(state, instruction, ctx);
    case "PlaceSecrets":
      return placeSecrets(state, instruction);
    case "FlipSecret":
      return flipSecret(state, focus, ctx, steps);
    case "LookAtSecret":
      return lookAtSecret(state, focus);
    case "EngageFromVictory":
      return engageFromVictory(state, instruction, focus, ctx, steps);
    case "PlaceProgressInStaging":
      return placeProgressInStaging(state, instruction, focus, ctx, steps);
    case "ShuffleIntoPlayerDeck":
      return shuffleIntoPlayerDeck(state, instruction, focus, steps);
    case "RaiseThreatToAttach":
      return raiseThreatToAttach(state, instruction, focus, ctx, steps);
    case "SwitchActiveLocation":
      return switchActiveLocation(state, instruction, focus, steps);
    default:
      return null;
  }
}

export const manifest: RulesFamily = { name: "island", settle: { before: (state, ctx) => announceExits(state, ctx), after: syncIsland }, verbs: ["PrepareIslandMap", "RevealIslandCorners", "SetIslandActive", "AttachGuarded", "PlaceSecrets", "FlipSecret", "LookAtSecret", "EngageFromVictory", "PlaceProgressInStaging", "ShuffleIntoPlayerDeck", "RaiseThreatToAttach", "SwitchActiveLocation"], run, amount: (state, amount) => (amount.islandLeftCount ? leftCount(state) : null), play: (state, _cardId, _ctx, how) => playBarred(state, how), playReason: (state, _cardId, _ctx) => (playBarred(state, {}) ? PLAY_BAR_REASON : null) };
