// The words of pies's choice rows that the generic words do not say, and of its verbs inside a sentence. index.ts gathers them; the choice words of each record are in ../asks/<scenario id>.ts.
import type { FellPlayerWords } from "./types.ts";

export const WORDS: FellPlayerWords = {
  verb: (instruction) => {
    switch (instruction.verb) {
      case "PiesLoseFood":
        return instruction.who === "each" ? "each player discards 1 Food" : instruction.who === "firstPlayer" ? "the first player discards 1 Food" : "discard 1 Food";
      default:
        return null;
    }
  },
};
