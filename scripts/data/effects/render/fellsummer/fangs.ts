// The words for what fangs adds (src/catalog/families/fellsummer/fangs.ts and names/fangs.ts). `TEMPLATES` and `SAMPLES` are by verb; `CONDITIONS`, `AMOUNTS` and `PICKS` by the name a `fell` condition, amount or pick holds. fellsummer/index.ts gathers them.
import { str } from "../kit.ts";
import { amt } from "../family-kit.ts";
import type { FellWords } from "./kit.ts";

export const WORDS: FellWords = {
  templates: {
    FangsBreeDeck: () => ({ text: "create the Bree-landers deck (alep.bree-landers-deck): Wolfsbane Jack and the Bree-landers objective go to the Bree-landers play area and the rest of the set is shuffled into the deck", read: [] }),
    FangsRevealBree: (i) => ({
      text: i.look === 2 ? "look at the top 2 cards of the Bree-landers deck; the first player puts 1 of them into play and the other goes to the bottom (1 left: that card; none: nothing)" : `reveal the top ${i.look === 1 ? "card" : str(i.look)} of the Bree-landers deck and put it into play (none: nothing)`,
      read: ["look"],
    }),
    FangsPickSeat: (i) => ({ text: str(i.which) === "unengaged" ? "the first player chooses a player not engaged with an enemy (none: nothing)" : `the ${str(i.which) === "breeLanders" ? "Bree-landers" : str(i.which)} player is the chosen player`, read: ["which"] }),
    FangsEngagePrevious: (i) => ({ text: `each engaged ${str(i.trait)} enemy engages the player before the acting player (alep.previous-player)`, read: ["trait"] }),
    FangsTurnOver: () => ({ text: "turn this card over to side B and put it into the staging area, then resolve side B's When Revealed", read: [] }),
    FangsSpendFromJack: (i, ctx) => ({ text: `spend ${amt(i.amount, ctx)} resources from Wolfsbane Jack's pool (with fewer: cannot be paid)`, read: ["amount"] }),
    FangsSearchHighestAttack: () => ({ text: "add 1 enemy with the highest printed Attack in the encounter deck and discard pile to the staging area; the acting player chooses among equals", read: [] }),
  },
  samples: {
    FangsBreeDeck: [{ verb: "FangsBreeDeck" }],
    FangsRevealBree: [{ verb: "FangsRevealBree", look: 1 }, { verb: "FangsRevealBree", look: 2 }],
    FangsPickSeat: [{ verb: "FangsPickSeat", which: "breeLanders" }, { verb: "FangsPickSeat", which: "unengaged" }],
    FangsEngagePrevious: [{ verb: "FangsEngagePrevious", trait: "Wolf" }],
    FangsTurnOver: [{ verb: "FangsTurnOver" }],
    FangsSpendFromJack: [{ verb: "FangsSpendFromJack", amount: 2 }],
    FangsSearchHighestAttack: [{ verb: "FangsSearchHighestAttack" }],
  },
  conditions: {
    fangsBreeDeckHasCards: () => ({ text: "the Bree-landers deck holds a card", read: [] }),
    fangsSeatPicked: () => ({ text: "a player was chosen by the step above", read: [] }),
  },
  conditionSamples: [{ kind: "fell", is: "fangsBreeDeckHasCards" }, { kind: "fell", is: "fangsSeatPicked" }],
  amounts: { fangsBreeAllies: "the number of allies the Bree-landers player controls" },
  picks: {},
  pickSamples: [],
};
