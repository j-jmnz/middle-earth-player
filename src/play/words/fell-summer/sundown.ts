// The words of sundown's choice rows that the generic words do not say, and of its verbs inside a sentence. index.ts gathers them; the choice words of each record are in ../asks/<scenario id>.ts.
import type { FellPlayerWords } from "./types.ts";

export const WORDS: FellPlayerWords = {
  verb: (instruction) => {
    switch (instruction.verb) {
      case "SundownBuildWolfDeck":
        return "create the Wolf deck";
      case "SundownRevealWolf":
        return instruction.engage ? "reveal a card from the Wolf deck and engage it" : "reveal a card from the Wolf deck";
      case "SundownDiscardWolfTop":
        return "discard the top card of the Wolf deck";
      case "SundownTakeChicken":
        return "take a Chicken";
      case "SundownTradeChicken":
        return "trade your Chicken";
      case "SundownPutFromHand":
        return "put a card from your hand into play";
      case "SundownFlipTime":
        return "flip the Time card";
      case "SundownTriggerTime":
        return "trigger the Time card";
      case "SundownTriggerFowl":
        return "trigger the Fowl effects";
      default:
        return null;
    }
  },
};
