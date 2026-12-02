// Rules: mec108.time-x, mec108.side-quests-in-play, mec108.thaurdir, rr.forced, rr.first-player, rr.defending-player, rr.then, rr.effects, rr.cannot, rr.attachment-cards, rr.shadow-effects, rr.travel, rr.step-6-4-2, faq.additional-attacks (data/rules/entries.json).
import { describe, it } from "vitest";

import { announce, answer, attack, cardSpecs, committed, damageOn, progressOn, quest, resolve, resourcesOn, stat, threat, travel, zone, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for the Treachery of Rhudaur Nightmare deck (904301 to 904309): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards).
// `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests). What a row cannot say is a test in nightmare-lines.test.ts titled with the line id.
// The stand-in heroes have 2 Willpower, 2 Attack, 2 Defense and 6 hit points; every seat starts at threat 28; the filler enemy f3 has 1 Attack, 3 Threat and an engagement cost of 50; a layout's current stage is on its B side.
const STAGE1 = "10094";
const STAGE2 = "10095";
const HUNTER = "904302";
const THRALL = "904303";
const COURTYARD = "904304";
const CELLAR = "904305";
const FORCES = "904306";
const APOSTATE = "904307";
const ANTECHAMBER = "904308";
const DRAIN = "904309";
const THAURDIR = "10098";
const WIGHT = "10100";

const ROWS: readonly Row[] = [
  { line: "904302:A:1", name: "Forced when it attacks: the first player removes 1 time counter from the main quest", layout: { stage: STAGE1, timeCounters: 3 }, act: [attack(HUNTER), answer("time")], expect: resourcesOn(STAGE1, 2) },
  { line: "904302:A:2", name: "Shadow: with an undefended attack the defending player removes 1 time counter from the main quest", layout: { stage: STAGE1, timeCounters: 3 }, act: [attack("f3", { shadow: HUNTER, undefended: true }), answer("time")], expect: resourcesOn(STAGE1, 2) },
  { line: "904302:A:2", name: "Shadow: or 5 progress from a quest", layout: { stage: STAGE1, timeCounters: 3, progress: 8 }, act: [attack("f3", { shadow: HUNTER, undefended: true }), answer("progress")], expect: [progressOn(STAGE1, 3), resourcesOn(STAGE1, 3)] },

  { line: "904303:A:2", name: "Shadow: it enters play engaged with the defending player, and is dealt a shadow card of its own", layout: {}, act: attack("f3", { shadow: THRALL, undefended: true }), expect: [zone(THRALL, "engaged")] },

  { line: "904304:A:1", name: "+1 Threat for each resource on it: 2 resources make its Threat 3", layout: { staging: [{ code: COURTYARD, resources: 2 }] }, act: [], expect: stat(COURTYARD, "threat", 3) },
  { line: "904304:A:2", name: "Forced after an Undead enemy enters play (revealed) in the staging area: 1 resource goes on it", layout: { staging: [COURTYARD, WIGHT] }, act: announce("encounterEnteredPlay", WIGHT), expect: resourcesOn(COURTYARD, 1) },
  { line: "904304:A:2", name: "Forced after an Undead enemy is added to play by a search: 1 resource goes on it", layout: { staging: [COURTYARD, WIGHT] }, act: announce("searchedIntoPlay", WIGHT), expect: resourcesOn(COURTYARD, 1) },
  { line: "904304:A:2", name: "Forced as the active location: an Undead enemy entering play puts 1 resource on it", layout: { active: COURTYARD, staging: [WIGHT] }, act: announce("encounterEnteredPlay", WIGHT), expect: resourcesOn(COURTYARD, 1) },
  { line: "904304:A:2", name: "Forced: an Undead enemy put into play from a shadow card (Undead Thrall) puts 1 resource on it", layout: { staging: [COURTYARD] }, act: attack("f3", { shadow: THRALL, undefended: true }), expect: resourcesOn(COURTYARD, 1) },

  { line: "904305:A:1", name: "While it is the active location, after an encounter card effect raises a player's threat that player deals 2 damage to a character he controls", layout: { active: CELLAR }, act: announce("encounterThreatRaised"), expect: damageOn("dh1", 2) },

  { line: "904306:A:1", name: "When Revealed: the questing character with the highest Willpower leaves the quest and its controller raises his threat by its Willpower", layout: { phase: "Quest", stage: STAGE2, committed: ["dh1"] }, act: resolve(FORCES, "whenRevealed"), expect: [threat(30), committed("dh1", false)] },

  { line: "904307:A:2", name: "Shadow: the top card of the encounter deck is discarded and the attacker gets +X Attack, X the card's printed Threat (a location of 2: 1 + 2 damage)", layout: { deck: ["place", "f0"] }, act: attack("f3", { shadow: APOSTATE, undefended: true }), expect: [damageOn("dh1", 3), zone("place", "encounterDiscard")] },

  { line: "904308:A:2", name: "While in the staging area no more than 5 progress can be placed on the main quest each round", layout: { stage: STAGE2, staging: [ANTECHAMBER], play: Array<string>(9).fill("ally"), committed: ["ally"] }, act: quest("success"), expect: progressOn(STAGE2, 5) },
  { line: "904308:A:3", name: "Travel: each player raises his threat by 3 to travel here (28 + 3, and the round-end raise of 1, makes 32)", layout: { seats: 2, phase: "Travel", staging: [ANTECHAMBER] }, act: travel(ANTECHAMBER), expect: [threat(32, 0), threat(32, 1), zone(ANTECHAMBER, "activeLocation")] },

  { line: "904309:A:1", name: "When Revealed: it is dealt to Thaurdir as a shadow card", layout: { staging: [THAURDIR] }, act: resolve(DRAIN, "whenRevealed"), expect: zone(DRAIN, "shadow") },
];

if (ROWS.length > 0) cardSpecs("the-treachery-of-rhudaur", ROWS);
else describe("the-treachery-of-rhudaur Nightmare card specs", () => it.todo("a row for each record whose behaviour needs a game moment"));
