import type { Condition, Effect, PickSpec } from "../../../../catalog/boundary.ts";

import { AUTHORED_EFFECTS as BASE_EFFECTS, flippedActive } from "../../the-fate-of-numenor.ts";
import { copyLines, withCopies } from "../../reprint.ts";

// The Fate of Númenor Nightmare (deck 9047, data/printed/nightmare.json). The setup card's recipe is the build's; its two lines are a constant (no progress on a location in the staging area that is not Uncharted) and a Forced interrupt of the travel to the Shrine. The
// Shrine, Cursed Temple, Drowned Graves, Flooded Ruins and Lush Jungle print the same lines as their standard cards (11027, 11074, 11073, 11072, 11030), so they take those records by copy; the Lost Island side is the same on all of them. New: Desecrated Grounds and Forsaken City
// (Undead bonuses and a Forced effect when flipped), Guardian of the Golden King (attackers removed down to a looked-at cost), Overgrown Steps, Corrupted Flora and Calphon's Folly. New in the Uncharted family: the trigger `wouldTravel` with the travel hook `divert`, the trigger
// `attackersDeclared`, the verbs `FlipUnchartedAsActive`, `LimitAttackersToPickedCost` and `RemoveCommittedToDiscardedCost`. The readings are in docs/scenarios/dream-chaser/the-fate-of-numenor.md (Nightmare).
// Rules: dcce.uncharted, dcce.uncharted-deck, rr.when, rr.forced, rr.cannot, rr.travel, rr.cost, rr.effects, rr.modifiers, rr.gains, rr.the-letter-x, rr.the-word-choose, rr.first-player, rr.damage, rr.shadow-effects, faq.immune-expanded, faq.enemy-attacks-outside-combat (data/rules/entries.json).
const IN_STAGING: Condition = { kind: "sourceIn", zone: "staging" };
const UNDEAD: PickSpec = { type: "enemy", control: "any", staging: true, trait: "Undead" };
const STAGED_LOST_ISLAND: PickSpec = { type: "location", control: "any", uncharted: true, stagingOnly: true };
const SHRINE: PickSpec = { type: "location", control: "any", names: ["Shrine to Morgoth"] };
const DOUBLE_SIDED_WON: PickSpec = { type: "card", control: "any", from: "victory", doubleSided: true };

// The records with their copies made. The shipped ledger the copies test reads holds no Nightmare line, so the records the app loads are plain clones; this list keeps the copy bookkeeping for the test of this box (src/rules/families/uncharted/nightmare.test.ts), which reads the lines from data/printed.
export const WITH_COPIES: readonly Effect[] = withCopies(
  [
    // 904701 The Fate of Númenor Nightmare. A:2: no progress can be placed on a location in the staging area that is not Uncharted (a Lost Island is; a location flipped to its real side is not). A:3: when the players would travel to the Shrine with 3 or fewer double-sided
    // locations in the victory display, the travel does not happen: the Shrine stays in the staging area on its Lost Island side (it lies there until it becomes active), the Lost Islands lose their progress and their places are shuffled, and the players choose a location to travel to again.
    { id: "904701:constant:1", cardCode: "904701", lines: ["904701:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "noProgressPlaced", amount: 1, until: "whileSourceInPlay", holders: { type: "location", control: "any", stagingOnly: true, uncharted: false } }] },
    { id: "904701:forced:1", cardCode: "904701", lines: ["904701:A:3"], timing: "forced", trigger: "wouldTravel", subject: SHRINE, condition: { kind: "count", pick: DOUBLE_SIDED_WON, max: 3 }, instructions: [{ verb: "ScrambleUncharted", turnSubject: true }] },

    // 904702 Shrine to Morgoth, 904703 Cursed Temple, 904704 Drowned Graves, 904705 Flooded Ruins, 904706 Lush Jungle: the lines of the standard cards.
    copyLines("11027", "904702", "A:1", "B:2", "B:3", "B:4"),
    // 904702 A:2 as the standard Shrine's, with the cost-less objective allies (Calphon) and the Ship objectives counted as cost 0 (the filed reading, ALeP 3.062: an X cost counts as 0): they are exhausted too.
    flippedActive("904702", "904702:A:2", 1, [
      { verb: "ExhaustEach", pick: { type: "ally", control: "any", maxCost: 2, costlessIsZero: true } },
      { verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "SearchMove", trait: "Undead", type: "enemy", to: "engaged" }] },
      { verb: "ShuffleEncounterDeck" },
    ]),
    copyLines("11074", "904703", "A:1"),
    copyLines("11027", "904703", "B:2", "B:3", "B:4"),
    copyLines("11073", "904704", "A:1"),
    copyLines("11027", "904704", "B:3", "B:4"),
    copyLines("11072", "904705", "A:1"),
    copyLines("11027", "904705", "B:2", "B:3", "B:4"),
    copyLines("11030", "904706", "A:1", "A:2"),
    copyLines("11027", "904706", "B:2", "B:3", "B:4"),

    // 904707 Desecrated Grounds. A:1: each Undead enemy in play gets +1 Threat and +1 Attack, in the staging area or engaged, while the location is in play (the copies stack). A:2: after it is flipped over while active, 1 damage to each exhausted character.
    { id: "904707:constant:1", cardCode: "904707", lines: ["904707:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "threat", amount: 1, until: "whileSourceInPlay", holders: UNDEAD }, { verb: "ModifyStat", stat: "attack", amount: 1, until: "whileSourceInPlay", holders: UNDEAD }] },
    flippedActive("904707", "904707:A:2", 1, [{ verb: "DamageEach", amount: 1, pick: { type: "character", control: "any", state: "exhausted" } }]),
    copyLines("11027", "904707", "B:2", "B:3", "B:4"),

    // 904708 Forsaken City. A:1: each Undead enemy in play gains "immune to player card effects" (gained, not printed). A:2: after it is flipped over while active, each engaged Undead enemy makes an immediate attack, in player order of the engaged player.
    { id: "904708:constant:1", cardCode: "904708", lines: ["904708:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "immuneToPlayerCards", amount: 1, until: "whileSourceInPlay", holders: UNDEAD }] },
    flippedActive("904708", "904708:A:2", 1, [{ verb: "ImmediateAttackEach", trait: "Undead", notStaging: true }]),
    copyLines("11027", "904708", "B:2", "B:3", "B:4"),

    // 904709 Guardian of the Golden King. A:1: after attackers are declared against it, the first player looks at the bottom card of his deck and removes attackers until only as many are left as its printed cost (the removed stay exhausted); with an empty deck nothing is looked at or removed.
    { id: "904709:forced:1", cardCode: "904709", lines: ["904709:A:1"], timing: "forced", trigger: "attackersDeclared", subject: "self", instructions: [{ verb: "LookAtBottom", count: 1, deck: "firstPlayer" }, { verb: "LimitAttackersToPickedCost" }] },

    // 904710 Overgrown Steps. A:1: in the staging area it gives each Uncharted location there +1 Threat. A:2 (Travel): each player raises his threat by 2.
    { id: "904710:constant:1", cardCode: "904710", lines: ["904710:A:1"], timing: "constant", condition: IN_STAGING, instructions: [{ verb: "ModifyStat", stat: "threat", amount: 1, until: "whileSourceInPlay", holders: STAGED_LOST_ISLAND }] },
    { id: "904710:travel:1", cardCode: "904710", lines: ["904710:A:2"], timing: "travel", instructions: [{ verb: "RaiseThreat", amount: 2, who: "eachSeat" }] },

    // 904711 Corrupted Flora. A:1: each player in player order discards the bottom card of his deck and removes his committed characters until only as many are left as its printed cost; then 1 damage to each character still committed to the quest.
    {
      id: "904711:whenRevealed:1",
      cardCode: "904711",
      lines: ["904711:A:1"],
      timing: "whenRevealed",
      instructions: [{ verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "DiscardBottom" }, { verb: "RemoveCommittedToDiscardedCost" }] }, { verb: "DamageEach", amount: 1, pick: { type: "character", control: "any", committed: true } }],
    },

    // 904712 Calphon's Folly. A:1: the first player chooses a Lost Island in the staging area and flips it; its Forced effect resolves as if it were active, or it switches places with the active location. A:2 (Shadow): +X Attack, X the Threat of the active location now.
    { id: "904712:whenRevealed:1", cardCode: "904712", lines: ["904712:A:1"], timing: "whenRevealed", instructions: [{ verb: "Pick", pick: { ...STAGED_LOST_ISLAND, who: "firstPlayer" }, when: { kind: "canPick", pick: STAGED_LOST_ISLAND } }, { verb: "FlipUnchartedAsActive", when: { kind: "canPick", pick: STAGED_LOST_ISLAND } }] },
    { id: "904712:shadow:1", cardCode: "904712", lines: ["904712:A:2"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "attack", amount: { stat: "threat", of: "activeLocation" }, until: "endOfAttack", target: "attacker" }] },
  ],
  { pool: BASE_EFFECTS },
);

export const AUTHORED_EFFECTS: readonly Effect[] = WITH_COPIES.map((record) => ({ ...record }));

export const AUTHORED_REPLACES: readonly string[] = [];
