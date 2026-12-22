// The words for what bree adds (src/catalog/families/fellsummer/bree.ts and names/bree.ts). `TEMPLATES` and `SAMPLES` are by verb; `CONDITIONS`, `AMOUNTS` and `PICKS` by the name a `fell` condition, amount or pick holds. fellsummer/index.ts gathers them.
import type { FellWords } from "./kit.ts";

const says = (text: string) => () => ({ text, read: [] });

export const WORDS: FellWords = {
  templates: {
    BreeTownArrives: (i) => ({ text: `marker: each time this side is flipped faceup, ${String(i.progress)} progress is placed on it`, read: ["progress"] }),
    BreeFlipWhenEmpty: says("marker: whenever this side holds no progress after Setup, in the middle of another effect too, this card and Bree Crowd flip"),
    BreeFlipTown: says("remove all progress from this card and flip it and Bree Crowd; nothing while the card cannot be flipped"),
    BreeDefeatQuest: says("the players defeat this side quest, as a full one is defeated"),
    BreeStashRandom: says("each player places 1 random card of their hand faceup under this card, still its owner's"),
    BreeReturnStashed: says("the picked card under this card goes back to its owner's hand"),
    BreeDiscardStash: says("every card still under this card goes to its owner's discard pile"),
    BreeMarketPay: says("the acting player spends 1 more resource from a hero who could pay for the played card"),
  },
  samples: {
    BreeTownArrives: [{ verb: "BreeTownArrives", progress: 6 }],
    BreeFlipWhenEmpty: [{ verb: "BreeFlipWhenEmpty" }],
    BreeFlipTown: [{ verb: "BreeFlipTown" }],
    BreeDefeatQuest: [{ verb: "BreeDefeatQuest" }],
    BreeStashRandom: [{ verb: "BreeStashRandom" }],
    BreeReturnStashed: [{ verb: "BreeReturnStashed" }],
    BreeDiscardStash: [{ verb: "BreeDiscardStash" }],
    BreeMarketPay: [{ verb: "BreeMarketPay" }],
  },
  conditions: { breeCanPayMore: says("the acting player has a hero who could pay 1 more resource for the played card") },
  conditionSamples: [{ kind: "fell", is: "breeCanPayMore" }],
  amounts: { breeHalfSusie: "half of Susie the Spider's remaining hit points (rounded up)", breeHighestCost: "the highest printed cost among the cards the first player controls", breeStashCost: "the highest printed cost among the cards under this card" },
  picks: { breeStash: "of the player's own under this card" },
  pickSamples: [{ type: "card", control: "any", fell: "breeStash" }],
};
