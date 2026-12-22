// The rules only Sundown on the Shire (sundown-on-the-shire) needs: its verbs (src/catalog/families/fellsummer/sundown.ts) and its hooks. fellsummer/index.ts composes this part into the family (compose.ts); a hook is a field of `part` with the type the family manifest gives it
// (interpret/family-manifest.ts), and returns null or the same state for what is not this scenario's. Rules: alep.wolf-deck, alep.errata.307101, rr.defending-player.
import { flagged } from "../../../core/state.ts";
import { questProgressNoted } from "../../wizardry/progress.ts";
import type { FellPart } from "../compose.ts";
import { takeChicken, tradeChicken } from "./chickens.ts";
import { sundownDefense } from "./damage.ts";
import { putCardFromHand } from "./put-from-hand.ts";
import { flipTime, timeOfSundown, triggerFowl, triggerTime } from "./time.ts";
import { buildWolfDeck, discardWolfTop, revealWolf } from "./wolf-deck.ts";

export const part: FellPart = {
  verbs: ["SundownBuildWolfDeck", "SundownRevealWolf", "SundownDiscardWolfTop", "SundownTakeChicken", "SundownTradeChicken", "SundownPutFromHand", "SundownFlipTime", "SundownTriggerTime", "SundownTriggerFowl"],
  wholeState: ["SundownBuildWolfDeck", "SundownTakeChicken", "SundownTradeChicken", "SundownFlipTime", "SundownTriggerTime", "SundownTriggerFowl"],
  run: (state, instruction, focus, ctx, steps) => {
    switch (instruction.verb) {
      case "SundownBuildWolfDeck":
        return buildWolfDeck(state, ctx, steps);
      case "SundownRevealWolf":
        return revealWolf(state, instruction, focus, ctx, steps);
      case "SundownDiscardWolfTop":
        return discardWolfTop(state, instruction, focus, ctx, steps);
      case "SundownTakeChicken":
        return takeChicken(state, instruction, focus, ctx, steps);
      case "SundownTradeChicken":
        return tradeChicken(state, instruction, focus, ctx, steps);
      case "SundownPutFromHand":
        return putCardFromHand(state, instruction, focus, ctx, steps);
      case "SundownFlipTime":
        return flipTime(state, instruction);
      case "SundownTriggerTime":
        return triggerTime(state, ctx, steps);
      case "SundownTriggerFowl":
        return triggerFowl(state, instruction, focus, ctx, steps);
      default:
        return null;
    }
  },
  condition: (state, condition, scope) => {
    if (condition.kind !== "fell" || !condition.is.startsWith("sundown")) return null;
    // Packleader hunts at the end of the quest phase (307063:A:3): not in the phase he arrived in (alep.errata.307101), and with less than `min` progress per player placed on the main quest.
    if (condition.is === "sundownPackHunts") return !(scope.sourceId != null && flagged(state, scope.sourceId, "sundownPackArrived")) && !questProgressNoted(state, (condition.min ?? 1) * state.seatCount);
    const time = timeOfSundown(state);
    if (condition.is === "sundownEarly") return time === "morning" || time === "midday";
    if (condition.is === "sundownSunset") return time === "sunset";
    if (condition.is === "sundownLate") return time === "sunset" || time === "night";
    return time === "night";
  },
  combat: { defense: (state, defender) => sundownDefense(state, defender) },
};
