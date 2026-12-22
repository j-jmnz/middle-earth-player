// The words of sundown's choice rows that the generic words do not say, and of its verbs inside a sentence. index.ts gathers them; the choice words of each record are in ../asks/<scenario id>.ts.
import type { FellPlayerWords } from "./types.ts";

export const WORDS: FellPlayerWords = {
  // The questions of the verbs that ask (the records' Picks are worded in ../asks/sundown-on-the-shire.ts).
  pick: (pick) => {
    switch (pick.verb) {
      // `card` is set once the Chicken is chosen and Duchess needs a hero (rules/families/fellsummer/sundown/chickens.ts).
      case "SundownTradeChicken":
        return pick.card != null
          ? { verb: "Attach", prompt: "Choose a hero you control to carry Duchess." }
          : { verb: "Trade", prompt: "After Luncheon: trade your Chicken for one set aside or for another player's?", labels: { none: "Keep your Chicken" } };
      case "SundownPutFromHand":
        return { verb: "Put into play", prompt: "After Luncheon: choose a card from your hand to put into play, or none.", labels: { none: "Put nothing into play" } };
      case "SundownTriggerFowl":
        return { verb: "Resolve", prompt: "Choose the Chicken whose Fowl effect resolves next." };
      // A reveal made in place of the encounter deck's has no record (alep.wolf-deck).
      case "SundownRevealWolf":
        return { verb: "Discard", prompt: "The Wolf deck and its discard pile are empty. Choose 1 character in play to discard instead of the reveal." };
      default:
        return null;
    }
  },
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
