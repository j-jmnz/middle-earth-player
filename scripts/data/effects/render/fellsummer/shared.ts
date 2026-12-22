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
  },
  samples: {
    TriggerLastGasp: [{ verb: "TriggerLastGasp", of: "attacker" }, { verb: "TriggerLastGasp", each: { type: "enemy", control: "any", trait: "Wolf-cult" } }, { verb: "TriggerLastGasp", by: "actor" }],
    DiscardForLastGasp: [{ verb: "DiscardForLastGasp", count: 3 }],
    LoseTurncoat: [{ verb: "LoseTurncoat", of: "picked" }],
  },
  conditions: {},
  conditionSamples: [],
  amounts: {},
  picks: {},
  pickSamples: [],
};
