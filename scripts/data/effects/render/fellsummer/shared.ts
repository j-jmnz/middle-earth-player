// The words for what the cycle's shared rules add (src/catalog/families/fellsummer/shared.ts): Last Gasp and the end of turncoat.
import { cardRef } from "../amounts.ts";
import { amt, pck } from "../family-kit.ts";
import type { FellWords } from "./kit.ts";

const WHOSE = "the player engaged with it resolving it, else the first player";

export const WORDS: FellWords = {
  templates: {
    TriggerLastGasp: (i, ctx) => {
      const who = i.by === "actor" ? "the acting player resolving it" : WHOSE;
      const what = i.each !== undefined ? `every ${pck(i.each, ctx)}, one after the other, each with` : i.of !== undefined ? `${cardRef(i.of)}, with` : "the card picked for it, with";
      return { text: `trigger the Last Gasp effect (alep.last-gasp) of ${what} ${who}; the card stays where it is, and the effect notes the option lastGasp when any was triggered`, read: ["of", "each", "by"] };
    },
    DiscardForLastGasp: (i, ctx) => ({ text: `discard ${amt(i.count, ctx)} card(s) from the top of the encounter deck; the acting player chooses one of them that prints a Last Gasp and resolves that effect (none: nothing; one: no choice)`, read: ["count"] }),
    LoseTurncoat: (i) => ({ text: `${cardRef(i.of)} loses turncoat (alep.turncoat-characters): its tokens are discarded and its owner takes it back with its attachments (the first player an objective-ally); nothing for a card without turncoat`, read: ["of"] }),
    KeepForShadow: () => ({ text: "this card goes facedown to the first player's play area; the next time an enemy attacks that player it is dealt to that enemy as an additional shadow card", read: [] }),
    PickShadowOf: (i) => ({ text: `the shadow card with the ${String(i.cardType)} card type dealt to this enemy becomes the picked card, so that a later reveal reveals that same card (none: nothing)`, read: ["cardType"] }),
    DiscardCostAtLeast: (i, ctx) => ({ text: `the first player chooses and discards cards they control with a printed cost, one at a time, until the combined printed cost is at least ${amt(i.amount, ctx)}, "your" being the first player (less than that in all: every one of them is discarded)`, read: ["amount"] }),
    GuardFacedown: () => ({ text: "the picked card is attached to this card facedown, as a guarded attachment", read: [] }),
    RevealFacedownGuard: () => ({ text: "the card held facedown by this card is revealed by the first player", read: [] }),
  },
  samples: {
    TriggerLastGasp: [{ verb: "TriggerLastGasp", of: "attacker" }, { verb: "TriggerLastGasp", each: { type: "enemy", control: "any", trait: "Wolf-cult" } }, { verb: "TriggerLastGasp", by: "actor" }],
    DiscardForLastGasp: [{ verb: "DiscardForLastGasp", count: 3 }],
    LoseTurncoat: [{ verb: "LoseTurncoat", of: "picked" }],
    KeepForShadow: [{ verb: "KeepForShadow" }],
    PickShadowOf: [{ verb: "PickShadowOf", cardType: "location" }],
    DiscardCostAtLeast: [{ verb: "DiscardCostAtLeast", amount: { threat: "tens" } }],
    GuardFacedown: [{ verb: "GuardFacedown" }],
    RevealFacedownGuard: [{ verb: "RevealFacedownGuard" }],
  },
  conditions: {
    sharedShadowType: (c) => ({ text: `this enemy holds a shadow card with the ${String(c.name)} card type`, read: ["name"] }),
  },
  conditionSamples: [{ kind: "fell", is: "sharedShadowType", name: "location" }],
  amounts: {},
  picks: { sharedMatchingDiscarded: "cost-matching (the printed cost of the card just discarded)", sharedEngagedWithDefender: "defender-engaged (engaged with the player this enemy is attacking)" },
  pickSamples: [{ type: "card", control: "you", fell: "sharedMatchingDiscarded" }, { type: "enemy", control: "any", fell: "sharedEngagedWithDefender" }],
};
