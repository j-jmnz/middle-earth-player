// The words of the verbs the cycle's shared rules add (Last Gasp, the end of turncoat).
import type { FellPlayerWords } from "./types.ts";

export const WORDS: FellPlayerWords = {
  verb: (instruction) => {
    switch (instruction.verb) {
      case "TriggerLastGasp":
        return instruction.each ? "trigger the Last Gasp effects" : "trigger the Last Gasp effect";
      case "DiscardForLastGasp":
        return "discard cards from the encounter deck and resolve a Last Gasp effect among them";
      case "LoseTurncoat":
        return "it loses turncoat";
      default:
        return null;
    }
  },
};
