// How long a lasting effect lasts, in words: the card preview's lines (cards/card-effects.ts), a revealed card's line (words/reveal-effect.ts)
// and an effect's instruction or prompt (words/instruction.ts, words/choice.ts) say it the same way.
import type { ModifierUntil } from "../../catalog/boundary.ts";

/** How long a lasting effect lasts, in the preview's words. */
export const UNTIL: Readonly<Record<ModifierUntil, string>> = {
  endOfPhase: "until the end of the phase",
  endOfRound: "until the end of the round",
  endOfCombat: "until the end of the combat phase",
  endOfQuestPhase: "until the end of the quest phase",
  endOfAttack: "until the end of the attack",
  whileSourceInPlay: "while it is in play",
  whileSourceActive: "while it is the active location",
  whileSourceInVictory: "while it is in the victory display",
  endOfGame: "for the rest of the game",
};

/** " until the end of the phase" or " until the end of the round" after an instruction's words; nothing for any other length, which those words leave unsaid. */
export function untilTail(until: ModifierUntil | undefined): string {
  return until === "endOfPhase" || until === "endOfRound" ? ` ${UNTIL[until]}` : "";
}
