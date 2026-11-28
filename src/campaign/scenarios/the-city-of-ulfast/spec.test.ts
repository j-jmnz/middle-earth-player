// Rules: rr.forced, rr.travel, rr.reveal, rr.shadow-effects, rr.engaged, rr.resources, rr.the-letter-x, rr.the-word-choose, rr.attachment-cards, rr.first-player (data/rules/entries.json).
import { announce, answer, attack, attachedTo, cardSpecs, damageOn, defend, endRound, flag, resolve, resourcesOn, reveal, stat, threat, window, zone, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for The City of Ulfast (vengeance-of-mordor part 5): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards).
// `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests).
// What a row cannot express (a second seat, a real engagement or attack, the threat lock, the stage gates, the stacked copies) is a test titled with its line id in lines.test.ts. The stand-in heroes have 2 Willpower, 2 Attack, 2 Defense and 6 hit points; every seat starts at 28 threat.
const S1 = "22050";
const S2 = "22051";
const S3 = "22052";
const S4 = "22053";
const GUARD = "22037";
const SENTRY = "22038";
const ELITE = "22039";
const AGENT = "22040";
const LAWN = "22041";
const ARCHWAY = "22042";
const MARKET = "22043";
const STREETS = "22044";
const VIGIL = "22045";
const SEEN = "22046";
const PATROL = "22047";
const CAT = "22048";
const WARRIOR = ELITE;
const RAIDER = SENTRY;

const ROWS: readonly Row[] = [
  { line: "22037:A:2", name: "X is 1 more than the number of resources on the main quest", layout: { stage: S1, staging: [GUARD] }, act: [], expect: stat(GUARD, "threat", 1) },
  { line: "22037:A:2", name: "X grows with each resource placed on the main quest", layout: { stage: S1, side: "A", phase: "Travel", staging: [GUARD, LAWN] }, act: resolve(LAWN, "travel"), expect: [resourcesOn(S1, 1), stat(GUARD, "threat", 2)] },

  { line: "22038:A:1", name: "X is 1 more than the number of resources on the main quest", layout: { stage: S1, staging: [SENTRY] }, act: [], expect: [stat(SENTRY, "attack", 1), stat(SENTRY, "threat", 2)] },
  { line: "22038:A:2", name: "Forced: after it engages you, either 1 resource on the main quest", layout: { stage: S1, engaged: [SENTRY] }, act: [announce("engaged", SENTRY), answer("resource")], expect: [resourcesOn(S1, 1), window("defense", false)] },
  { line: "22038:A:2", name: "Forced: or Ulfast Sentry makes an attack", layout: { stage: S1, engaged: [SENTRY] }, act: [announce("engaged", SENTRY), answer("attack")], expect: [resourcesOn(S1, 0), window("defense")] },

  { line: "22039:A:2", name: "Forced: when it attacks, 1 resource on the main quest", layout: { stage: S1, engaged: [ELITE] }, act: attack(ELITE, { undefended: true }), expect: resourcesOn(S1, 1) },
  { line: "22039:A:3", name: "Shadow: the attacking enemy makes an additional attack against you", layout: { stage: S1, engaged: ["f3"] }, act: attack("f3", { shadow: ELITE, undefended: true }), expect: damageOn("dh1", 2) },

  { line: "22040:A:1", name: "When Revealed: raise each player's threat by 3", layout: { seats: 2, stage: S1, staging: [AGENT] }, act: resolve(AGENT, "whenRevealed"), expect: [threat(31, 0), threat(31, 1)] },
  { line: "22040:A:2", name: "Shadow: the attacking enemy gets +1 Attack", layout: { stage: S1, engaged: ["f3"] }, act: attack("f3", { shadow: AGENT, undefended: true }), expect: [damageOn("dh1", 2), threat(28)] },
  { line: "22040:A:2", name: "Shadow: if the attack destroys a character, each player raises his threat by 1", layout: { seats: 2, stage: S1, engaged: [WARRIOR], play: ["ally"] }, act: [attack(WARRIOR, { shadow: AGENT }), defend("ally")], expect: [threat(29, 0), threat(29, 1)] },

  { line: "22041:A:1", name: "While it is in the staging area each player raises his threat by 1 more in the refresh phase", layout: { seats: 2, stage: S1, side: "A", phase: "Refresh", staging: [LAWN] }, act: resolve(LAWN, "forced"), expect: [threat(29, 0), threat(29, 1)] },
  { line: "22041:A:2", name: "Travel: 1 resource on the main quest", layout: { stage: S1, side: "A", phase: "Travel", staging: [LAWN] }, act: resolve(LAWN, "travel"), expect: resourcesOn(S1, 1) },

  { line: "22042:A:2", name: "Travel: City Guard attacks the first player from the staging area", layout: { stage: S1, side: "A", phase: "Travel", staging: [ARCHWAY, GUARD] }, act: resolve(ARCHWAY, "travel"), expect: [window("defense"), zone(GUARD, "staging")] },

  { line: "22043:A:2", name: "Travel: the discard pile is shuffled in and the first enemy discarded is added to the staging area", layout: { stage: S1, side: "A", phase: "Travel", staging: [MARKET], discard: [WARRIOR] }, act: resolve(MARKET, "travel"), expect: zone(WARRIOR, "staging") },

  { line: "22043:A:1", name: "While it is the active location City Guard gets +20 engagement cost", layout: { stage: S1, staging: [GUARD], active: MARKET }, act: [], expect: stat(GUARD, "engagementCost", 65) },
  { line: "22044:A:1", name: "X is 1 more than the number of resources on the main quest", layout: { stage: S1, staging: [STREETS] }, act: [], expect: stat(STREETS, "threat", 1) },
  { line: "22044:A:2", name: "Travel: raise each player's threat by X", layout: { seats: 2, stage: S1, side: "A", phase: "Travel", staging: [STREETS] }, act: resolve(STREETS, "travel"), expect: [threat(29, 0), threat(29, 1)] },

  { line: "22045:A:1", name: "When Revealed: attach to City Guard", layout: { stage: S1, staging: [GUARD] }, act: reveal(VIGIL), expect: attachedTo(VIGIL, GUARD) },
  { line: "22045:A:1", name: "it gives City Guard -10 engagement cost", layout: { stage: S1, staging: [GUARD], attached: [{ code: VIGIL, to: GUARD, encounter: true }] }, act: [], expect: stat(GUARD, "engagementCost", 35) },
  { line: "22045:A:1", name: "a second copy attaches too: -20 engagement cost in all", layout: { stage: S1, staging: [GUARD], attached: [{ code: VIGIL, to: GUARD, encounter: true }], deck: [VIGIL] }, act: reveal(VIGIL), expect: stat(GUARD, "engagementCost", 25) },

  { line: "22046:A:1", name: "When Revealed: the player chooses City Guard's attack", layout: { stage: S1, staging: [GUARD] }, act: [reveal(SEEN), answer("attack")], expect: [window("defense"), threat(28)] },
  { line: "22046:A:1", name: "When Revealed: or raises his threat by 1 more than the allies he controls", layout: { stage: S1, staging: [GUARD], play: ["ally"] }, act: [reveal(SEEN), answer("threat")], expect: threat(30) },
  { line: "22046:A:1", name: "When Revealed: each player chooses for himself, the first player first", layout: { seats: 2, stage: S1, staging: [GUARD], play: ["ally", { code: "ally", seat: 1 }] }, act: [reveal(SEEN), answer("threat"), answer("threat")], expect: [threat(30, 0), threat(30, 1)] },
  { line: "22046:A:2", name: "Shadow: the attacking enemy gets +1 Attack", layout: { stage: S1, engaged: ["f3"] }, act: attack("f3", { shadow: SEEN, undefended: true }), expect: damageOn("dh1", 2) },

  { line: "22047:A:1", name: "When Revealed: 1 resource on the main quest, then no progress on it this phase", layout: { stage: S1, staging: [GUARD] }, act: [reveal(PATROL), answer("noProgress")], expect: [resourcesOn(S1, 1), flag("table", "noMainQuestProgress")] },
  { line: "22047:A:1", name: "When Revealed: or each player raises his threat by X read after the new resource", layout: { stage: S1, staging: [GUARD] }, act: [reveal(PATROL), answer("threat")], expect: [resourcesOn(S1, 1), threat(30)] },
  { line: "22047:A:2", name: "Shadow: the attacking enemy gets +1 Attack for each resource on the main quest", layout: { stage: S1, engaged: [ELITE] }, act: attack(ELITE, { shadow: PATROL, undefended: true }), expect: damageOn("dh1", 6) },

  { line: "22048:A:1", name: "Each enemy in the staging area gets -10 engagement cost", layout: { stage: S1, staging: [CAT, RAIDER, GUARD] }, act: [], expect: [stat(RAIDER, "engagementCost", 15), stat(GUARD, "engagementCost", 35)] },

  { line: "22050:A:1", name: "Setup: each player adds a different location from the encounter deck to the staging area and the deck is shuffled", layout: { seats: 2, stage: S1, deck: ["f0", "22041", "22042", "22041", "f3"] }, act: resolve(S1, "setup"), expect: [zone("22041", "staging"), zone("22042", "staging")] },
  { line: "22050:B:1", name: "City Guard cannot have more than 5 damage and gets -5 engagement cost for each resource here", layout: { stage: S1, staging: [GUARD] }, act: endRound, expect: [stat(GUARD, "damageCeiling", 5), stat(GUARD, "engagementCost", 40)] },
  { line: "22050:B:2", name: "Forced: at the end of the round, place 1 resource here", layout: { stage: S1 }, act: endRound, expect: resourcesOn(S1, 1) },

  { line: "22051:A:1", name: "When Revealed: the player raises his threat by 5", layout: { stage: S2 }, act: [resolve(S2, "whenRevealed"), answer("threat")], expect: threat(33) },
  { line: "22051:A:1", name: "When Revealed: or reveals an encounter card", layout: { stage: S2, deck: [WARRIOR] }, act: [resolve(S2, "whenRevealed"), answer("reveal")], expect: [zone(WARRIOR, "staging"), threat(28)] },
  { line: "22051:B:1", name: "City Guard cannot have more than 10 damage and gets -5 engagement cost for each resource here", layout: { stage: S2, staging: [GUARD] }, act: endRound, expect: [stat(GUARD, "damageCeiling", 10), stat(GUARD, "engagementCost", 40)] },
  { line: "22051:B:2", name: "Forced: at the end of the round, place 1 resource here", layout: { stage: S2 }, act: endRound, expect: resourcesOn(S2, 1) },

  { line: "22052:A:1", name: "When Revealed: the player raises his threat by 5", layout: { stage: S3, staging: [GUARD] }, act: [resolve(S3, "whenRevealed"), answer("threat")], expect: threat(33) },
  { line: "22052:A:1", name: "When Revealed: or City Guard makes an immediate attack against him", layout: { stage: S3, staging: [GUARD] }, act: [resolve(S3, "whenRevealed"), answer("attack")], expect: [window("defense"), threat(28), zone(GUARD, "staging")] },
  { line: "22052:B:1", name: "City Guard cannot have more than 15 damage and gets -5 engagement cost for each resource here", layout: { stage: S3, staging: [GUARD] }, act: endRound, expect: [stat(GUARD, "damageCeiling", 15), stat(GUARD, "engagementCost", 40)] },
  { line: "22052:B:2", name: "Forced: at the end of the round, place 1 resource here", layout: { stage: S3 }, act: endRound, expect: resourcesOn(S3, 1) },

  { line: "22053:A:1", name: "When Revealed: the discard pile is shuffled in and enemies are discarded until X, the number of players, are found and added to the staging area", layout: { seats: 2, stage: S4, discard: [WARRIOR, RAIDER] }, act: resolve(S4, "whenRevealed"), expect: [zone(WARRIOR, "staging"), zone(RAIDER, "staging")] },
  { line: "22053:B:1", name: "City Guard cannot have more than 20 damage and gets -5 engagement cost for each resource here", layout: { stage: S4, staging: [GUARD] }, act: endRound, expect: [stat(GUARD, "damageCeiling", 20), stat(GUARD, "engagementCost", 40)] },
  { line: "22053:B:2", name: "Forced: at the end of the round, place 1 resource here", layout: { stage: S4 }, act: endRound, expect: resourcesOn(S4, 1) },
];

cardSpecs("the-city-of-ulfast", ROWS);
