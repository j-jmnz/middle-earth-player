// The rules the shared encounter sets of the Fell Summer cycle need: Last Gasp (last-gasp.ts), the end of turncoat (turncoat.ts) and the decks beside the encounter deck with a discard pile of their own.
import { DECKS } from "../../../core/piles.ts";
import { refillDeck } from "../../../core/decks.ts";
import type { FellPart } from "../compose.ts";
import { discardForLastGasp, triggerLastGasp } from "./last-gasp.ts";
import { loseTurncoat } from "./turncoat.ts";

export const part: FellPart = {
  verbs: ["TriggerLastGasp", "DiscardForLastGasp", "LoseTurncoat"],
  run: (state, instruction, focus, ctx, steps) => {
    switch (instruction.verb) {
      case "TriggerLastGasp":
        return triggerLastGasp(state, instruction, focus, ctx, steps);
      case "DiscardForLastGasp":
        return discardForLastGasp(state, instruction, focus, ctx, steps);
      case "LoseTurncoat":
        return loseTurncoat(state, instruction, focus, ctx);
      default:
        return null;
    }
  },
  // "Whenever the Wolf deck is empty, immediately shuffle the Wolf deck discard pile into the Wolf deck" (alep.wolf-deck), and the River deck the same (alep.river-deck). A game that did not deal the deck is left alone.
  settle: { sweep: (state, _ctx, steps) => (state.piles ? refillDeck(refillDeck(state, DECKS.wolf, steps), DECKS.river, steps) : state) },
};
