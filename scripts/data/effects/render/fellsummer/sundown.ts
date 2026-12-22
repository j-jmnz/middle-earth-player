// The words for what sundown adds (src/catalog/families/fellsummer/sundown.ts and names/sundown.ts). `TEMPLATES` and `SAMPLES` are by verb; `CONDITIONS`, `AMOUNTS` and `PICKS` by the name a `fell` condition, amount or pick holds. fellsummer/index.ts gathers them.
import type { FellWords } from "./kit.ts";

const WOLF = "the Wolf deck";

export const WORDS: FellWords = {
  templates: {
    SundownBuildWolfDeck: () => ({ text: "create the Wolf deck (alep.wolf-deck): every non-unique Wolf enemy set aside goes into it, shuffled, with a discard pile of its own", read: [] }),
    SundownRevealWolf: (i) => ({ text: `the acting player reveals the top card of ${WOLF}${i.engage === true ? " and engages it" : ""} (it is not revealed from the encounter deck); with the deck and its discard pile both empty, the first player chooses 1 character, which is discarded`, read: ["engage"] }),
    SundownDiscardWolfTop: (i) => ({ text: `discard the top card of ${WOLF}; a ${String(i.engage)} is put into play engaged with the acting player instead`, read: ["engage"] }),
    SundownTakeChicken: (i) => ({ text: "the acting player takes control of a random set-aside Chicken objective; Duchess is attached to a hero of theirs (one with room for a restricted attachment if any, the player choosing)", read: ["card"] }),
    SundownTradeChicken: () => ({ text: "the acting player may trade their Chicken objective for a set-aside one, or swap it with another player's, or keep it; no card leaves play; Duchess, received, enters play attached to a hero of the player who receives her", read: ["card", "held"] }),
    SundownPutFromHand: () => ({ text: "the acting player may put 1 card of their hand into play (an ally, an attachment with a legal host or a side quest)", read: [] }),
    SundownFlipTime: (i) => ({ text: `flip the Time objective in play${typeof i.tokens === "number" ? ` and place ${i.tokens} resource token(s) on it` : ""}`, read: ["tokens"] }),
    SundownTriggerTime: () => ({ text: "trigger the end-of-round Forced effect of the Time objective's side in play, as if it were the end of the round", read: [] }),
    SundownTriggerFowl: () => ({ text: "trigger every Fowl effect of the Chickens in play, one at a time, each controller resolving their Chicken's, the first player choosing the order", read: ["remaining"] }),
  },
  samples: {
    SundownBuildWolfDeck: [{ verb: "SundownBuildWolfDeck" }],
    SundownRevealWolf: [{ verb: "SundownRevealWolf" }, { verb: "SundownRevealWolf", engage: true }],
    SundownDiscardWolfTop: [{ verb: "SundownDiscardWolfTop", engage: "Savage Pup" }],
    SundownTakeChicken: [{ verb: "SundownTakeChicken" }],
    SundownTradeChicken: [{ verb: "SundownTradeChicken" }],
    SundownPutFromHand: [{ verb: "SundownPutFromHand" }],
    SundownFlipTime: [{ verb: "SundownFlipTime" }, { verb: "SundownFlipTime", tokens: 1 }],
    SundownTriggerTime: [{ verb: "SundownTriggerTime" }],
    SundownTriggerFowl: [{ verb: "SundownTriggerFowl" }],
  },
  conditions: {
    sundownEarly: () => ({ text: "neither Sunset nor Night is in play", read: [] }),
    sundownSunset: () => ({ text: "Sunset is in play", read: [] }),
    sundownLate: () => ({ text: "Sunset or Night is in play", read: [] }),
    sundownNight: () => ({ text: "Night is in play", read: [] }),
    sundownPackHunts: (c) => ({ text: `the source did not come into play in this phase (alep.errata.307101) and less than ${String(c.min ?? 1)} per player progress was placed on the main quest this phase`, read: ["min"] }),
  },
  conditionSamples: [{ kind: "fell", is: "sundownEarly" }, { kind: "fell", is: "sundownSunset" }, { kind: "fell", is: "sundownLate" }, { kind: "fell", is: "sundownNight" }, { kind: "fell", is: "sundownPackHunts", min: 5 }],
  amounts: {},
  picks: {},
  pickSamples: [],
};
