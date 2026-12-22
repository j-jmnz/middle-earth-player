// The rules the shared encounter sets of the Fell Summer cycle need: Last Gasp (last-gasp.ts), the end of turncoat (turncoat.ts) and the decks beside the encounter deck with a discard pile of their own.
import { DECKS } from "../../../core/piles.ts";
import { refillDeck } from "../../../core/decks.ts";
import { frameScope } from "../../../interpret/amounts.ts";
import type { ScenarioState } from "../../../core/state.ts";
import type { Focus } from "../../../interpret/family-manifest.ts";
import type { FellPart } from "../compose.ts";
import { dealHeldShadows, discardCostAtLeast, guardFacedown, keepForShadow, matchesDiscarded, pickShadowOf, revealFacedownGuard, shadowTypeHolds } from "./cards.ts";
import { discardForLastGasp, triggerLastGasp } from "./last-gasp.ts";
import { loseTurncoat } from "./turncoat.ts";

const scopePicked = (state: ScenarioState, focus: Focus): string | null => frameScope(state, focus.seat, focus.sourceId).picked?.at(-1) ?? null;

export const part: FellPart = {
  verbs: ["TriggerLastGasp", "DiscardForLastGasp", "LoseTurncoat", "KeepForShadow", "PickShadowOf", "DiscardCostAtLeast", "GuardFacedown", "RevealFacedownGuard"],
  run: (state, instruction, focus, ctx, steps) => {
    switch (instruction.verb) {
      case "TriggerLastGasp":
        return triggerLastGasp(state, instruction, focus, ctx, steps);
      case "DiscardForLastGasp":
        return discardForLastGasp(state, instruction, focus, ctx, steps);
      case "LoseTurncoat":
        return loseTurncoat(state, instruction, focus, ctx);
      case "KeepForShadow":
        return keepForShadow(state, focus);
      case "PickShadowOf":
        return pickShadowOf(state, instruction, focus, ctx);
      case "DiscardCostAtLeast":
        return discardCostAtLeast(state, instruction, focus, ctx, steps);
      case "GuardFacedown":
        return guardFacedown(state, focus, scopePicked(state, focus));
      case "RevealFacedownGuard":
        return revealFacedownGuard(state, focus, ctx, steps);
      default:
        return null;
    }
  },
  // "Whenever the Wolf deck is empty, immediately shuffle the Wolf deck discard pile into the Wolf deck" (alep.wolf-deck), and the River deck the same (alep.river-deck). A game that did not deal the deck is left alone.
  settle: { sweep: (state, _ctx, steps) => dealHeldShadows(state.piles ? refillDeck(refillDeck(state, DECKS.wolf, steps), DECKS.river, steps) : state) },
  condition: shadowTypeHolds,
  pick: matchesDiscarded,
};
