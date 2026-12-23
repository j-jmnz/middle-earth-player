// The words for what bree adds (src/catalog/families/fellsummer/bree.ts and names/bree.ts). `TEMPLATES` and `SAMPLES` are by verb; `CONDITIONS`, `AMOUNTS` and `PICKS` by the name a `fell` condition, amount or pick holds. fellsummer/index.ts gathers them.
import { pck } from "../family-kit.ts";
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
    BreeTurnCostliest: says("the acting player's ally of the highest printed cost (no cost or X counts 0) gains turncoat; the first player picks among a tie"),
    BreeLastGasps: (i, ctx) => ({ text: `trigger the Last Gasp of each of ${pck(i.each, ctx)}, the set fixed as this starts, one after another in the order ${i.by === "actor" ? "that player chooses, who resolves them" : "the first player chooses; the engaged player, else the first player, resolves each"}`, read: ["each", "by", "remaining"] }),
    BreePlaceOnTown: (i) => ({ text: `place ${String(i.amount)} progress on Control the Town, on the active location first as far as it can take it`, read: ["amount"] }),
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
    BreeTurnCostliest: [{ verb: "BreeTurnCostliest" }],
    BreeLastGasps: [{ verb: "BreeLastGasps", each: { type: "enemy", control: "any", engaged: "you" }, by: "actor" }],
    BreePlaceOnTown: [{ verb: "BreePlaceOnTown", amount: 2 }],
  },
  conditions: {
    breeCanPayMore: says("the acting player has a hero who could pay 1 more resource for the played card"),
    breePlayedElsewhere: says("the card was played from somewhere else than a hand"),
    breeTownTakes: says("Control the Town can take more progress"),
    breeTownOrLocationTakes: says("there is an active location or Control the Town can take more progress"),
    breeTownDamageFits: says("the first player's characters can take as much damage as Control the Town holds progress"),
  },
  conditionSamples: [{ kind: "fell", is: "breeCanPayMore" }, { kind: "fell", is: "breePlayedElsewhere" }, { kind: "fell", is: "breeTownTakes" }, { kind: "fell", is: "breeTownOrLocationTakes" }, { kind: "fell", is: "breeTownDamageFits" }],
  amounts: { breeHalfSusie: "half of Susie the Spider's remaining hit points (rounded up)", breeHighestCost: "the highest printed cost among the cards the first player controls", breeStashCost: "the highest printed cost among the cards under this card" },
  picks: { breeStash: "of the player's own under this card", breeDamageable: "that can take damage" },
  pickSamples: [{ type: "card", control: "any", fell: "breeStash" }, { type: "enemy", control: "any", fell: "breeDamageable" }],
  statNotes: {
    breeTownLocked: " (Control the Town cannot be flipped, by its Forced effect or by its Response)",
    breeShortfall: " (when a card effect would remove more progress than this card holds, each player raises their threat by 1)",
    breeTurnsSlain: " (when an attack by this enemy would destroy a printed ally or objective-ally, no damage is placed: it gains turncoat instead)",
  },
};
