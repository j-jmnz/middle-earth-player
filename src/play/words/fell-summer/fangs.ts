// The words of fangs's choice rows that the generic words do not say, and of its verbs inside a sentence. index.ts gathers them; the choice words of each record are in ../asks/<scenario id>.ts.
import type { FellPlayerWords } from "./types.ts";

export const WORDS: FellPlayerWords = {
  // The questions of the verbs that ask (the records' Picks are worded in ../asks/fangs-in-the-dark.ts). The first player answers all of them for the Bree-landers (alep.bree-landers-player).
  pick: (pick) => {
    switch (pick.verb) {
      case "FangsRevealBree":
        return { verb: "Put into play", prompt: "Choose a card of the Bree-landers deck to put into play for them. The other goes to the bottom of the deck." };
      case "FangsPickSeat":
        return { verb: "Choose", prompt: "Choose a player with no engaged enemy. That player searches for an enemy to engage." };
      case "FangsSearchHighestAttack":
        return { verb: "Add", prompt: "Choose an enemy with the highest Attack to add to the staging area." };
      default:
        return null;
    }
  },
  verb: (instruction) => {
    switch (instruction.verb) {
      case "FangsBreeDeck":
        return "create the Bree-landers deck";
      case "FangsRevealBree":
        return "put a card of the Bree-landers deck into play";
      case "FangsSpendFromJack":
        return `spend ${instruction.amount} of Wolfsbane Jack's resources`;
      case "FangsTurnOver":
        return "turn the card over";
      case "FangsEngagePrevious":
        return `move each engaged ${instruction.trait} enemy to the previous player`;
      case "FangsSearchHighestAttack":
        return "add the enemy with the highest Attack to the staging area";
      case "FangsPickSeat":
        return "choose a player";
      default:
        return null;
    }
  },
};
