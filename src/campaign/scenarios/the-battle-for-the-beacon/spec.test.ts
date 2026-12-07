// Rules: rr.forced, rr.shadow-effects, rr.damage, rr.cancel, rr.travel, rr.first-player, rr.surge, mec108.time-x, hrd.current-quest (data/rules/entries.json); ledger lines of The Battle for the Beacon (data/printed/oaths-of-the-rohirrim.json).
import { announce, answer, attack, cardSpecs, count, damageOn, defend, endPhase, endRound, exhausted, flag, handCount, lost, progressOn, reveal, respond, resolve, resourcesOn, revealedBy, side, stagingThreat, stat, threat, travel, window, won, zone, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for The Battle for the Beacon (oaths-of-the-rohirrim part 2): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards).
// `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests).
// The stand-in heroes have 2 Willpower, 2 Attack, 2 Defense and 6 hit points; every seat starts at threat 28; the Beacon has 2 plus 3 hit points for each player. `defend` is the side quest showing Defend the Beacon (the players control the beacon), the plain card Reclaim the
// Beacon (the Dunlendings control it). What a row cannot hold (a limit, a count over three players, a duration over rounds, a card of the box with a sphere) is a test titled with its line id in lines.test.ts.
const BEACON = "300059";
const QUEST = "300070";
const HOST = "300060";
const STAGE_1 = "300088";
const STAGE_2 = "300089";
const STAGE_3 = "300090";
const RECLAIM = [BEACON, QUEST];
const DEFEND = [BEACON, { code: QUEST, upgraded: true as const }];
const DEFEND_WITH = (progress: number) => [BEACON, { code: QUEST, upgraded: true as const, progress }];
const END_OF_COMBAT = { seat: null, phase: "Combat" as const };

const ROWS: readonly Row[] = [
  // 300033 Dunland Chieftain. Two copies in hand are both discarded whichever is drawn at random; the copy in play is discarded with the one from the hand.
  { line: "300033:A:1", name: "Forced: after it engages you a random card of the hand is discarded, then each other copy of it in the hand", layout: { engaged: ["300033"], hand: ["event", "event"] }, act: announce("engaged", "300033"), expect: [handCount(0), count("event", "discard", 2)] },
  { line: "300033:A:1", name: "Forced: then each other copy of it under your control is discarded too", layout: { engaged: ["300033"], hand: ["ally"], play: ["ally"] }, act: announce("engaged", "300033"), expect: [handCount(0), count("ally", "discard", 2)] },


  // 300034 Wild Ravager.
  { line: "300034:A:1", name: "Forced: at the beginning of the encounter phase it engages a player, whatever its engagement cost", layout: { phase: "Encounter", staging: ["300034"] }, act: announce("beginningOfPhase", undefined, { seat: null }), expect: zone("300034", "engaged") },
  { line: "300034:A:1", name: "Forced: it engages one of the two players", layout: { seats: 2, phase: "Encounter", staging: ["300034"] }, act: announce("beginningOfPhase", undefined, { seat: null }), expect: zone("300034", "engaged") },
  { line: "300034:A:2", name: "Shadow: the attacking enemy cannot take damage until the end of the round", layout: { engaged: ["f3"] }, act: attack("f3", { shadow: "300034", undefended: true }), expect: flag("f3", "cannotTakeDamage") },

  // 300035 Dunlending Berserker. The two heroes and the other enemy are chosen by the engaged player.
  { line: "300035:A:1", name: "Forced: after it engages you 1 damage to a hero you control and 1 to a non-unique enemy engaged with you", layout: { engaged: ["300035", "f0"] }, act: [announce("engaged", "300035"), answer("dh2"), answer("f0")], expect: [damageOn("dh2", 1), damageOn("dh1", 0), damageOn("f0", 1), damageOn("300035", 0)] },

  // 300036 Hillman Scout. A:3: a hero with +1 Attack has 3.
  { line: "300036:A:2", name: "Forced: after it engages you the ready ally you control is exhausted", layout: { engaged: ["300036"], play: ["ally"] }, act: announce("engaged", "300036"), expect: exhausted("ally") },
  { line: "300036:A:3", name: "Shadow: the defending player exhausts a character with 3 or more Attack", layout: { engaged: ["f3"], staging: [BEACON], modified: [{ code: "dh1", from: BEACON, stats: [["attack", 1]] }] }, act: attack("f3", { shadow: "300036", undefended: true }), expect: [exhausted("dh1"), exhausted("dh2", false)] },

  // 300037 Surprise Attack (the engagement and the duration are in lines.test.ts).
  { line: "300037:A:2", name: "When Revealed: the next enemy engaged cannot take damage", layout: { phase: "Encounter", staging: ["300036"], deck: ["f0"] }, act: [resolve("300037", "whenRevealed"), endPhase], expect: [zone("300036", "engaged"), flag("300036", "cannotTakeDamage")] },

  // 300038 A History of Strife: a Dunland enemy only.
  { line: "300038:A:2", name: "Forced: after a Dunland enemy engages you a resource is discarded from a hero you control", layout: { staging: ["300038"], engaged: ["300034"], heroResources: 2 }, act: [announce("engaged", "300034"), answer("dh1")], expect: [resourcesOn("dh1", 1), resourcesOn("dh2", 2)] },

  // 300039 Recreant Rider.
  { line: "300039:A:1", name: "Forced: when it enters the staging area it makes an immediate attack against the first player", layout: { staging: ["300039"] }, act: announce("addedToStaging", "300039"), expect: window("defense") },

  // 300040 Deadly Defector. A:2 is on an attack from the staging area (the Rider's immediate attack).
  { line: "300040:A:1", name: "Forced: at the end of the combat phase it in the staging area makes an attack against the last player", layout: { phase: "Combat", staging: ["300040"] }, act: announce("endOfPhase", undefined, END_OF_COMBAT), expect: window("defense") },
  { line: "300040:A:2", name: "Shadow: an attacker in the staging area makes an additional attack against you", layout: { staging: ["300039"], deck: ["300040", "f0", "f0"] }, act: [announce("addedToStaging", "300039"), endPhase], expect: zone("dh1", "discard") },

  // 300059 Erelas Beacon. The loss at the last point of damage: 5 hit points for a player alone, 8 for two.
  { line: "300059:A:1", name: "Forced: at the end of the combat phase it takes 1 damage for each enemy in the staging area", layout: { phase: "Combat", staging: [BEACON, "f3", "f0"] }, act: endPhase, expect: damageOn(BEACON, 2) },
  { line: "300059:A:2", name: "The players lose when the damage on it reaches 2 plus 3 for each player: 5 for one player", layout: { phase: "Combat", staging: [{ code: BEACON, damage: 3 }, "f3", "f0", "f3"] }, act: endPhase, expect: lost },
  { line: "300059:A:2", name: "Two players lose at 8 damage", layout: { seats: 2, phase: "Combat", staging: [{ code: BEACON, damage: 6 }, "f3", "f0"] }, act: endPhase, expect: lost },

  // 300060 Host of Rohan. The two heroes hold 1 resource each: the group pays 2 from two pools.
  { line: "300060:A:2", name: "Action: the players as a group spend 2 resources to ready it", layout: { play: [HOST], exhaustedCards: [HOST], heroResources: 1, phase: "Planning" }, act: respond(HOST), expect: [exhausted(HOST, false), resourcesOn("dh1", 0), resourcesOn("dh2", 0)] },

  // 300061 Enraged Dunlending.
  { line: "300061:A:1", name: "Forced: after it engages you 1 damage to the beacon", layout: { staging: RECLAIM, engaged: ["300061"] }, act: announce("engaged", "300061"), expect: damageOn(BEACON, 1) },
  { line: "300061:A:2", name: "Shadow: the damage the attack deals to the defending character is dealt to the beacon instead", layout: { staging: RECLAIM, engaged: ["300035"] }, act: [attack("300035", { shadow: "300061" }), defend("dh1")], expect: [damageOn(BEACON, 2), damageOn("dh1", 0)] },

  // 300062 Bald Hill.
  { line: "300062:A:1", name: "While the players control the beacon it gets +3 Threat", layout: { staging: ["300062", ...DEFEND] }, act: [], expect: stat("300062", "threat", 5) },
  { line: "300062:A:2", name: "Travel: with the players in control 2 damage to the beacon", layout: { phase: "Travel", staging: ["300062", ...DEFEND] }, act: travel("300062"), expect: [damageOn(BEACON, 2), zone("300062", "activeLocation")] },

  // 300063 Wooden Barricade.
  { line: "300063:A:1", name: "Forced: at the end of the combat phase in the staging area it deals 1 damage to the beacon and gets 1 progress", layout: { phase: "Combat", staging: ["300063", ...RECLAIM] }, act: endRound, expect: [damageOn(BEACON, 1), progressOn("300063", 1)] },
  { line: "300063:A:1", name: "Forced: with 2 progress on it the third explores it", layout: { phase: "Combat", staging: [{ code: "300063", progress: 2 }, ...RECLAIM] }, act: endRound, expect: zone("300063", "encounterDiscard") },
  { line: "300063:A:2", name: "Shadow: either discard 2 attachments you control", layout: { engaged: ["f3"], staging: RECLAIM, attached: [{ code: "attachment", to: "dh1" }, { code: "attachment", to: "dh1" }] }, act: [attack("f3", { shadow: "300063", undefended: true }), answer("discard")], expect: [count("attachment", "discard", 2), damageOn(BEACON, 0)] },
  { line: "300063:A:2", name: "Shadow: or 1 damage to the beacon", layout: { engaged: ["f3"], staging: RECLAIM, attached: [{ code: "attachment", to: "dh1" }, { code: "attachment", to: "dh1" }] }, act: [attack("f3", { shadow: "300063", undefended: true }), answer("beacon")], expect: [count("attachment", "discard", 0), damageOn(BEACON, 1)] },
  { line: "300063:A:2", name: "Shadow: with one attachment only the beacon takes the damage", layout: { engaged: ["f3"], staging: RECLAIM, attached: [{ code: "attachment", to: "dh1" }] }, act: attack("f3", { shadow: "300063", undefended: true }), expect: [count("attachment", "discard", 0), damageOn(BEACON, 1)] },

  // 300064 Rocky Slope. The canceled effect itself is in lines.test.ts (a real cancel).
  { line: "300064:A:1", name: "After a When Revealed effect is canceled 1 damage to the beacon", layout: { staging: ["300064", ...RECLAIM] }, act: announce("whenRevealedCanceled", "300064"), expect: damageOn(BEACON, 1) },
  { line: "300064:A:1", name: "After a Shadow effect is canceled 1 damage to the beacon", layout: { staging: ["300064", ...RECLAIM] }, act: announce("shadowCanceled", "300064"), expect: damageOn(BEACON, 1) },
  { line: "300064:A:1", name: "After a Forced effect is canceled 1 damage to the beacon", layout: { staging: ["300064", ...RECLAIM] }, act: announce("forcedCanceled", "300064"), expect: damageOn(BEACON, 1) },
  { line: "300064:A:1", name: "While it is the active location it deals the damage too", layout: { active: "300064", staging: RECLAIM }, act: announce("whenRevealedCanceled", "300064"), expect: damageOn(BEACON, 1) },
  { line: "300064:A:2", name: "Travel: the first player discards all events from hand", layout: { phase: "Travel", staging: ["300064", ...RECLAIM], hand: ["event", "event", "ally"] }, act: travel("300064"), expect: [handCount(1), count("event", "discard", 2)] },
  { line: "300064:A:2", name: "Travel: the other player keeps the events", layout: { seats: 2, firstPlayer: 1, phase: "Travel", staging: ["300064", ...RECLAIM], hand: ["event"] }, act: travel("300064"), expect: [handCount(1, 0), handCount(0, 1)] },
  { line: "300064:A:3", name: "Shadow: either discard all resources from each hero you control", layout: { engaged: ["f3"], staging: RECLAIM, heroResources: 2 }, act: [attack("f3", { shadow: "300064", undefended: true }), answer("discard")], expect: [resourcesOn("dh1", 0), resourcesOn("dh2", 0), damageOn(BEACON, 0)] },
  { line: "300064:A:3", name: "Shadow: or 1 damage to the beacon", layout: { engaged: ["f3"], staging: RECLAIM, heroResources: 2 }, act: [attack("f3", { shadow: "300064", undefended: true }), answer("beacon")], expect: [resourcesOn("dh1", 2), resourcesOn("dh2", 2), damageOn(BEACON, 1)] },
  { line: "300064:A:3", name: "Shadow: with no resource on a hero only the beacon takes the damage", layout: { engaged: ["f3"], staging: RECLAIM }, act: attack("f3", { shadow: "300064", undefended: true }), expect: damageOn(BEACON, 1) },

  // 300065 Surrounding Grassland.
  { line: "300065:A:2", name: "Forced: after it leaves play as an explored location with no copy in the staging area it returns to the staging area", layout: { discard: ["300065"] }, act: announce("leftPlay", "300065", { explored: true }), expect: zone("300065", "staging") },

  // 300066 Narrow Stair. A:1 and A:2 are in lines.test.ts (limits of the combat phase).
  { line: "300066:A:3", name: "Shadow: either the attacking enemy gets +3 Attack", layout: { engaged: ["f3"], staging: RECLAIM }, act: [attack("f3", { shadow: "300066", undefended: true }), answer("attack")], expect: [damageOn("dh1", 4), damageOn(BEACON, 0)] },
  { line: "300066:A:3", name: "Shadow: or 1 damage to the beacon", layout: { engaged: ["f3"], staging: RECLAIM }, act: [attack("f3", { shadow: "300066", undefended: true }), answer("beacon")], expect: [damageOn("dh1", 1), damageOn(BEACON, 1)] },

  // 300067 From All Sides. A:1: the heroes and two allies are 4 characters; the 2 heroes alone are 2.
  { line: "300067:A:1", name: "When Revealed: each player chooses to deal 1 damage to 4 different characters he controls", layout: { play: ["ally", "ally"], staging: RECLAIM }, act: [resolve("300067", "whenRevealed"), answer("characters")], expect: [damageOn("dh1", 1), damageOn("dh2", 1), count("ally", "play", 2), damageOn(BEACON, 0)] },
  { line: "300067:A:1", name: "When Revealed: or 1 damage to the beacon", layout: { play: ["ally", "ally"], staging: RECLAIM }, act: [resolve("300067", "whenRevealed"), answer("beacon")], expect: [damageOn("dh1", 0), damageOn(BEACON, 1)] },
  { line: "300067:A:1", name: "When Revealed: with fewer than 4 characters the beacon takes the damage", layout: { staging: RECLAIM }, act: resolve("300067", "whenRevealed"), expect: [damageOn("dh1", 0), damageOn(BEACON, 1)] },
  { line: "300067:A:2", name: "Shadow: after the attack the defending character is discarded", layout: { engaged: ["300035"], staging: RECLAIM }, act: [attack("300035", { shadow: "300067" }), defend("dh1"), answer("discard")], expect: [zone("dh1", "discard"), damageOn(BEACON, 0)] },
  { line: "300067:A:2", name: "Shadow: or 1 damage to the beacon after the attack", layout: { engaged: ["300035"], staging: RECLAIM }, act: [attack("300035", { shadow: "300067" }), defend("dh1"), answer("beacon")], expect: [zone("dh1", "heroes"), damageOn(BEACON, 1)] },
  { line: "300067:A:2", name: "Shadow: a defender the attack destroyed cannot be discarded, so the beacon takes the damage", layout: { engaged: ["300035"], staging: RECLAIM, play: ["ally"] }, act: [attack("300035", { shadow: "300067" }), defend("ally")], expect: [damageOn(BEACON, 1)] },
  { line: "300067:A:2", name: "Shadow: an undefended attack has no defending character, so the beacon takes the damage", layout: { engaged: ["f3"], staging: RECLAIM }, act: attack("f3", { shadow: "300067", undefended: true }), expect: [zone("dh1", "heroes"), damageOn(BEACON, 1)] },

  // 300068 Another Wave.
  { line: "300068:A:2", name: "When Revealed: with the players in control the first player chooses 2 damage to the beacon", layout: { staging: DEFEND }, act: [resolve("300068", "whenRevealed"), answer("beacon")], expect: damageOn(BEACON, 2) },
  { line: "300068:A:2", name: "When Revealed: or an encounter card is revealed", layout: { staging: DEFEND, deck: ["f0"] }, act: [resolve("300068", "whenRevealed"), answer("reveal")], expect: [revealedBy("f0", 0), damageOn(BEACON, 0)] },
  { line: "300068:A:3", name: "Shadow: either the attacking enemy makes an additional attack against you", layout: { engaged: ["f3"], staging: RECLAIM }, act: [attack("f3", { shadow: "300068", undefended: true }), answer("attack")], expect: [damageOn("dh1", 2), damageOn(BEACON, 0)] },
  { line: "300068:A:3", name: "Shadow: or 1 damage to the beacon", layout: { engaged: ["f3"], staging: RECLAIM }, act: [attack("f3", { shadow: "300068", undefended: true }), answer("beacon")], expect: [damageOn("dh1", 1), damageOn(BEACON, 1)] },

  // 300069 Assault Upon Erelas.
  { line: "300069:A:1", name: "When Revealed: the first player returns an enemy engaged with a player to the staging area", layout: { engaged: ["f3"], staging: RECLAIM }, act: reveal("300069"), expect: [zone("f3", "staging"), damageOn(BEACON, 0)] },
  { line: "300069:A:1", name: "When Revealed: with no enemy returned, 1 damage to the beacon", layout: { staging: RECLAIM, deck: ["f0"] }, act: [reveal("300069"), answer("beacon")], expect: [damageOn(BEACON, 1), count("f0", "encounterDeck", 1)] },
  { line: "300069:A:1", name: "When Revealed: with no enemy returned, or Assault Upon Erelas gains surge", layout: { staging: RECLAIM, deck: ["f0"] }, act: [reveal("300069"), answer("surge")], expect: [damageOn(BEACON, 0), zone("f0", "staging")] },
  { line: "300069:A:2", name: "Shadow: either raise your threat by 4", layout: { engaged: ["f3"], staging: RECLAIM }, act: [attack("f3", { shadow: "300069", undefended: true }), answer("threat")], expect: [threat(32), damageOn(BEACON, 0)] },
  { line: "300069:A:2", name: "Shadow: or 1 damage to the beacon", layout: { engaged: ["f3"], staging: RECLAIM }, act: [attack("f3", { shadow: "300069", undefended: true }), answer("beacon")], expect: [threat(28), damageOn(BEACON, 1)] },

  // 300070 Reclaim the Beacon / Defend the Beacon. B:1 and B:3 (the Response) are in lines.test.ts where the row cannot hold them; the cap and the flip are here.
  { line: "300070:A:1", name: "The Dunlendings control the beacon: an enemy in the staging area cannot take damage", layout: { staging: [...RECLAIM, "f0"] }, act: [], expect: [flag("f0", "cannotTakeDamage"), flag("f0", "cannotBeOptionallyEngaged")] },
  { line: "300070:A:2", name: "Cannot have more than X progress, X is 2 plus 1 for each player: it flips at X, keeping its progress", layout: { stage: STAGE_2, side: "A", staging: RECLAIM, deck: ["f0"] }, act: resolve(STAGE_2, "whenRevealed"), expect: [progressOn(QUEST, 3), side(QUEST, "B")] },
  { line: "300070:B:2", name: "Cannot have more than X progress: 5 progress on Defend the Beacon with 1 already there stop at 3", layout: { stage: STAGE_2, side: "A", staging: DEFEND_WITH(1), deck: ["f0"] }, act: resolve(STAGE_2, "whenRevealed"), expect: [progressOn(QUEST, 3), side(QUEST, "B")] },
  { line: "300070:A:2", name: "Cannot have more than X progress: two players hold 4", layout: { seats: 2, stage: STAGE_2, side: "A", staging: RECLAIM, deck: ["f0", "f0"] }, act: resolve(STAGE_2, "whenRevealed"), expect: [progressOn(QUEST, 4), side(QUEST, "B")] },

  // 300088 Battle for the Hill. A:1 (the shuffle) and B:2 (the stage held) are in lines.test.ts.
  { line: "300088:B:1", name: "Forced: after progress is placed each player exhausts a character he controls", layout: { stage: STAGE_1, staging: RECLAIM }, act: [announce("progressPlaced", STAGE_1), answer("exhaust"), answer("dh2")], expect: [exhausted("dh2"), exhausted("dh1", false), damageOn(BEACON, 0)] },
  { line: "300088:B:1", name: "Forced: or deals 1 damage to the beacon", layout: { stage: STAGE_1, staging: RECLAIM }, act: [announce("progressPlaced", STAGE_1), answer("beacon")], expect: [exhausted("dh1", false), damageOn(BEACON, 1)] },
  { line: "300088:B:1", name: "Forced: with no ready character the damage is dealt", layout: { stage: STAGE_1, staging: RECLAIM, exhaustedCards: ["dh1", "dh2"] }, act: announce("progressPlaced", STAGE_1), expect: damageOn(BEACON, 1) },

  // 300089 Hold the Hilltop. A:1: X is 3 for one player, and the progress is placed directly on Defend the Beacon.
  { line: "300089:A:1", name: "When Revealed: progress goes on Defend the Beacon and each player adds the first enemy discarded to the staging area", layout: { stage: STAGE_2, side: "A", staging: RECLAIM, deck: ["f0"] }, act: resolve(STAGE_2, "whenRevealed"), expect: [progressOn(QUEST, 3), zone("f0", "staging")] },
  { line: "300089:A:1", name: "When Revealed: the encounter discard pile is shuffled into the deck first", layout: { stage: STAGE_2, side: "A", staging: RECLAIM, discard: ["f3"] }, act: resolve(STAGE_2, "whenRevealed"), expect: [zone("f3", "staging")] },
  { line: "300089:A:1", name: "When Revealed: each of two players adds an enemy", layout: { seats: 2, stage: STAGE_2, side: "A", staging: RECLAIM, deck: ["f0", "f3"] }, act: resolve(STAGE_2, "whenRevealed"), expect: [zone("f0", "staging"), zone("f3", "staging")] },
  { line: "300089:B:1", name: "Time 3: a time counter comes off the stage in the refresh phase", layout: { stage: STAGE_2, timeCounters: 3, phase: "Combat", staging: DEFEND }, act: endRound, expect: resourcesOn(STAGE_2, 2) },
  { line: "300089:B:2", name: "Forced: at the end of the round 1 damage to the beacon", layout: { stage: STAGE_2, timeCounters: 3, phase: "Combat", staging: DEFEND }, act: endRound, expect: [damageOn(BEACON, 1), zone(STAGE_2, "questStage")] },
  { line: "300089:B:2", name: "Forced: with no time counter left on the stage it advances to stage 3A", layout: { stage: STAGE_2, timeCounters: 1, phase: "Combat", staging: DEFEND, deck: ["f0", "f0", "f0", "f0"] }, act: endRound, expect: [damageOn(BEACON, 1), zone(STAGE_3, "questStage")] },
  { line: "300089:B:3", name: "Forced: after Defend the Beacon is chosen as the current quest an encounter card is revealed", layout: { stage: STAGE_2, staging: DEFEND, deck: ["f0"] }, act: announce("becameCurrentQuest", QUEST), expect: revealedBy("f0", 0) },
  { line: "300089:B:4", name: "If the Dunlendings control the beacon the players lose the game", layout: { stage: STAGE_2, staging: RECLAIM, phase: "Combat" }, act: endPhase, expect: lost },

  // 300090 The Last Push. A:1: Defend the Beacon with 3 progress loses it, flips, Host of Rohan joins the first player and each player adds an enemy.
  { line: "300090:A:1", name: "When Revealed: Defend the Beacon loses its progress and flips, Host of Rohan enters play, each player adds an enemy", layout: { stage: STAGE_3, side: "A", staging: DEFEND_WITH(3), setAside: [HOST], deck: ["f0"] }, act: resolve(STAGE_3, "whenRevealed"), expect: [progressOn(QUEST, 0), side(QUEST, "A"), zone(HOST, "play"), zone("f0", "staging")] },
  { line: "300090:B:1", name: "Adds 2 to the total Threat in the staging area for each damage on the beacon", layout: { stage: STAGE_3, staging: [{ code: BEACON, damage: 2 }, QUEST, "f3"] }, act: [], expect: stagingThreat(7) },
  { line: "300090:B:2", name: "Forced: at the beginning of the combat phase each engaged enemy makes an immediate attack", layout: { stage: STAGE_3, staging: RECLAIM, engaged: ["f0"], phase: "Encounter" }, act: [endPhase, endPhase], expect: damageOn("dh1", 2) },
  { line: "300090:B:3", name: "Forced: after a character leaves play 1 damage to the beacon", layout: { stage: STAGE_3, staging: RECLAIM, play: ["ally"] }, act: announce("leftPlay", "ally"), expect: damageOn(BEACON, 1) },
  { line: "300090:B:4", name: "Forced: at the end of the round the players lose if the Dunlendings control the beacon", layout: { stage: STAGE_3, staging: RECLAIM, phase: "Combat" }, act: endRound, expect: lost },
  { line: "300090:B:4", name: "Forced: at the end of the round the players win if they control the beacon", layout: { stage: STAGE_3, staging: DEFEND, phase: "Combat" }, act: endRound, expect: won },
];

cardSpecs("the-battle-for-the-beacon", ROWS);
