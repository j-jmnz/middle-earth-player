import type { Condition, Effect, PickSpec } from "../../../../catalog/boundary.ts";

import { flippedActive } from "../../the-fate-of-numenor.ts";

// The Temple of the Deceived Nightmare (deck 9051, data/printed/nightmare.json). The setup card widens the Island Map to six columns (the nine Lost Islands, six Edge of the Temple locations and the three Temple locations) and discards the player cards attached
// to a location when it is explored. The cards are the Edge of the Temple locations (Desecrated Ruins, Temple Foothills, Cursed Temple: Uncharted on the back like the Lost Islands, with an Action that looks for 8 progress), King's Knight, Cursed Soldier, Deceitful
// Island, Call of the Curse and Sudden Precipice. The readings are in docs/scenarios/dream-chaser.md (Nightmare: Temple of the Deceived).
// Rules: dcce.island-map, dcce.exploration, dcce.uncharted, dcce.ship-objectives, rr.step-6-4-3, rr.shadow-effects, rr.play-and-put-into-play, rr.drawing-cards, rr.lasting-effects, rr.cannot, rr.effects, faq.additional-attacks (data/rules/entries.json).
const ACTIVE: Condition = { kind: "sourceIn", zone: "activeLocation" };
const NO_DAMAGE: Condition = { kind: "not", condition: { kind: "dealt", min: 1 } };
const EXHAUSTED_CHARACTER: PickSpec = { type: "character", control: "any", state: "exhausted" };
// "Remove all resources from each hero and objective ally": the tokens on each, any player's.
const REMOVE_ALL_RESOURCES: Effect["instructions"] = [
  { verb: "Each", pick: { type: "hero", control: "any", hasResources: true }, instructions: [{ verb: "DiscardResources", amount: { stat: "resources", of: "picked" }, target: "picked" }] },
  { verb: "Each", pick: { type: "ally", control: "any", objective: true, hasResources: true }, instructions: [{ verb: "DiscardResources", amount: { stat: "resources", of: "picked" }, target: "picked" }] },
];

// The Action every Edge of the Temple side prints: remove 8 progress to look at the facedown side (the Lost Island's, with 4, is 11027:B:4).
const edgeLook = (code: string): Effect => ({
  id: `${code}:action:1`,
  cardCode: code,
  lines: [`${code}:B:4`],
  timing: "action",
  anyPlayer: true,
  condition: { kind: "matches", card: "self", pick: { type: "location", control: "any", minProgress: 8 } },
  instructions: [{ verb: "LookAtFacedown", remove: 8 }],
});

// The Uncharted side every Edge of the Temple location prints, as the Lost Island's (11027:B:2 to B:4): no player card attachments, the flip once it is the active location, and the Action. `number`: the record numbers of the card's own.
const edgeSide = (code: string, constant: number, forced: number, withAttachments: boolean): Effect[] => [
  ...(withAttachments ? [{ id: `${code}:constant:${constant}`, cardCode: code, lines: [`${code}:B:2`], timing: "constant" as const, instructions: [{ verb: "ModifyStat" as const, stat: "noPlayerAttachments" as const, amount: 1, until: "whileSourceInPlay" as const }] }] : []),
  { id: `${code}:forced:${forced}`, cardCode: code, lines: [`${code}:B:3`], timing: "forced", trigger: "becameActive", subject: "self", instructions: [{ verb: "FlipUncharted" }] },
  edgeLook(code),
];

export const AUTHORED_EFFECTS: readonly Effect[] = [
    // 905101 Temple of the Deceived Nightmare (setup card). A:2: the Island Map is laid out in six columns, the Edge of the Temple locations in the two middle ones (a table flag the quest card's Setup reads as it prepares the map). A:3: after a location is
    // explored the player cards attached to it are discarded (a location is explored when the players travel from it; it stays on the map).
    { id: "905101:setup:1", cardCode: "905101", lines: ["905101:A:2"], timing: "setup", instructions: [{ verb: "ModifyStat", stat: "islandEdgeColumns", amount: 1, until: "endOfGame", target: "table" }] },
    {
      id: "905101:forced:1",
      cardCode: "905101",
      lines: ["905101:A:3"],
      timing: "forced",
      trigger: "islandExplored",
      instructions: [{ verb: "Each", pick: { type: "attachment", control: "any", playerCard: true, onSubject: true }, instructions: [{ verb: "Discard", target: { kind: "picked" } }] }],
    },

    // 905102 Desecrated Ruins (Edge of the Temple on its back). A:1: once flipped over while active, all resources leave each hero and objective ally. B:2 to B:4: the Lost Island side (no player card attachments, flipped once active) with the Action of 8 progress.
    flippedActive("905102", "905102:A:1", 1, REMOVE_ALL_RESOURCES),
    ...edgeSide("905102", 0, 2, false),

    // 905103 Temple Foothills. A:1: while it is the active location the players as a group play no more than 1 card each round, counting the cards already played in the round (a card put into play is not played).
    { id: "905103:constant:1", cardCode: "905103", lines: ["905103:A:1"], timing: "constant", condition: ACTIVE, instructions: [{ verb: "ModifyStat", stat: "onePlayEachRound", amount: 1, until: "whileSourceInPlay", target: "table" }] },
    ...edgeSide("905103", 2, 1, true),

    // 905104 Cursed Temple. A:1: once flipped over while active, each player discards 3 cards at random from their hand (all of a smaller hand). A:2: while it is the active location no player draws cards by card effects (the resource phase draw stays).
    flippedActive("905104", "905104:A:1", 1, [{ verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "DiscardRandomFromHand", amount: 3 }] }]),
    { id: "905104:constant:1", cardCode: "905104", lines: ["905104:A:2"], timing: "constant", condition: ACTIVE, instructions: [{ verb: "ModifyStat", stat: "noCardDraw", amount: 1, until: "whileSourceInPlay", target: "eachSeat" }] },
    ...edgeSide("905104", 2, 2, true),

    // 905105 King's Knight. A:1: after it attacks, if the attack dealt no damage it returns to the staging area. A:2 (Shadow): if this attack deals no damage, the attacking enemy returns to the staging area after it.
    { id: "905105:forced:1", cardCode: "905105", lines: ["905105:A:1"], timing: "forced", trigger: "attacks", subject: "self", instructions: [{ verb: "AfterAttack", instructions: [{ verb: "ReturnToStaging", target: { kind: "self" }, when: NO_DAMAGE }] }] },
    { id: "905105:shadow:1", cardCode: "905105", lines: ["905105:A:2"], timing: "shadow", instructions: [{ verb: "AfterAttack", instructions: [{ verb: "ReturnToStaging", target: { kind: "self" }, when: NO_DAMAGE }] }] },

    // 905106 Cursed Soldier. While the active location is in the top row it gets +3 Threat, in the middle row +3 Attack, in the bottom row +3 Defense (read live: it follows travel and a swap).
    { id: "905106:constant:1", cardCode: "905106", lines: ["905106:A:1"], timing: "constant", condition: { kind: "island", activeRow: 0 }, instructions: [{ verb: "ModifyStat", stat: "threat", amount: 3, until: "whileSourceInPlay", target: "self" }] },
    { id: "905106:constant:2", cardCode: "905106", lines: ["905106:A:2"], timing: "constant", condition: { kind: "island", activeRow: 1 }, instructions: [{ verb: "ModifyStat", stat: "attack", amount: 3, until: "whileSourceInPlay", target: "self" }] },
    { id: "905106:constant:3", cardCode: "905106", lines: ["905106:A:3"], timing: "constant", condition: { kind: "island", activeRow: 2 }, instructions: [{ verb: "ModifyStat", stat: "defense", amount: 3, until: "whileSourceInPlay", target: "self" }] },

    // 905107 Deceitful Island (Doomed 3 is a keyword). A:2 (When Revealed): the first player switches the active location with the location above, below or to the left of it (the marker stays on the same card); then each adjacent location that shows its location side
    // flips back to its Uncharted side (the Temple locations stay), losing its progress and its attached player cards.
    {
      id: "905107:whenRevealed:1",
      cardCode: "905107",
      lines: ["905107:A:2"],
      timing: "whenRevealed",
      instructions: [{ verb: "SwitchActiveLocation" }, { verb: "Each", pick: { type: "location", control: "any", island: "faceup" }, instructions: [{ verb: "FlipUncharted", target: "picked", back: true }] }],
    },

    // 905108 Call of the Curse. A:1 (When Revealed): until the end of the round each Undead enemy gets +X Attack and +X Defense, X the locations to the left of the active location in its row (fixed now; an Undead enemy that comes into play this round gets it too);
    // with X of 0 or 1 it gains surge. A:2 (Shadow): the When Revealed effect resolves (a shadow card is not revealed, so the surge does nothing).
    {
      id: "905108:whenRevealed:1",
      cardCode: "905108",
      lines: ["905108:A:1"],
      timing: "whenRevealed",
      instructions: [
        { verb: "ModifyStat", stat: "attack", amount: { islandLeftCount: true }, until: "endOfRound", target: "enemies", trait: "Undead" },
        { verb: "ModifyStat", stat: "defense", amount: { islandLeftCount: true }, until: "endOfRound", target: "enemies", trait: "Undead" },
        { verb: "GainSurge", when: { kind: "less", left: { islandLeftCount: true }, right: 2 } },
      ],
    },
    { id: "905108:shadow:1", cardCode: "905108", lines: ["905108:A:2"], timing: "shadow", instructions: [{ verb: "ResolveWhenRevealed", card: "self" }] },

    // 905109 Sudden Precipice. A:1 (When Revealed): it attaches to the active location and counts as a Condition attachment with: "Forced: After you travel from attached location to the right, deal 2 damage to each exhausted character." Each copy attached
    // deals its damage; the travel is any move to a column further right.
    { id: "905109:whenRevealed:1", cardCode: "905109", lines: ["905109:A:1"], timing: "whenRevealed", instructions: [{ verb: "AttachToActiveLocation", stacks: true }] },
    { id: "905109:constant:1", cardCode: "905109", lines: ["905109:A:1"], timing: "constant", instructions: [{ verb: "CountsAs", cardType: "attachment", trait: "Condition" }] },
    {
      id: "905109:forced:1",
      cardCode: "905109",
      lines: ["905109:A:1"],
      timing: "forced",
      trigger: "traveled",
      condition: { kind: "island", movedRight: true, movedFromHost: true },
      instructions: [{ verb: "DamageEach", amount: 2, pick: EXHAUSTED_CHARACTER }],
    },
];

export const AUTHORED_REPLACES: readonly string[] = [];
