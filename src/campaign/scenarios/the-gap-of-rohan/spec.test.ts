// Rules: mec108.time-x, alep.frostbite, rr.forced, rr.shadow-effects, rr.travel, rr.replacement-effects, rr.explored, rr.blank, rr.surge, rr.setup, rr.guarded, rr.attachment-cards, rr.immune, rr.cannot (data/rules/entries.json); ledger lines of The Gap of Rohan (data/printed/oaths-of-the-rohirrim.json).
import { attack, cardSpecs, count, damageOn, endPhase, endRound, exhausted, flag, lostBecause, progressOn, quest, resolve, resourcesOn, reveal, travel, zone, attachedTo, stat, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for The Gap of Rohan (oaths-of-the-rohirrim part 6): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards).
// `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests).
// The stand-in heroes dh1 and dh2 belong to the first seat (2 Willpower, 2 Attack, 2 Defense, 6 hit points), dh3 to the second; every seat starts at threat 28. `f3` and `f0` are plain enemies of Threat 3 and 0 that attack for 1.
// What a row cannot hold (a choice among copies of Snowbank, the Escort under attack, the win, the order of Forced effects, a false case, two players) is a test titled with its line id in lines.test.ts and gap/*.test.ts.
const GALMOD = (resources: number) => ({ code: "303084", resources });
const SNOW = "303088";

const ROWS: readonly Row[] = [
  // 303084 Gálmód.
  { line: "303084:A:1", name: "Time 7: at the end of the refresh phase 1 time counter comes off Gálmód", layout: { stage: "303098", phase: "Combat", staging: [GALMOD(7)] }, act: endRound, expect: resourcesOn("303084", 6) },
  { line: "303084:A:2", name: "when the last time counter is removed the players lose, and the table says why", layout: { stage: "303098", phase: "Combat", staging: [GALMOD(1)] }, act: endRound, expect: lostBecause("The last time counter left Gálmód") },

  // 303085 Gálmód's Escort: the flags its text holds. Its attacks and its damage are in lines.test.ts.
  { line: "303085:A:1", name: "it cannot leave the staging area except destroyed, is never engaged, is considered engaged with each player and any player may attack it", layout: { stage: "303100", staging: [GALMOD(5), "303085"] }, act: [], expect: [flag("303085", "cannotLeaveStaging"), flag("303085", "leavesStagingWhenDefeated"), flag("303085", "engagedWithAll"), flag("303085", "cannotBeEngaged"), flag("303085", "attackableByAny")] },

  // 303086 Frantic Dunlending, 303087 Dunlending Rearguard.
  { line: "303086:A:2", name: "Forced: at the end of the round it returns to the staging area", layout: { stage: "303098", staging: [GALMOD(5)], engaged: ["303086"] }, act: endRound, expect: zone("303086", "staging") },
  { line: "303086:A:3", name: "Shadow: the attacking enemy gets +X Attack, X the Frostbite value of the main quest (3 on Recapture the Traitor)", layout: { stage: "303100", staging: [GALMOD(5)], engaged: ["f3"] }, act: attack("f3", { shadow: "303086", undefended: true }), expect: damageOn("dh1", 4) },
  { line: "303087:A:1", name: "Forced: at the end of the encounter phase it removes 1 time counter from Gálmód while it is in the staging area (the refresh phase then takes 1 more)", layout: { stage: "303098", phase: "Encounter", staging: [GALMOD(5), "303087"] }, act: endPhase, expect: resourcesOn("303084", 3) },

  // 303088 Snowbank.
  { line: "303088:A:1", name: "Forced: the progress of questing goes on the copy of Snowbank, not on the quest card", layout: { stage: "303098", staging: [GALMOD(5), SNOW, "place"] }, act: quest("success"), expect: [progressOn(SNOW, 1), progressOn("303098", 0)] },
  { line: "303088:A:3", name: "Shadow: Snowbank is added to the staging area", layout: { stage: "303098", staging: [GALMOD(5)], engaged: ["f3"], setAside: [SNOW] }, act: attack("f3", { shadow: SNOW, undefended: true }), expect: zone(SNOW, "staging") },

  // 303089 Exposed Ridge.
  { line: "303089:A:2", name: "Travel: 1 damage to each exhausted character of the first player", layout: { stage: "303098", phase: "Travel", staging: [GALMOD(5), "303089"], exhaustedCards: ["dh1"] }, act: travel("303089"), expect: [damageOn("dh1", 1), damageOn("dh2", 0), zone("303089", "activeLocation")] },

  // 303090 Frozen Lake.
  { line: "303090:A:1", name: "while it is the active location the staged copies of Snowbank are blank and take no progress", layout: { stage: "303098", active: "303090", staging: [GALMOD(5), SNOW] }, act: [], expect: flag(SNOW, "progressToSnowbank", false) },
  { line: "303090:A:2", name: "Forced: after it is explored the top card of the encounter deck is discarded, and a treachery makes each player discard an ally", layout: { stage: "303098", active: { code: "303090", progress: 1 }, staging: [GALMOD(5)], play: ["ally"], deck: ["f0", "treachery", "f0", "f0"] }, act: quest("success"), expect: [count("treachery", "encounterDiscard", 1), zone("ally", "discard")] },

  // 303091 Slippery Hill.
  { line: "303091:A:1", name: "X, its quest points, is 1 more than the allies of the player with the most", layout: { stage: "303098", staging: [GALMOD(5), "303091"], play: ["ally", "ally"] }, act: [], expect: stat("303091", "questPoints", 3) },

  // 303092 Snow Squall.
  { line: "303092:A:1", name: "When Revealed: 2 copies of Snowbank from the discard pile join the staging area and, with 2 found, no surge", layout: { stage: "303098", staging: [GALMOD(5)], discard: [SNOW, SNOW], deck: ["f0", "f0"] }, act: reveal("303092"), expect: [count(SNOW, "staging", 2), count("f0", "encounterDeck", 2)] },
  { line: "303092:A:2", name: "Shadow: 1 copy of Snowbank from the discard pile joins the staging area", layout: { stage: "303098", staging: [GALMOD(5)], engaged: ["f3"], discard: [SNOW] }, act: attack("f3", { shadow: "303092", undefended: true }), expect: zone(SNOW, "staging") },

  // 303094 Stumble in the Snow.
  { line: "303094:A:1", name: "When Revealed: each player exhausts a character and deals it X damage, X the Frostbite value (2 on A Dangerous Pursuit)", layout: { stage: "303098", staging: [GALMOD(5)], deck: ["303094", "f0"] }, act: reveal("303094"), expect: [exhausted("dh1"), damageOn("dh1", 2)] },
  { line: "303094:A:2", name: "Shadow: the defending character cannot ready until the end of the round", layout: { stage: "303098", staging: [GALMOD(5)], engaged: ["f3"] }, act: [attack("f3", { shadow: "303094" })], expect: flag("dh1", "cannotReady") },

  // 303095 Unnatural Cold.
  { line: "303095:A:2", name: "When Revealed: it is attached to the main quest", layout: { stage: "303098", staging: [GALMOD(5)], deck: ["f0"] }, act: reveal("303095"), expect: attachedTo("303095", "303098") },

  // 303096 White Wall.
  { line: "303096:A:2", name: "it gets +4 quest points for each player", layout: { stage: "303098", staging: [GALMOD(5), "303096"] }, act: [], expect: stat("303096", "questPoints", 4) },
  { line: "303096:A:3", name: "Forced: at the beginning of the quest phase a copy of Snowbank from the discard pile joins the staging area", layout: { stage: "303097", phase: "Planning", staging: [GALMOD(5), "303096"], discard: [SNOW] }, act: endPhase, expect: zone(SNOW, "staging") },

  // 303097 Giving Chase.
  { line: "303097:A:1", name: "Setup: Gálmód gets his 7 time counters", layout: { stage: "303097", side: "A", staging: ["303084"] }, act: resolve("303097", "setup"), expect: resourcesOn("303084", 7) },
  { line: "303097:B:2", name: "player card effects cannot ready characters", layout: { stage: "303097", staging: [GALMOD(5)] }, act: [], expect: flag("dh1", "cannotReadyByPlayerCard") },

  // 303098 A Dangerous Pursuit.
  { line: "303098:A:1", name: "When Revealed: Gálmód gets a time counter and 1 Per Player enemies of the shuffled discard pile join the staging area", layout: { stage: "303098", side: "A", staging: [GALMOD(5)], discard: ["f3", "treachery"] }, act: resolve("303098", "whenRevealed"), expect: [resourcesOn("303084", 6), zone("f3", "staging")] },
  { line: "303098:B:2", name: "Forced: at the beginning of the quest phase each exhausted character takes 1 damage", layout: { stage: "303098", phase: "Planning", staging: [GALMOD(5)], exhaustedCards: ["dh1"] }, act: endPhase, expect: [damageOn("dh1", 1), damageOn("dh2", 0)] },

  // 303099 Biting Winds.
  { line: "303099:A:1", name: "When Revealed: Gálmód gets a time counter and Unnatural Cold from the discard pile is attached to the main quest", layout: { stage: "303099", side: "A", staging: [GALMOD(5)], discard: ["303095"] }, act: resolve("303099", "whenRevealed"), expect: [resourcesOn("303084", 6), attachedTo("303095", "303099")] },
  { line: "303099:B:2", name: "the text box of a damaged character is blank", layout: { stage: "303099", staging: [GALMOD(5)], play: [{ code: "ally", damage: 1 }] }, act: [], expect: [stat("ally", "blankText", 1), stat("dh1", "blankText", 0)] },

  { line: "303099:B:3", name: "while this stage is in play Unnatural Cold is immune to player card effects", layout: { stage: "303099", staging: [GALMOD(5)], attached: [{ code: "303095", to: "303099", encounter: true }] }, act: [], expect: flag("303095", "immuneToPlayerCards") },

  // 303100 Recapture the Traitor.
  { line: "303100:A:1", name: "When Revealed: Gálmód gets a time counter, the Escort joins the staging area and Gálmód is attached to it as a guarded objective", layout: { stage: "303100", side: "A", staging: [GALMOD(5)], setAside: ["303085"] }, act: resolve("303100", "whenRevealed"), expect: [resourcesOn("303084", 6), zone("303085", "staging"), attachedTo("303085", "303084")] },
];

cardSpecs("the-gap-of-rohan", ROWS);
