// The words for what brandywine adds (src/catalog/families/fellsummer/brandywine.ts and names/brandywine.ts). `TEMPLATES` and `SAMPLES` are by verb; `CONDITIONS`, `AMOUNTS` and `PICKS` by the name a `fell` condition, amount or pick holds. fellsummer/index.ts gathers them.
import { amt } from "../family-kit.ts";
import type { FellWords } from "./kit.ts";

const WHOSE: Readonly<Record<string, string>> = { actor: "the acting player's", eachSeat: "each player's", controller: "the card's controller's (for an engaged enemy, the engaged player's)" };

export const WORDS: FellWords = {
  templates: {
    BrandywineTakeRafts: (i) => ({ text: `each player takes control of 1 set-aside copy of card ${String(i.code)} and places ${String(i.tokens)} resource tokens on it`, read: ["code", "tokens"] }),
    BrandywineRemoveRaftTokens: (i, ctx) => ({ text: `remove ${amt(i.amount, ctx)} resource token(s) from ${WHOSE[String(i.who ?? "actor")]} Raft (down to 0; while Sarn Ford is in play that player assigns it as damage to a hero instead)`, read: ["amount", "who"] }),
    BrandywineRaftLimit: (i) => ({ text: `its controller has at most as many characters and ${(i.traits as readonly string[]).join(" and ")} cards in play as it has resource tokens: a card past that cannot enter play, and a player over it discards down`, read: ["traits"] }),
    BrandywineNoteExplored: () => ({ text: "note until the end of the round that an active location was explored", read: [] }),
    BrandywineRiverReturn: () => ({ text: "shuffle the River location this answers back into the River deck", read: [] }),
    BrandywineChargeRaft: () => ({ text: "until the end of the round, each damage dealt to the attacking enemy removes as many tokens from the defending player's Raft, whoever the enemy is engaged with then", read: [] }),
    BrandywineSandbank: (i) => ({ text: `the first player chooses the Sandbank that takes ${String(i.amount)} progress first; what it leaves goes to the other, then to ${i.rest === "location" ? "the active location" : "the quest"}`, read: ["amount", "rest"] }),
    BrandywineRiverSink: () => ({ text: "move the active location to the bottom of the River deck (nothing with no active location, or one immune to card effects)", read: [] }),
    BrandywineFlip: (i) => ({ text: i.to === "B" ? `flip this card to side ${i.to} and add it to the staging area, under no player's control` : `flip this card back to side ${i.to} and the acting player takes control of it (it keeps its damage, and stays ready or exhausted as it was)`, read: ["to"] }),
    BrandywineClearForSarnFord: () => ({ text: "remove each Raft from the game, discard each encounter card in play but Drogo Baggins (not destroyed, not explored), shuffle the Brigand enemies of the victory display into the encounter deck, and each player assigns 1 damage for each Brigand that was engaged with them", read: [] }),
    BrandywineEngageBrigands: (i) => ({ text: `in player order, one at a time, each player discards from the encounter deck until a ${String(i.trait)} enemy, which engages them, until each has ${String(i.count)} or none is left; an empty deck is reshuffled`, read: ["trait", "count"] }),
    BrandywineAdderDiscard: () => ({ text: "discard 1 Item attachment from the defending character (the defending player chooses); with none, discard the defending character; nothing after an undefended attack", read: [] }),
  },
  samples: {
    BrandywineTakeRafts: [{ verb: "BrandywineTakeRafts", code: "310085", tokens: 15 }],
    BrandywineRemoveRaftTokens: [{ verb: "BrandywineRemoveRaftTokens", amount: 1 }, { verb: "BrandywineRemoveRaftTokens", amount: 2, who: "eachSeat" }, { verb: "BrandywineRemoveRaftTokens", amount: 1, who: "controller" }],
    BrandywineRaftLimit: [{ verb: "BrandywineRaftLimit", traits: ["Item", "Mount"] }],
    BrandywineNoteExplored: [{ verb: "BrandywineNoteExplored" }],
    BrandywineRiverReturn: [{ verb: "BrandywineRiverReturn" }],
    BrandywineRiverSink: [{ verb: "BrandywineRiverSink" }],
    BrandywineSandbank: [{ verb: "BrandywineSandbank", amount: 2, rest: "location" }],
    BrandywineChargeRaft: [{ verb: "BrandywineChargeRaft" }],
    BrandywineFlip: [{ verb: "BrandywineFlip", to: "B" }, { verb: "BrandywineFlip", to: "A" }],
    BrandywineClearForSarnFord: [{ verb: "BrandywineClearForSarnFord" }],
    BrandywineEngageBrigands: [{ verb: "BrandywineEngageBrigands", trait: "Brigand", count: 3 }],
    BrandywineAdderDiscard: [{ verb: "BrandywineAdderDiscard" }],
  },
  conditions: {
    brandywineActiveExplored: () => ({ text: "an active location was explored this round", read: [] }),
    brandywineNoneExplored: () => ({ text: "no active location was explored this round", read: [] }),
    brandywineCanRemove: (c) => ({ text: `the player's Raft holds at least ${String(c.min)} token(s), or Sarn Ford turns the removal into damage`, read: ["min"] }),
    brandywineCanRemoveActive: () => ({ text: "the player's Raft holds tokens equal to the active location's Threat, or Sarn Ford turns the removal into damage", read: [] }),
    brandywineAllyCanEnter: () => ({ text: "the player's hand holds an ally with printed cost 3 or lower that can enter play now (the Raft has room, no other copy of a unique card is in play)", read: [] }),
    brandywineRaftRoom: () => ({ text: "the player's Raft has room for one more character", read: [] }),
  },
  conditionSamples: [
    { kind: "fell", is: "brandywineActiveExplored" },
    { kind: "fell", is: "brandywineNoneExplored" },
    { kind: "fell", is: "brandywineCanRemove", min: 2 },
    { kind: "fell", is: "brandywineCanRemoveActive" },
    { kind: "fell", is: "brandywineRaftRoom" },
    { kind: "fell", is: "brandywineAllyCanEnter" },
  ],
  amounts: {},
  picks: {
    brandywineRaftFodder: "counted by the Raft's limit (Drogo Baggins only when nothing else is)",
    brandywineAllyItemMount: "that is an ally, an Item or a Mount",
  },
  pickSamples: [{ type: "card", control: "you", fell: "brandywineRaftFodder" }, { type: "card", control: "you", fell: "brandywineAllyItemMount" }],
};
