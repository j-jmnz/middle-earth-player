// Rules: alep.vast, alep.errata.300021 to alep.errata.300024, alep.faq-300071, rr.guarded, rr.restricted, rr.forced, rr.shadow-effects, rr.step-6-4-1, rr.step-6-4-2, rr.step-6-4-3, rr.first-player, rr.travel, rr.quest-advancement, rr.explored, faq.additional-attacks, faq.errata.01091 (data/rules/entries.json); docs/scenarios/oaths-of-the-rohirrim/the-horse-lords-ire.md.
// An audit of The Horse Lord's Ire (card-audit): each test is built from the printed words, the rule spans and the readings of the scenario's file, on the smallest table of the scene kit, and runs again without its line's records and must fail there
// (a card-spec row or `lineSpec`). A case that holds with and without the records (the condition is false, so the record does nothing) is a plain test, listed apart.
import { describe, expect, it } from "vitest";
import type { Effect } from "../../../catalog/boundary.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { guardWith } from "../../../rules/families/objectives/guard.ts";
import type { PlayerIntent } from "../../../rules/engine/reduce.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import { fightEnemy, finish, revealFromTop, idOf, legalIntents, legalTargets, send, start, tableFromLayout, type FightOptions, type Layout, type LayoutTable, type Run } from "../../../../test/harness/scene-kit.ts";
import { modifiedStat } from "../../../rules/core/modified-stat.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { rowProblems, attachedTo, cardSpecs, answer, attack, defend, count, damageOn, deckCount, endPhase, endRound, flag, handCount, lost, notLost, notWon, offers, quest, reveal, resolve, respond, stagingThreat, threat, travel, zone, stat, exhausted, progressOn, won, type Row } from "../../../../test/harness/card-spec.ts";

const SID = "the-horse-lords-ire";
const STAGES = ["300091", "300092", "300093"] as const;
const STEEDS = "300071";
const FLINTHOOF = "300072";
const BRIGHTMANE = "300073";
const FELAROF = "300074";
const THRUK = "300075";
const G = { stages: STAGES } as const;
const MOUNT1 = { claimed: [{ code: FLINTHOOF, by: "dh1" }] } as const;

const rows: Row[] = [
  // Rohan locations, Forced at the end of the travel phase (the answers a hero choice needs follow endPhase through the helper below, so these are the shadow lines and the constant lines).
  { line: "300021:A:3", name: "shadow: with a vast active location the defending character takes 1 damage (the attack itself is stopped by its defense)", layout: { active: "300022", deck: ["f0"] }, act: attack("f3", { shadow: "300021" }), expect: [damageOn("dh1", 1)] },
  { line: "300022:A:3", name: "shadow: with a vast active location the attacker attacks again (two undefended attacks of 1)", layout: { active: "300021", deck: ["f0", "f0"] }, act: attack("f3", { shadow: "300022", undefended: true }), expect: [damageOn("dh1", 2)] },
  { line: "300023:A:3", name: "shadow: with a vast active location 1 attachment of the defending character is discarded", layout: { active: "300021", attached: [{ code: "attachment", to: "dh1" }], deck: ["f0"] }, act: attack("f3", { shadow: "300023" }), expect: [zone("attachment", "discard")] },
  { line: "300024:A:3", name: "shadow: with a vast active location the defending player raises threat by 2", layout: { active: "300021", threat: [30, 30], deck: ["f0"] }, act: attack("f3", { shadow: "300024", undefended: true }), expect: [threat(32)] },
  { line: "300025:A:2", name: "shadow: with a vast active location the defending character cannot ready until the end of the round", layout: { active: "300021", deck: ["f0"] }, act: attack("f3", { shadow: "300025" }), expect: [stat("dh1", "cannotReady", 1)] },
  // Ride Through the Night.
  { line: "300025:A:1", name: "a ready Mount on a hero is exhausted and the card gains no surge", layout: { ...MOUNT1, deck: ["f0"] }, act: reveal("300025"), expect: [exhausted(FLINTHOOF), zone("f0", "encounterDeck")] },
  { line: "300025:A:1", name: "with no restricted attachment to exhaust it gains surge", layout: { deck: ["f0"] }, act: reveal("300025"), expect: [zone("f0", "staging")] },
  { line: "300025:A:1", name: "a restricted attachment of the second player is exhausted too", layout: { seats: 2, claimed: [{ code: FLINTHOOF, by: "dh3" }], deck: ["f0"] }, act: reveal("300025"), expect: [exhausted(FLINTHOOF), zone("f0", "encounterDeck")] },
  // The Green Sea.
  { line: "300026:A:1", name: "a vast location in the staging area has +3 quest points and is immune to player card effects", layout: { staging: ["300026", "300021"] }, act: [], expect: [stat("300021", "questPoints", 9), flag("300021", "immuneToPlayerCards", true)] },
  { line: "300026:A:2", name: "at the beginning of the travel phase with no vast location staged, cards are discarded until a vast location is discarded and added to the staging area", layout: { phase: "Quest", staging: ["300026"], deck: ["treachery", "f0", "300021", "f3"] }, act: endPhase, expect: [zone("300021", "staging"), zone("f0", "encounterDiscard"), zone("f3", "encounterDeck")] },
  { line: "300026:A:2", name: "an active vast location does not count: the staging area still gets one", layout: { phase: "Quest", staging: ["300026"], active: "300022", deck: ["treachery", "300021", "f3"] }, act: endPhase, expect: [zone("300021", "staging")] },
  // Saddle-slasher.
  { line: "300076:A:1", name: "Archery 2 with no Mount the players control", layout: { engaged: ["300076"] }, act: [], expect: [stat("300076", "archery", 2)] },
  { line: "300076:A:1", name: "Archery 3 with one claimed Mount", layout: { ...MOUNT1, engaged: ["300076"] }, act: [], expect: [stat("300076", "archery", 3)] },
  { line: "300076:A:1", name: "a Mount in the staging area that no player controls adds nothing", layout: { staging: [FLINTHOOF, "f0"], attached: [{ code: "f0", to: FLINTHOOF, guard: true }], engaged: ["300076"] }, act: [], expect: [stat("300076", "archery", 2)] },
  // Spoiled Pasture.
  { line: "300080:A:1", name: "Threat 2 with no Mount the players control", layout: { staging: ["300080"] }, act: [], expect: [stagingThreat(2)] },
  { line: "300080:A:1", name: "Threat 4 with one claimed Mount, 6 with two", layout: { ...MOUNT1, staging: ["300080"] }, act: [], expect: [stagingThreat(4)] },
  { line: "300080:A:3", name: "shadow: the defending player raises threat by 1 for each Mount he controls (two)", layout: { claimed: [{ code: FLINTHOOF, by: "dh1" }, { code: BRIGHTMANE, by: "dh1" }], threat: [30, 30], deck: ["f0"] }, act: attack("f3", { shadow: "300080", undefended: true }), expect: [threat(32)] },
  // The Mounts' own lines (Guarded, the stat bonuses, the actions).
  { line: "300072:A:1", name: "revealed: the first enemy discarded from the deck guards it in the staging area, a treachery before it is discarded", layout: { deck: ["treachery", "f0", "f3"] }, act: reveal(FLINTHOOF), expect: [attachedTo("f0", FLINTHOOF), zone("treachery", "encounterDiscard"), zone("f3", "encounterDeck"), zone(FLINTHOOF, "staging")] },
  { line: "300074:A:1", name: "revealed: the first enemy discarded from the deck guards it, and a location before it is discarded", layout: { deck: ["place", "f0", "f3"] }, act: reveal(FELAROF), expect: [attachedTo("f0", FELAROF), zone("place", "encounterDiscard"), zone("f3", "encounterDeck")] },
  { line: "300073:A:1", name: "revealed: the first location discarded from the deck guards it, and an enemy before it is discarded", layout: { deck: ["f0", "place", "f3"] }, act: reveal(BRIGHTMANE), expect: [attachedTo("place", BRIGHTMANE), zone("f0", "encounterDiscard"), zone("f3", "encounterDeck")] },
  { line: "300072:A:2", name: "the enemy guarding Flinthoof gets +1 Attack", layout: { staging: [FLINTHOOF], attached: [{ code: "f3", to: FLINTHOOF, guard: true }] }, act: [], expect: [stat("f3", "attack", 2)] },
  { line: "300072:A:3", name: "attached to a hero it gives +1 Attack", layout: MOUNT1, act: [], expect: [stat("dh1", "attack", 3), stat("dh2", "attack", 2)] },
  { line: "300072:A:4", name: "Combat Action: exhaust Flinthoof to deal 1 damage to an enemy in play", layout: { ...MOUNT1, phase: "Combat", engaged: ["f3"] }, act: respond(FLINTHOOF), expect: [damageOn("f3", 1), exhausted(FLINTHOOF)] },
  { line: "300073:A:2", name: "the location guarding Brightmane gets +1 Threat", layout: { staging: [BRIGHTMANE], attached: [{ code: "place", to: BRIGHTMANE, guard: true }] }, act: [], expect: [stagingThreat(3)] },
  { line: "300073:A:2", name: "the enemy guarding Brightmane gets +1 Threat too", layout: { staging: [BRIGHTMANE], attached: [{ code: "f3", to: BRIGHTMANE, guard: true }] }, act: [], expect: [stagingThreat(4)] },
  { line: "300073:A:3", name: "attached to a hero it gives +1 Willpower", layout: { claimed: [{ code: BRIGHTMANE, by: "dh1" }] }, act: [], expect: [stat("dh1", "willpower", 3), stat("dh2", "willpower", 2)] },
  { line: "300073:A:4", name: "Quest Action: the top card of the encounter deck is a location and is discarded", layout: { claimed: [{ code: BRIGHTMANE, by: "dh1" }], deck: ["place", "f0"] }, act: [respond(BRIGHTMANE), answer("discard")], expect: [zone("place", "encounterDiscard"), exhausted(BRIGHTMANE)] },
  { line: "300073:A:4", name: "Quest Action: the player may keep the location on the deck", layout: { claimed: [{ code: BRIGHTMANE, by: "dh1" }], deck: ["place", "f0"] }, act: [respond(BRIGHTMANE), answer("keep")], expect: [zone("place", "encounterDeck"), exhausted(BRIGHTMANE)] },
  { line: "300073:A:4", name: "Quest Action: a top card that is no location stays, and the cost is paid", layout: { claimed: [{ code: BRIGHTMANE, by: "dh1" }], deck: ["f0", "place"] }, act: respond(BRIGHTMANE), expect: [zone("f0", "encounterDeck"), exhausted(BRIGHTMANE)] },
  // Thruk.
  // Saddle-slasher and Rein-ripper.
  { line: "300077:A:2", name: "shadow: the attacking enemy gets +1 Attack for each Mount (one)", layout: { ...MOUNT1, deck: ["f0"] }, act: attack("f3", { shadow: "300077", undefended: true }), expect: [damageOn("dh1", 2)] },
  { line: "300077:A:2", name: "shadow: two Mounts give +2 Attack", layout: { claimed: [{ code: FLINTHOOF, by: "dh1" }, { code: BRIGHTMANE, by: "dh1" }], deck: ["f0"] }, act: attack("f3", { shadow: "300077", undefended: true }), expect: [damageOn("dh1", 3)] },
  { line: "300077:A:1", name: "with no Mount to attach the two additional shadow cards are dealt (3 cards leave the deck)", layout: { deck: ["f0", "f0", "f0", "f0"] }, act: attack("300077", { undefended: true }), expect: [deckCount(1)] },
  { line: "300077:A:1", name: "a Mount attached as a guarded objective cancels the additional cards: one shadow card is dealt", layout: { ...MOUNT1, deck: ["f0", "f0", "f0", "f0"] }, act: [attack("300077", { undefended: true }), answer("attach")], expect: [deckCount(3), attachedTo("300077", FLINTHOOF)] },
  { line: "300077:A:1", name: "the player may refuse to attach the Mount: the two additional cards are dealt", layout: { ...MOUNT1, deck: ["f0", "f0", "f0", "f0"] }, act: [attack("300077", { undefended: true }), answer("deal")], expect: [deckCount(1), exhausted(FLINTHOOF, false)] },
  { line: "300076:A:2", name: "shadow, attach: the Mount becomes guarded by the attacking enemy and the player no longer controls it", layout: { ...MOUNT1, deck: ["f0"] }, act: [attack("f3", { shadow: "300076", undefended: true }), answer("attach")], expect: [attachedTo("f3", FLINTHOOF), zone("dh1", "heroes")] },
  { line: "300076:A:2", name: "shadow, discard: the defending character is discarded after the attack resolves", layout: { ...MOUNT1, staging: [STEEDS], deck: ["f0"] }, act: [attack("f3", { shadow: "300076" }), answer("discard")], expect: [zone("dh1", "discard"), attachedTo(FLINTHOOF, "dh2")] },
  { line: "300078:A:3", name: "shadow: Bridle-biter is put into play engaged with the defender and is dealt a shadow card", layout: { deck: ["f0", "f0", "f0"] }, act: attack("f3", { shadow: "300078", undefended: true }), expect: [zone("300078", "engaged"), deckCount(2)] },
  // Spoiled Pasture: loss of control.
  // Thirst for Horse Blood, Overburdened.
  { line: "300083:A:1", name: "with no Mount any player controls the card gains surge", layout: { deck: ["f0"] }, act: reveal("300083"), expect: [zone("f0", "staging")] },
  { line: "300083:A:1", name: "a player with a Mount and no enemy to attach it to reveals an encounter card with no question and the card gains no surge", layout: { ...MOUNT1, deck: ["f0", "f3"] }, act: reveal("300083"), expect: [zone("f0", "staging"), zone("f3", "encounterDeck")] },
  { line: "300083:A:1", name: "a player with a Mount may choose to reveal an encounter card instead of attaching it", layout: { ...MOUNT1, staging: ["f0"], deck: ["f3", "f3"] }, act: [reveal("300083"), answer("reveal")], expect: [count("f3", "staging", 1), count("f3", "encounterDeck", 1), exhausted(FLINTHOOF, false)] },
  { line: "300083:A:1", name: "the player may attach a Mount to the enemy with the highest engagement cost and no attachment instead", layout: { ...MOUNT1, staging: ["300044", "f0"], deck: ["f3"] }, act: [reveal("300083"), answer("attach")], expect: [attachedTo("f0", FLINTHOOF), zone("f3", "encounterDeck")] },
  { line: "300084:A:1", name: "3 attachments (a Mount counts): one that is no objective is discarded and the card does not gain surge", layout: { ...MOUNT1, attached: [{ code: "attachment", to: "dh1" }, { code: "attachment", to: "dh2" }], deck: ["f0"] }, act: reveal("300084"), expect: [count("attachment", "discard", 1), zone(FLINTHOOF, "attached"), zone("f0", "encounterDeck")] },
  { line: "300084:A:1", name: "a player with 2 attachments discards none and the card gains surge", layout: { attached: [{ code: "attachment", to: "dh1" }, { code: "attachment", to: "dh2" }], deck: ["f0"] }, act: reveal("300084"), expect: [count("attachment", "discard", 0), zone("f0", "staging")] },
  { line: "300084:A:1", name: "with more than 5 attachments two are discarded", layout: { attached: [{ code: "attachment", to: "dh1" }, { code: "attachment", to: "dh1" }, { code: "attachment", to: "dh1" }, { code: "attachment", to: "dh2" }, { code: "attachment", to: "dh2" }, { code: "attachment", to: "dh2" }], deck: ["f0"] }, act: reveal("300084"), expect: [count("attachment", "discard", 2), zone("f0", "encounterDeck")] },
  { line: "300084:A:1", name: "a player whose attachments are all Mounts discards none (if able) and the card gains surge", layout: { claimed: [{ code: FLINTHOOF, by: "dh1" }, { code: BRIGHTMANE, by: "dh1" }, { code: FELAROF, by: "dh2" }], deck: ["f0"] }, act: reveal("300084"), expect: [zone(FLINTHOOF, "attached"), zone(BRIGHTMANE, "attached"), zone(FELAROF, "attached"), zone("f0", "staging")] },
  { line: "300084:A:2", name: "shadow: the defending player discards 1 random card from hand", layout: { hand: ["filler", "filler", "filler"], deck: ["f0"] }, act: attack("f3", { shadow: "300084", undefended: true }), expect: [handCount(2)] },
  // Orc-host enemies and treacheries.
  { line: "300042:A:2", name: "when Servant of the Eye attacks the engaged player raises threat by 1", layout: { threat: [30, 30] }, act: attack("300042", { undefended: true }), expect: [threat(31)] },
  { line: "300042:A:3", name: "shadow: the defending player raises threat by 2", layout: { threat: [30, 30], deck: ["f0"] }, act: attack("f3", { shadow: "300042", undefended: true }), expect: [threat(32)] },
  { line: "300044:A:1", name: "when it deals damage to a character, the engaged player may discard an attachment of that character", layout: { attached: [{ code: "attachment", to: "dh1" }], threat: [30, 30] }, act: [attack("300044", { undefended: true }), answer("discard")], expect: [zone("attachment", "discard"), threat(30)] },
  { line: "300044:A:1", name: "or raise threat by 1 and keep the attachment", layout: { attached: [{ code: "attachment", to: "dh1" }], threat: [30, 30] }, act: [attack("300044", { undefended: true }), answer("raiseThreat")], expect: [zone("attachment", "play"), threat(31)] },
  { line: "300044:A:1", name: "with no attachment on the character the threat is raised with no question", layout: { threat: [30, 30] }, act: attack("300044", { undefended: true }), expect: [threat(31)] },
  { line: "300044:A:1", name: "a Mount is an objective and is never discarded: only the threat option is open", layout: { ...MOUNT1, threat: [30, 30] }, act: attack("300044", { undefended: true }), expect: [threat(31), zone(FLINTHOOF, "attached")] },
  { line: "300044:A:2", name: "shadow: the defending player discards an attachment he controls", layout: { attached: [{ code: "attachment", to: "dh2" }], threat: [30, 30], deck: ["f0"] }, act: [attack("f3", { shadow: "300044", undefended: true }), answer("discard")], expect: [zone("attachment", "discard"), threat(30)] },
  { line: "300044:A:2", name: "shadow: or raises threat by 3", layout: { attached: [{ code: "attachment", to: "dh2" }], threat: [30, 30], deck: ["f0"] }, act: [attack("f3", { shadow: "300044", undefended: true }), answer("raiseThreat")], expect: [zone("attachment", "play"), threat(33)] },
  { line: "300044:A:2", name: "shadow: with only a Mount the threat is raised by 3 and the Mount stays", layout: { ...MOUNT1, threat: [30, 30], deck: ["f0"] }, act: attack("f3", { shadow: "300044", undefended: true }), expect: [threat(33), zone(FLINTHOOF, "attached")] },
  { line: "300045:A:3", name: "When Revealed: it attaches to the non-unique Orc enemy with the highest engagement cost", layout: { staging: ["300043", "300044"], deck: ["f0"] }, act: reveal("300045"), expect: [attachedTo("300045", "300043")] },
  { line: "300045:A:3", name: "a unique Orc enemy (Thruk, 50) is left out", layout: { staging: [THRUK, "300044"], deck: ["f0"] }, act: reveal("300045"), expect: [attachedTo("300045", "300044")] },
  { line: "300045:A:3", name: "an enemy that is no Orc is left out", layout: { staging: ["f0", "300044"], deck: ["f3"] }, act: reveal("300045"), expect: [attachedTo("300045", "300044")] },
  { line: "300045:A:3", name: "the first player chooses among enemies that tie for the highest engagement cost (40)", layout: { staging: ["300043", "300079"], deck: ["f0"] }, act: [reveal("300045"), answer("300079")], expect: [attachedTo("300045", "300079")] },
  { line: "300045:A:3", name: "an enemy engaged with a player counts too", layout: { engaged: ["300043"], staging: ["300044"], deck: ["f0"] }, act: reveal("300045"), expect: [attachedTo("300045", "300043")] },
  { line: "300045:A:2", name: "attached to an enemy, at the end of the round each player raises threat by 1 for each Orc enemy in play (two Orcs: +2, and the refresh +1)", layout: { phase: "Combat", staging: ["300043", "300044"], attached: [{ code: "300045", to: "300043", encounter: true }], threat: [30, 30] }, act: endRound, expect: [threat(33)] },
  { line: "300045:A:2", name: "two players: each raises threat by the number of Orc enemies", layout: { phase: "Combat", seats: 2, staging: ["300043", "300044", "f0"], attached: [{ code: "300045", to: "300043", encounter: true }], threat: [30, 30] }, act: endRound, expect: [threat(33, 0), threat(33, 1)] },
  { line: "300046:A:1", name: "a player not engaged with an enemy searches the encounter deck for an enemy and puts it into play engaged with him", layout: { deck: ["treachery", "f3", "f0"] }, act: [reveal("300046"), answer("f3")], expect: [zone("f3", "engaged"), zone("f0", "encounterDeck")] },
  { line: "300046:A:1", name: "the discard pile is searched too", layout: { deck: [], discard: ["f3"] }, act: reveal("300046"), expect: [zone("f3", "engaged")] },
  { line: "300046:A:1", name: "two players: only the player with no engaged enemy gets one", layout: { seats: 2, engaged: ["f0"], deck: ["f3"] }, act: reveal("300046"), expect: [count("f3", "engaged", 1), count("f0", "engaged", 1)] },
  { line: "300046:A:2", name: "while it is in play a shadow card with no shadow effect raises the defending player's threat by 1", layout: { staging: ["300046"], threat: [30, 30], deck: ["f0"] }, act: attack("f3", { undefended: true }), expect: [threat(31)] },
  // Stolen Steeds, the end of the round.
  { line: "300071:A:2", name: "at the end of the round 1 progress is added to the main quest for each Mount the players control (two), and the refresh raises threat by 1", layout: { phase: "Combat", claimed: [{ code: FLINTHOOF, by: "dh1" }, { code: BRIGHTMANE, by: "dh1" }], staging: [STEEDS], threat: [30, 30] }, act: endRound, expect: [progressOn("300091", 2), threat(31)] },
  { line: "300071:A:2", name: "then each player raises threat by 1 for each Mount no player controls (a guarded one)", layout: { phase: "Combat", ...MOUNT1, staging: [STEEDS, BRIGHTMANE], attached: [{ code: "f3", to: BRIGHTMANE, guard: true }], threat: [30, 30] }, act: endRound, expect: [progressOn("300091", 1), threat(32)] },
  { line: "300071:A:2", name: "two players: each raises threat by 1 for the one Mount no player controls", layout: { phase: "Combat", seats: 2, claimed: [{ code: FLINTHOOF, by: "dh3" }], staging: [STEEDS, BRIGHTMANE], attached: [{ code: "f3", to: BRIGHTMANE, guard: true }], threat: [30, 30] }, act: endRound, expect: [threat(32, 0), threat(32, 1), progressOn("300091", 1)] },
  { line: "300071:A:2", name: "the progress goes on the active location first and the excess on the quest card", layout: { phase: "Combat", claimed: [{ code: FLINTHOOF, by: "dh1" }, { code: BRIGHTMANE, by: "dh1" }, { code: FELAROF, by: "dh2" }], staging: [STEEDS], active: "place" }, act: endRound, expect: [zone("place", "encounterDiscard"), progressOn("300091", 1)] },
  { line: "300071:A:2", name: "with an active location that takes all the progress the quest card gets none", layout: { phase: "Combat", claimed: [{ code: FLINTHOOF, by: "dh1" }], staging: [STEEDS], active: { code: "place" } }, act: endRound, expect: [progressOn("300091", 0), progressOn("place", 1)] },
  // Quest cards.
  { line: "300091:A:1", name: "Setup: the objectives in the staging area are guarded by the first enemy and the first location discarded", layout: { ...G, stage: "300091", side: "A", staging: [FLINTHOOF, BRIGHTMANE], deck: ["f0", "place"] }, act: resolve("300091", "setup"), expect: [attachedTo("f0", FLINTHOOF), attachedTo("place", BRIGHTMANE)] },
  { line: "300091:A:1", name: "Setup, two players: the other player discards until a location or enemy is discarded and adds it to the staging area", layout: { ...G, seats: 2, stage: "300091", side: "A", staging: [FLINTHOOF, BRIGHTMANE], deck: ["f0", "f0", "place"] }, act: resolve("300091", "setup"), expect: [attachedTo("place", BRIGHTMANE), count("f0", "staging", 2)] },
  { line: "300091:B:1", name: "with 1 Mount a stage that holds its quest points is not defeated and keeps the progress", layout: { ...G, stage: "300091", side: "B", progress: 2, ...MOUNT1, staging: [STEEDS] }, act: quest("success"), expect: [zone("300091", "questStage"), progressOn("300091", 6)] },
  { line: "300092:A:1", name: "When Revealed: Thruk is added to the staging area guarding Felaróf", layout: { ...G, stage: "300092", side: "A", setAside: [THRUK, FELAROF] }, act: resolve("300092", "whenRevealed"), expect: [zone(THRUK, "staging"), zone(FELAROF, "staging"), attachedTo(THRUK, FELAROF)] },
  { line: "300092:A:1", name: "the discard pile is shuffled into the encounter deck", layout: { ...G, stage: "300092", side: "A", setAside: [THRUK, FELAROF], discard: ["f0"], deck: ["f3"] }, act: resolve("300092", "whenRevealed"), expect: [zone("f0", "encounterDeck"), zone("f3", "encounterDeck")] },
  { line: "300092:A:1", name: "two players: the other player discards until an enemy and puts it into play engaged with him; the first player gets none", layout: { ...G, seats: 2, stage: "300092", side: "A", setAside: [THRUK, FELAROF], discard: ["f3", "f3"] }, act: resolve("300092", "whenRevealed"), expect: [count("f3", "engaged", 1), count("f3", "encounterDeck", 1)] },
  { line: "300092:A:1", name: "one player: no enemy is put into play", layout: { ...G, stage: "300092", side: "A", setAside: [THRUK, FELAROF], discard: ["f3", "f3"] }, act: resolve("300092", "whenRevealed"), expect: [count("f3", "engaged", 0), count("f3", "encounterDeck", 2)] },
  { line: "300092:B:1", name: "with 3 progress on the stage Thruk cannot take damage", layout: { ...G, stage: "300092", side: "B", progress: 3, engaged: [THRUK] }, act: [], expect: [flag(THRUK, "cannotTakeDamage", true)] },
  { line: "300092:B:2", name: "with 2 Mounts the stage that reaches its 8 quest points (9 progress) is not defeated", layout: { ...G, stage: "300092", side: "B", progress: 4, claimed: [{ code: FLINTHOOF, by: "dh1" }, { code: BRIGHTMANE, by: "dh1" }], staging: [STEEDS], engaged: ["f3"] }, act: quest("success"), expect: [zone("300092", "questStage"), progressOn("300092", 9)] },
  { line: "300093:A:1", name: "When Revealed: Thruk from the victory display joins the staging area; the first player gets Orc Battalion and chooses one other Orc-host enemy", layout: { ...G, stage: "300093", side: "A", victory: [THRUK], setAside: ["300041", "300042", "300043", "300044"], discard: ["f0"] }, act: [resolve("300093", "whenRevealed"), answer("300043")], expect: [zone(THRUK, "engaged"), zone("300041", "engaged"), zone("300043", "engaged"), zone("300042", "setAside"), zone("f0", "encounterDeck")] },
  { line: "300093:A:1", name: "two players: the other player chooses two of the other enemies", layout: { ...G, seats: 2, stage: "300093", side: "A", setAside: ["300041", "300042", "300043", "300044"] }, act: [resolve("300093", "whenRevealed"), answer("300042"), answer("300043")], expect: [zone("300041", "engaged"), zone("300042", "engaged"), zone("300043", "engaged"), zone("300044", "engaged")] },
  { line: "300093:B:1", name: "no card is revealed in the staging step", layout: { ...G, stage: "300093", side: "B", phase: "Quest", engaged: ["f3"], deck: ["f0", "f0"] }, act: quest("success"), expect: [deckCount(2)] },
  { line: "300093:B:1", name: "an empty encounter deck is refilled from the discard pile", layout: { ...G, stage: "300093", side: "B", phase: "Quest", engaged: ["f3"], deck: [], discard: ["f0", "f3"] }, act: quest("success"), expect: [deckCount(2)] },
  { line: "300093:B:2", name: "Forced: an enemy that attacks is dealt an additional shadow card (2 cards leave the deck)", layout: { ...G, stage: "300093", side: "B", deck: ["f0", "f0", "f0"] }, act: attack("f3", { undefended: true }), expect: [deckCount(1)] },
  { line: "300093:B:3", name: "a Mount attached to an enemy loses the game", layout: { ...G, stage: "300093", side: "B", staging: [FLINTHOOF], attached: [{ code: "f3", to: FLINTHOOF, guard: true }] }, act: endPhase, expect: [lost] },
  { line: "300093:B:3", name: "with no enemy in play the players win the game", layout: { ...G, stage: "300093", side: "B", setAside: ["300041"] }, act: endPhase, expect: [won] },
  { line: "300076:A:2", name: "shadow, discard: a defending ally is discarded too (the second hero defends)", layout: { ...MOUNT1, deck: ["f0"] }, act: [attack("f3", { shadow: "300076" }), defend("dh2"), answer("discard")], expect: [zone("dh2", "discard"), zone("dh1", "heroes")] },
  { line: "300080:A:1", name: "Threat 6 with two Mounts the players control", layout: { claimed: [{ code: FLINTHOOF, by: "dh1" }, { code: BRIGHTMANE, by: "dh1" }], staging: ["300080"] }, act: [], expect: [stagingThreat(6)] },
  { line: "300084:A:1", name: "exactly 5 attachments is not more than 5: only one is discarded", layout: { attached: [{ code: "attachment", to: "dh1" }, { code: "attachment", to: "dh1" }, { code: "attachment", to: "dh1" }, { code: "attachment", to: "dh2" }, { code: "attachment", to: "dh2" }], deck: ["f0"] }, act: reveal("300084"), expect: [count("attachment", "discard", 1), zone("f0", "encounterDeck")] },
  { line: "300084:A:1", name: "two players: only the player with more than 2 attachments discards one, and the card gains no surge", layout: { seats: 2, attached: [{ code: "attachment", to: "dh1" }, { code: "attachment", to: "dh1" }, { code: "attachment", to: "dh1" }, { code: "attachment", to: "dh3" }], deck: ["f0"] }, act: reveal("300084"), expect: [count("attachment", "discard", 1), zone("f0", "encounterDeck")] },
];
cardSpecs(SID, rows);

// False cases: a row that holds with the line's records and also without them (the condition is false, so the record does nothing), so it is not a card-spec row.
const holdingRows: Row[] = [
  { line: "300072:A:4", name: "outside the combat phase the action is not offered", layout: { ...MOUNT1, phase: "Quest", engaged: ["f3"] }, act: [], expect: [offers("Trigger", FLINTHOOF, false)] },
  { line: "300072:A:4", name: "a Flinthoof that a guard holds is controlled by no player: its action is not offered", layout: { phase: "Combat", staging: [FLINTHOOF], attached: [{ code: "f0", to: FLINTHOOF, guard: true }], engaged: ["f3"] }, act: [], expect: [offers("Trigger", FLINTHOOF, false)] },
  { line: "300073:A:4", name: "outside the quest phase the action is not offered", layout: { claimed: [{ code: BRIGHTMANE, by: "dh1" }], phase: "Combat", engaged: ["f3"], deck: ["place"] }, act: [], expect: [offers("Trigger", BRIGHTMANE, false)] },
  { line: "300074:A:3", name: "with no facedown shadow card in play the action has no target and is not offered", layout: { phase: "Combat", claimed: [{ code: FELAROF, by: "dh1" }], engaged: ["f3"] }, act: [], expect: [offers("Trigger", FELAROF, false)] },
  { line: "300091:B:1", name: "with 2 Mounts the stage is defeated", layout: { ...G, stage: "300091", side: "B", progress: 2, claimed: [{ code: FLINTHOOF, by: "dh1" }, { code: BRIGHTMANE, by: "dh1" }], staging: [STEEDS], engaged: ["f3"] }, act: quest("success"), expect: [zone("300092", "questStage")] },
  { line: "300091:B:1", name: "the stage that holds 6 progress is defeated at once when the second Mount is claimed", layout: { ...G, stage: "300091", side: "B", progress: 6, ...MOUNT1, staging: [STEEDS, BRIGHTMANE], engaged: ["f3"] }, act: [endPhase, answer("dh2")], expect: [zone("300092", "questStage")] },
  { line: "300092:B:2", name: "with 3 Mounts the stage is defeated", layout: { ...G, stage: "300092", side: "B", progress: 4, claimed: [{ code: FLINTHOOF, by: "dh1" }, { code: BRIGHTMANE, by: "dh1" }, { code: FELAROF, by: "dh2" }], staging: [STEEDS], engaged: ["f3"] }, act: quest("success"), expect: [zone("300093", "questStage")] },
  { line: "300046:A:2", name: "a shadow card with a shadow effect does not gain it", layout: { staging: ["300046"], threat: [30, 30], deck: ["f0"] }, act: attack("f3", { shadow: "300042", undefended: true }), expect: [threat(32)] },
  { line: "300076:A:2", name: "shadow: with no Mount the player controls nothing is attached and nobody is discarded", layout: { deck: ["f0"] }, act: attack("f3", { shadow: "300076" }), expect: [zone("dh1", "heroes")] },
  { line: "300093:B:3", name: "an enemy in play stops the win (and a Mount on a hero loses nothing)", layout: { ...G, stage: "300093", side: "B", ...MOUNT1, engaged: ["f3"] }, act: [], expect: [notWon, notLost] },
  { line: "300092:B:1", name: "with 4 progress on the stage Thruk can take damage", layout: { ...G, stage: "300092", side: "B", progress: 4, engaged: [THRUK] }, act: [], expect: [flag(THRUK, "cannotTakeDamage", false)] },
  { line: "300093:A:1", name: "Thruk, not in the victory display, is not added", layout: { ...G, stage: "300093", side: "A", setAside: [THRUK, "300041", "300042", "300043", "300044"] }, act: [resolve("300093", "whenRevealed"), answer("300043")], expect: [zone(THRUK, "setAside")] },
  { line: "300026:A:1", name: "a location that is not vast keeps its quest points", layout: { staging: ["300026", "place"] }, act: [], expect: [stat("place", "questPoints", 2), flag("place", "immuneToPlayerCards", false)] },
  { line: "300080:A:3", name: "shadow: the Mount of the other player does not count", layout: { seats: 2, claimed: [{ code: FLINTHOOF, by: "dh3" }], threat: [30, 30], deck: ["f0"] }, act: attack("f3", { shadow: "300080", undefended: true }), expect: [threat(30, 0), threat(30, 1)] },
  { line: "300021:A:3", name: "shadow: with no active location the defending character takes no extra damage", layout: { deck: ["f0"] }, act: attack("f3", { shadow: "300021" }), expect: [damageOn("dh1", 0)] },
  { line: "300021:A:3", name: "shadow: with an active location that is not vast the defending character takes no extra damage", layout: { active: "place", deck: ["f0"] }, act: attack("f3", { shadow: "300021" }), expect: [damageOn("dh1", 0)] },
  { line: "300022:A:3", name: "shadow: with an active location that is not vast the attacker attacks once", layout: { active: "place", deck: ["f0", "f0"] }, act: attack("f3", { shadow: "300022", undefended: true }), expect: [damageOn("dh1", 1)] },
  { line: "300023:A:3", name: "shadow: with no vast active location the attachment stays", layout: { active: "place", attached: [{ code: "attachment", to: "dh1" }], deck: ["f0"] }, act: attack("f3", { shadow: "300023" }), expect: [zone("attachment", "play")] },
  { line: "300024:A:3", name: "shadow: with no active location the threat is not raised", layout: { threat: [30, 30], deck: ["f0"] }, act: attack("f3", { shadow: "300024", undefended: true }), expect: [threat(30)] },
  { line: "300025:A:2", name: "shadow: with no active location the defender can still ready", layout: { deck: ["f0"] }, act: attack("f3", { shadow: "300025" }), expect: [stat("dh1", "cannotReady", 0)] },
  { line: "300026:A:2", name: "a vast location already in the staging area: nothing is discarded", layout: { phase: "Quest", staging: ["300026", "300022"], deck: ["treachery", "f0", "300021"] }, act: endPhase, expect: [zone("300021", "encounterDeck"), zone("f0", "encounterDeck")] },
  { line: "300080:A:3", name: "shadow: with no Mount the threat is not raised", layout: { threat: [30, 30], deck: ["f0"] }, act: attack("f3", { shadow: "300080", undefended: true }), expect: [threat(30)] },
  { line: "300025:A:1", name: "a Mount that is already exhausted is not a ready one to exhaust, so the card gains surge", layout: { ...MOUNT1, exhaustedCards: [FLINTHOOF], deck: ["f0"] }, act: reveal("300025"), expect: [zone("f0", "staging")] },
];
for (const row of holdingRows) it(`${row.line} ${row.name ?? ""}`, () => expect(rowProblems(SID, row, EFFECTS)).toEqual([]));


// ---- Tests that need more than a spec row: the answers follow a settle step, a second seat, a window the row actions cannot hold, or a seat the row cannot read. ----
const tab = (effects: readonly Effect[], layout: Layout) => tableFromLayout(SID, layout, { effects });
type Table = ReturnType<typeof tab>;
const cardOf = (state: ScenarioState, code: string) => state.cards[idOf(state, code)]!;
const hostCode = (state: ScenarioState, code: string): string | undefined => {
  const host = cardOf(state, code).host;
  return host == null ? undefined : state.cards[host]?.code;
};
// The option of the open choice that is `want`, or the one whose card has the code `want`; the choice must be open.
function takeChoice(run: Run, t: Table, want: string): Run {
  const window = run.state.window;
  expect(window?.kind, `a choice is open to answer ${want}`).toBe("choose");
  if (window?.kind !== "choose") return run;
  const option = window.options.find((one) => one === want || run.state.cards[one]?.code === want);
  expect(option, `${want} is offered (${window.options.map((one) => run.state.cards[one]?.code ?? one).join(", ")})`).toBeDefined();
  if (option === undefined) return run;
  return send(run, { type: "Choose", optionId: option }, t.ctx);
}
const fightL = (effects: readonly Effect[], shadow: string, enemy: string, layout: Layout, options: FightOptions<LayoutTable> = {}) => fightEnemy<LayoutTable, Layout>((made) => tab(effects, made), shadow, enemy, layout, options);
const damaged = (state: ScenarioState, code: string, amount: number): ScenarioState => ({ ...state, cards: { ...state.cards, [idOf(state, code)]: { ...cardOf(state, code), damage: amount } } });
const optionCodes = (state: ScenarioState): string[] => (state.window?.kind === "choose" ? state.window.options.map((one) => state.cards[one]?.code ?? one) : []);
// The table is started, the one window it opens on is passed (the settle step that follows is where the Mounts are claimed), and the answers are given in order.
function passed(effects: readonly Effect[], layout: Layout, ...answers: string[]): { t: Table; run: Run } {
  const t = tab(effects, layout);
  let run = start(t.state);
  // Each seat passes the quest commit; the claim of a Mount is the settle step after the pass, and a choice it opens ends the loop.
  for (let guard = 0; guard < 6 && run.state.phase === "Quest" && run.state.window?.kind !== "choose" && !run.state.lost; guard += 1) run = send(run, { type: "Pass" }, t.ctx);
  for (const want of answers) run = takeChoice(run, t, want);
  return { t, run };
}

// The game goes on from `from` until `stop` holds: a choice takes the next answer (`picks`, an option or a card code; the first option when none is left), the hero of a defense is the first, and every other window is passed.
function playOn(t: Table, from: Run, stop: (state: ScenarioState) => boolean, ...picks: string[]): Run {
  let run = from;
  for (let guard = 0; guard < 200 && !stop(run.state) && !run.state.lost && !run.state.stageCleared; guard += 1) {
    const window = run.state.window;
    if (window?.kind === "choose") {
      const want = picks.shift();
      run = want === undefined ? send(run, { type: "Choose", optionId: window.options[0] ?? "" }, t.ctx) : takeChoice(run, t, want);
      continue;
    }
    if (window?.kind === "defense") {
      run = send(run, { type: "Undefended", heroId: run.state.seats[window.seat]?.heroes[0] ?? "" }, t.ctx);
      continue;
    }
    if (window?.kind === "chooseEnemy") {
      run = send(run, { type: "ChooseEnemy", enemyId: window.options[0] ?? "" }, t.ctx);
      continue;
    }
    const pass = legalIntents(run.state, t.ctx).find((intent) => intent.type === "Pass" || intent.type === "DeclineTravel" || intent.type === "DeclineEngage" || intent.type === "DeclineAttack");
    if (!pass) break;
    run = send(run, pass as PlayerIntent, t.ctx);
  }
  expect(picks, "every answer was asked for").toEqual([]);
  return run;
}
// A table with an engaged enemy stops at its attack in the combat phase: the end of the travel phase and the beginning of the combat phase have resolved by then, and the refresh phase has not.
const startOfCombat = (state: ScenarioState): boolean => state.phase === "Combat" && state.window?.kind !== "choose";
const endOfTravel = startOfCombat;
const dmg = (state: ScenarioState, code: string): number => cardOf(state, code).damage;
const threatOf = (state: ScenarioState, seat = 0): number | undefined => state.seats[seat]?.threat;
const exhaustedAllies = (state: ScenarioState): number => Object.values(state.cards).filter((card) => card.code === "ally" && card.exhausted).length;
// The travel phase of a table that holds the four Rohan locations one at a time: the players decline to travel (no active location) or travel to `to`, and the phase ends.
function travelPhase(effects: readonly Effect[], layout: Layout, to: string | null, ...picks: string[]): Run {
  const t = tab(effects, { phase: "Travel", engaged: ["f3"], ...layout });
  let run = start(t.state);
  if (to !== null) run = send(run, { type: "Travel", locationId: idOf(run.state, to) }, t.ctx);
  return playOn(t, run, endOfTravel, ...picks);
}

describe("300021 to 300024 Rohan locations, Forced at the end of the travel phase", () => {
  lineSpec("300021:A:2", "with no active location each player deals 1 damage to a character they control (two players: one hero each)", (effects) => { const run = travelPhase(effects, { seats: 2, staging: ["300021"] }, null, "dh2"); expect(dmg(run.state, "dh2")).toBe(1); expect(dmg(run.state, "dh1")).toBe(0); expect(dmg(run.state, "dh3")).toBe(1); });
  lineSpec("300021:A:2", "an active location that is not vast does not stop it", (effects) => { const run = travelPhase(effects, { staging: ["300021", "place"] }, "place", "dh1"); expect(dmg(run.state, "dh1")).toBe(1); });
  it("300021:A:2 with a vast active location nothing is dealt", () => { const run = travelPhase(EFFECTS, { staging: ["300021", "300022"] }, "300022", "dh1"); expect(dmg(run.state, "dh1")).toBe(0); expect(dmg(run.state, "dh2")).toBe(0); });
  lineSpec("300022:A:2", "with no active location each player exhausts an ally they control (two players)", (effects) => { const run = travelPhase(effects, { seats: 2, staging: ["300022"], play: ["ally", { code: "ally", seat: 1 }] }, null); expect(exhaustedAllies(run.state)).toBe(2); });
  it("300022:A:2 with no ally the Forced effect does nothing and with a vast active location it does not fire", () => { expect(exhaustedAllies(travelPhase(EFFECTS, { staging: ["300022"] }, null).state)).toBe(0); expect(exhaustedAllies(travelPhase(EFFECTS, { staging: ["300022", "300021"], play: ["ally"] }, "300021", "dh1").state)).toBe(0); });
  lineSpec("300023:A:2", "with no active location each player chooses and discards 1 card from hand (two players)", (effects) => { const run = travelPhase(effects, { seats: 2, staging: ["300023"], hand: ["filler", "filler"] }, null); expect(run.state.seats[0]?.hand.length).toBe(1); expect(run.state.seats[1]?.hand.length).toBe(1); });
  it("300023:A:2 with a vast active location no card is discarded, and with an empty hand nothing is", () => { expect(travelPhase(EFFECTS, { staging: ["300023", "300021"], hand: ["filler", "filler"] }, "300021", "dh1").state.seats[0]?.hand.length).toBe(2); expect(travelPhase(EFFECTS, { staging: ["300023"], hand: [] }, null).state.seats[0]?.hand.length).toBe(0); });
  lineSpec("300024:A:2", "with no active location each player raises threat by 1 (two players)", (effects) => { const run = travelPhase(effects, { seats: 2, staging: ["300024"], threat: [30, 30] }, null); expect(threatOf(run.state, 0)).toBe(31); expect(threatOf(run.state, 1)).toBe(31); });
  it("300024:A:2 with a vast active location the threat is not raised", () => { const run = travelPhase(EFFECTS, { staging: ["300024", "300021"], threat: [30, 30] }, "300021", "dh1"); expect(threatOf(run.state)).toBe(30); });
});

describe("300042 Servant of the Eye", () => {
  lineSpec("300042:A:2", "when it attacks the second player, only that player raises threat by 1", (effects) => { const fought = fightL(effects, "f0", "300042", { seats: 2, engaged: [{ code: "300042", seat: 1 }], threat: [30, 30] }, { undefended: true, defender: (made) => made.seat1Hero ?? "" }); expect(threatOf(fought.run.state, 1)).toBe(31); expect(threatOf(fought.run.state, 0)).toBe(30); });
});

describe("300043 Black Land Scouts", () => {
  const combatOf = (effects: readonly Effect[], layout: Layout, ...picks: string[]): Run => {
    const t = tab(effects, { phase: "Encounter", staging: ["300043"], engaged: ["f3"], ...layout });
    return playOn(t, start(t.state), startOfCombat, ...picks);
  };
  lineSpec("300043:A:1", "the first player (the second seat) chooses: raise each player's threat by 1", (effects) => { const t = tab(effects, { phase: "Encounter", seats: 2, firstPlayer: 1, staging: ["300043"], engaged: ["f3"], threat: [30, 30] }); let run = playOn(t, start(t.state), (state) => state.window?.kind === "choose"); expect(run.state.window?.kind === "choose" ? run.state.window.seat : -1).toBe(1); run = playOn(t, run, startOfCombat, "raiseThreat"); expect(threatOf(run.state, 0)).toBe(31); expect(threatOf(run.state, 1)).toBe(31); });
  lineSpec("300043:A:1", "or 4 damage are assigned one at a time among the characters in play, those of any player", (effects) => { const run = combatOf(effects, { seats: 2, threat: [30, 30] }, "dealDamage", "dh1", "dh1", "dh2", "dh3"); expect([dmg(run.state, "dh1"), dmg(run.state, "dh2"), dmg(run.state, "dh3")]).toEqual([2, 1, 1]); expect(threatOf(run.state)).toBe(30); });
  lineSpec("300043:A:2", "shadow: the defending player assigns 2 damage among the characters he controls", (effects) => { const done = fightL(effects, "300043", "f3", { seats: 2 }, { undefended: true, pick: (state) => (state.window?.kind === "choose" ? (state.window.options.find((one) => state.cards[one]?.code === "dh2") ?? state.window.options[0] ?? "") : "") }); expect(dmg(done.run.state, "dh2")).toBe(2); expect(dmg(done.run.state, "dh3")).toBe(0); });
});

// The players' attack on its real moment: the table opens on the attacks of the players, `attackers` declare an attack on `target`, and the phase is played to its end.
function playersAttack(effects: readonly Effect[], layout: Layout, target: string, attackers: readonly string[]): ScenarioState {
  const t = tab(effects, { phase: "PlayerAttacks", ...layout });
  const run = start(t.state);
  const declared = send(run, { type: "DeclareAttackers", enemyId: idOf(run.state, target), attackerIds: attackers.map((code) => idOf(run.state, code)) }, t.ctx);
  return playOn(t, declared, (state) => state.phase !== "Combat").state;
}
// A card is revealed from the top of the encounter deck by the first player, the answers are given, and the rest is resolved.
function revealed(effects: readonly Effect[], layout: Layout, code: string, ...picks: string[]): { t: Table; run: Run } {
  const t = tab(effects, layout);
  const steps: EngineStep[] = [];
  let run: Run = { state: revealFromTop(t.state, t.ctx, code, steps).state, steps };
  for (const want of picks) run = takeChoice(run, t, want);
  return { t, run: finish(run, t.ctx) };
}

describe("300041 Orc Battalion", () => {
  lineSpec("300041:A:1", "it takes no combat damage while it is attacked by fewer than 3 characters (two heroes of 4 attack against defense 3)", (effects) => { const state = playersAttack(effects, { engaged: ["300041"], play: ["ally"] }, "300041", ["dh1", "dh2"]); expect(dmg(state, "300041")).toBe(0); });
  lineSpec("300041:A:1", "an attacker destroyed by the Forced effect no longer counts: three attackers, one destroyed, no damage", (effects) => { const state = playersAttack(effects, { engaged: ["300041"], play: [{ code: "ally", damage: 1 }] }, "300041", ["dh1", "dh2", "ally"]); expect(cardOf(state, "ally").zone).toBe("discard"); expect(dmg(state, "300041")).toBe(0); });
  it("300041:A:1 three characters attack it: it takes the damage (attack 5 against defense 3)", () => { const state = playersAttack(EFFECTS, { engaged: ["300041"], play: ["ally"] }, "300041", ["dh1", "dh2", "ally"]); expect(dmg(state, "300041")).toBe(2); });
  lineSpec("300041:A:2", "after each character is declared as an attacker against it, that character takes 1 damage", (effects) => { const state = playersAttack(effects, { engaged: ["300041"], play: ["ally"] }, "300041", ["dh1", "dh2", "ally"]); expect([dmg(state, "dh1"), dmg(state, "dh2"), dmg(state, "ally")]).toEqual([1, 1, 1]); });
  it("300041:A:2 attackers of another enemy take no damage", () => { const state = playersAttack(EFFECTS, { engaged: ["300041", "f0"] }, "f0", ["dh1", "dh2"]); expect([dmg(state, "dh1"), dmg(state, "dh2")]).toEqual([0, 0]); });
});

describe("300092 Thruk", () => {
  const thruk = (effects: readonly Effect[], progress: number): ScenarioState => playersAttack(effects, { ...G, stage: "300092", side: "B", progress, engaged: [THRUK], play: ["ally"] }, THRUK, ["dh1", "dh2", "ally"]);
  lineSpec("300092:B:1", "with 3 progress tokens on the stage Thruk takes no damage from an attack that would deal 1", (effects) => {
    expect(dmg(thruk(effects, 3), THRUK)).toBe(0);
  });
  it("300092:B:1 with 4 progress tokens on the stage Thruk takes the damage", () => {
    expect(dmg(thruk(EFFECTS, 4), THRUK)).toBe(1);
  });
});

describe("300078 Bridle-biter", () => {
  lineSpec("300078:A:2", "When Revealed: it engages the player who controls the most Mounts (the second player)", (effects) => { const { run } = revealed(effects, { seats: 2, claimed: [{ code: FLINTHOOF, by: "dh3" }] }, "300078"); expect(run.state.seats[1]?.engaged).toContain(idOf(run.state, "300078")); });
  lineSpec("300078:A:2", "when the players tie the first player (the second seat) chooses among them", (effects) => { const t = tab(effects, { seats: 2, firstPlayer: 1 }); const steps: EngineStep[] = []; const run: Run = { state: revealFromTop(t.state, t.ctx, "300078", steps).state, steps }; expect(run.state.window?.kind).toBe("choose"); expect(run.state.window?.kind === "choose" ? run.state.window.seat : -1).toBe(1); });
  lineSpec("300078:A:2", "a player who controls one Mount is not tied with a player who controls none: no question", (effects) => { const { run } = revealed(effects, { seats: 2, claimed: [{ code: FLINTHOOF, by: "dh1" }] }, "300078"); expect(run.state.seats[0]?.engaged).toContain(idOf(run.state, "300078")); });
});

describe("300079 Pommel-pouncer", () => {
  lineSpec("300079:A:1", "in the staging area it takes the Mount that a player would claim, as its guarded objective, and only one even when two are loose", (effects) => { const { run } = passed(effects, { staging: [STEEDS, "300079", FLINTHOOF, BRIGHTMANE] }, "dh1"); const heldByPouncer = [FLINTHOOF, BRIGHTMANE].filter((code) => hostCode(run.state, "300079") === code); expect(heldByPouncer.length).toBe(1); const claimed = [FLINTHOOF, BRIGHTMANE].filter((code) => cardOf(run.state, code).claimed === true); expect(claimed.length).toBe(1); });
  it("300079:A:1 with a Mount already attached it takes no second Mount", () => { const { run } = passed(EFFECTS, { staging: [STEEDS, FLINTHOOF], attached: [{ code: "300079", to: FLINTHOOF, guard: true }], claimed: [{ code: BRIGHTMANE, by: "dh1" }] }); expect(hostCode(run.state, "300079")).toBe(FLINTHOOF); expect(cardOf(run.state, BRIGHTMANE).claimed).toBe(true); });
  it("300079:A:1 a Pommel-pouncer that is engaged (not in the staging area) takes no Mount: the first player claims it", () => { const { run } = passed(EFFECTS, { staging: [STEEDS, FLINTHOOF], engaged: ["300079"] }, "dh1"); expect(hostCode(run.state, FLINTHOOF)).toBe("dh1"); });
  lineSpec("300079:A:1", "a Mount freed when its host leaves play is taken by the Pommel-pouncer in the staging area", (effects) => { const fought = fightL(effects, "f0", "f3", { ...MOUNT1, staging: [STEEDS, "300079"] }, { undefended: true, tweak: (state) => damaged(state, "dh1", 5) }); expect(hostCode(fought.run.state, "300079")).toBe(FLINTHOOF); expect(cardOf(fought.run.state, FLINTHOOF).claimed).not.toBe(true); });
});

describe("300081 and 300082 camps", () => {
  const targetCodes = (effects: readonly Effect[], layout: Layout): { codes: string[]; declines: boolean } => {
    const t = tab(effects, { phase: "Travel", ...layout });
    const state = start(t.state).state;
    return { codes: legalTargets(state, { type: "Travel" }, t.ctx).map((id) => state.cards[id]?.code ?? id), declines: legalIntents(state, t.ctx).some((intent) => intent.type === "DeclineTravel") };
  };
  for (const camp of ["300081", "300082"]) {
    lineSpec(`${camp}:A:1`, "the players must travel to a non-vast location: a vast one is no target and the players may not decline", (effects) => { const { codes, declines } = targetCodes(effects, { staging: [camp, "300021", "place"] }); expect(codes.sort()).toEqual([camp, "place"].sort()); expect(declines).toBe(false); });
  }
  it("300081:A:1 without the camp in play the players may travel to a vast location or decline", () => { const { codes, declines } = targetCodes(EFFECTS, { staging: ["300021", "place"] }); expect(codes.sort()).toEqual(["300021", "place"]); expect(declines).toBe(true); });
  const explored = (effects: readonly Effect[], camp: string, layout: Layout, ...picks: string[]): ScenarioState => {
    const t = tab(effects, { ...G, stage: "300091", side: "B", phase: "Quest", ...layout });
    const committed = send(start(t.state), { type: "Commit", cardIds: [t.hero, t.hero2] }, t.ctx);
    return playOn(t, send(committed, { type: "Pass" }, t.ctx), (state) => state.phase !== "Quest", ...picks).state;
  };
  lineSpec("300081:A:2", "after it leaves play explored with fewer than 1 enemies in play, cards are discarded until an enemy is discarded and it is added to the staging area", (effects) => { const state = explored(effects, "300081", { active: "300081", deck: ["treachery", "treachery", "f0", "f3"] }); expect(cardOf(state, "f0").zone).toBe("staging"); expect(cardOf(state, "f3").zone).toBe("encounterDeck"); });
  it("300081:A:2 with an enemy in play it does nothing", () => { const state = explored(EFFECTS, "300081", { active: "300081", engaged: ["f3"], deck: ["treachery", "treachery", "f0"] }); expect(cardOf(state, "f0").zone).toBe("encounterDeck"); });
  lineSpec("300081:A:2", "two players: one enemy in play is fewer than 1 Per Player (2), so one is added", (effects) => { const state = explored(effects, "300081", { seats: 2, active: "300081", engaged: ["f3"], deck: ["treachery", "treachery", "treachery", "f0"] }); expect(cardOf(state, "f0").zone).toBe("staging"); });
  lineSpec("300082:A:2", "after it leaves play explored with no location in play, cards are discarded until a location is discarded and added to the staging area", (effects) => { const state = explored(effects, "300082", { active: { code: "300082", progress: 1 }, engaged: ["f3"], deck: ["treachery", "f0", "place", "f3"] }); expect(cardOf(state, "place").zone).toBe("staging"); expect(cardOf(state, "f0").zone).toBe("encounterDiscard"); });
  it("300082:A:2 with another location in play it does nothing", () => { const state = explored(EFFECTS, "300082", { active: { code: "300082", progress: 1 }, staging: ["place"], engaged: ["f3"], deck: ["treachery", "f0", "place"] }); expect(count0(state, "place", "staging")).toBe(1); });
});
const count0 = (state: ScenarioState, code: string, zoneName: string): number => Object.values(state.cards).filter((card) => card.code === code && card.zone === zoneName).length;

describe("300083 Thirst for Horse Blood, two players", () => {
  lineSpec("300083:A:1", "only the player who controls a Mount chooses (the second seat), and no card gains surge when any player controls one", (effects) => { const t = tab(effects, { seats: 2, claimed: [{ code: FLINTHOOF, by: "dh3" }], staging: ["f0"], deck: ["f3", "f3"] }); const run: Run = { state: revealFromTop(t.state, t.ctx, "300083", []).state, steps: [] }; expect(run.state.window?.kind === "choose" ? run.state.window.seat : -1).toBe(1); const done = finish(takeChoice(run, t, "reveal"), t.ctx); expect(count0(done.state, "f3", "staging")).toBe(1); expect(count0(done.state, "f3", "encounterDeck")).toBe(1); });
});

describe("300072 to 300074 Mounts count as attachments", () => {
  for (const mount of [FLINTHOOF, BRIGHTMANE, FELAROF]) {
    lineSpec(`${mount}:A:1`, "a Mount on a hero counts as an attachment: with two others, Overburdened discards one that is no objective", (effects) => { const { run } = revealed(effects, { claimed: [{ code: mount, by: "dh1" }], attached: [{ code: "attachment", to: "dh1" }, { code: "attachment", to: "dh2" }], deck: ["f0"] }, "300084"); expect(count0(run.state, "attachment", "discard")).toBe(1); });
  }
});

describe("Vast (alep.vast): the keyword's Travel cost and Response", () => {
  const rowHolds = (row: Row) => expect(rowProblems(SID, row, EFFECTS)).toEqual([]);
  it("300022:A:1 Travel: each player exhausts a Mount attachment or a hero they control", () => { const run = travelPhase(EFFECTS, { seats: 2, ...MOUNT1, staging: ["300022"] }, "300022", FLINTHOOF); expect(cardOf(run.state, FLINTHOOF).exhausted).toBe(true); expect(cardOf(run.state, "dh1").exhausted).toBe(false); expect(cardOf(run.state, "dh3").exhausted).toBe(true); });
  it("300022:A:1 Travel: the players travel to the vast location when each pays (the Mount is exhausted)", () => {
    rowHolds({ line: "300022:A:1", layout: { phase: "Travel", ...MOUNT1, staging: ["300022"], engaged: ["f3"] }, act: [travel("300022"), answer(FLINTHOOF)], expect: [exhausted(FLINTHOOF), zone("300022", "activeLocation")] });
  });
  it("300022:A:1 Travel: a player who has no ready Mount attachment and no ready hero cannot pay, so the vast location is no target", () => { const t = tab(EFFECTS, { phase: "Travel", staging: ["300022", "place"], exhaustedCards: ["dh1", "dh2"] }); const state = start(t.state).state; expect(legalTargets(state, { type: "Travel" }, t.ctx).map((id) => state.cards[id]?.code)).toEqual(["place"]); });
  it("300022:A:1 Response: after progress from questing is placed on a vast location, 1 more is placed for each Mount (one)", () => {
    rowHolds({ line: "300022:A:1", layout: { ...G, stage: "300091", side: "B", active: "300022", ...MOUNT1 }, act: [quest("success"), answer("place")], expect: [progressOn("300022", 5)] });
  });
  it("300022:A:1 Response: the player may decline", () => {
    rowHolds({ line: "300022:A:1", layout: { ...G, stage: "300091", side: "B", active: "300022", ...MOUNT1 }, act: [quest("success"), answer("decline")], expect: [progressOn("300022", 4)] });
  });
  it("300022:A:1 Response: with no Mount there is nothing to place", () => {
    rowHolds({ line: "300022:A:1", layout: { ...G, stage: "300091", side: "B", active: "300022" }, act: quest("success"), expect: [progressOn("300022", 4)] });
  });
});

describe("300071 Stolen Steeds", () => {
  lineSpec("300071:A:1", "a Mount in the staging area is claimed by the first player for a hero of his choice", (effects) => { const { run } = passed(effects, { staging: [STEEDS, FLINTHOOF] }, "dh2"); expect(hostCode(run.state, FLINTHOOF)).toBe("dh2"); expect(cardOf(run.state, FLINTHOOF).claimed).toBe(true); });
  lineSpec("300071:A:1", "with two players the first player (the second seat) claims, onto his own hero, with no question", (effects) => { const { run } = passed(effects, { seats: 2, firstPlayer: 1, staging: [STEEDS, FLINTHOOF] }); expect(hostCode(run.state, FLINTHOOF)).toBe("dh3"); });
  lineSpec("300071:A:1", "a hero that holds two Restricted attachments is never offered a third: the Mount goes to the other hero with no question", (effects) => { const { run } = passed(effects, { claimed: [{ code: FLINTHOOF, by: "dh1" }, { code: BRIGHTMANE, by: "dh1" }], staging: [STEEDS, FELAROF] }); expect(hostCode(run.state, FELAROF)).toBe("dh2"); expect(hostCode(run.state, FLINTHOOF)).toBe("dh1"); expect(cardOf(run.state, BRIGHTMANE).zone).toBe("attached"); });
  lineSpec("300071:A:1", "a hero that holds one other Restricted attachment can take a Mount (offered with the other hero)", (effects) => { const t = tab(effects, { claimed: [{ code: FLINTHOOF, by: "dh1" }], staging: [STEEDS, BRIGHTMANE] }); const run = send(start(t.state), { type: "Pass" }, t.ctx); expect(optionCodes(run.state).sort()).toEqual(["dh1", "dh2"]); });
  lineSpec("300071:A:1", "a claimed Mount whose hero is destroyed is not discarded: it returns to the staging area and is claimed by the other hero", (effects) => { const fought = fightL(effects, "f0", "f3", { ...MOUNT1, staging: [STEEDS] }, { undefended: true, tweak: (state) => damaged(state, "dh1", 5) }); expect(cardOf(fought.run.state, "dh1").zone).not.toBe("heroes"); expect(cardOf(fought.run.state, FLINTHOOF).zone).not.toBe("discard"); expect(hostCode(fought.run.state, FLINTHOOF)).toBe("dh2"); });
});

describe("300074 Felaróf", () => {
  lineSpec("300074:A:2", "the enemy guarding Felaróf is dealt 2 additional shadow cards when it attacks (3 cards leave the deck)", (effects) => { const fought = fightL(effects, "f0", "f3", { staging: [FELAROF] }, { undefended: true, tweak: (state) => guardWith(state, idOf(state, "f3"), idOf(state, FELAROF), true) }); expect(fought.run.state.encounterDeck.length).toBe(1); });
  it("300074:A:2 an enemy that guards no Felaróf is dealt one shadow card", () => { const fought = fightL(EFFECTS, "f0", "f3", { staging: [FELAROF] }, { undefended: true }); expect(fought.run.state.encounterDeck.length).toBe(3); });
  lineSpec("300074:A:3", "Combat Action: exhaust Felaróf to discard a facedown shadow card from play", (effects) => {
    const t = tab(effects, { phase: "Encounter", engaged: ["f3"], claimed: [{ code: FELAROF, by: "dh1" }], deck: ["f0", "f0", "f0"] });
    let run = start(t.state);
    for (let guard = 0; guard < 12 && !legalIntents(run.state, t.ctx).some((intent) => intent.type === "Trigger"); guard += 1) {
      const pass = legalIntents(run.state, t.ctx).find((intent) => intent.type === "DeclineEngage" || intent.type === "Pass");
      if (!pass) break;
      run = send(run, pass as PlayerIntent, t.ctx);
    }
    const action = legalIntents(run.state, t.ctx).find((intent) => intent.type === "Trigger" && run.state.cards[intent.cardId]?.code === FELAROF);
    expect(action, "Felaróf's action is offered while a shadow card lies facedown").toBeDefined();
    if (!action) return;
    const done = send(run, action as PlayerIntent, t.ctx);
    expect(cardOf(done.state, FELAROF).exhausted).toBe(true);
    expect(Object.values(done.state.cards).filter((card) => card.code === "f0" && card.zone === "encounterDiscard").length).toBe(1);
  });
});

describe("300080 Spoiled Pasture", () => {
  lineSpec("300080:A:2", "after the hero that holds a Mount is destroyed the player raises threat by 1 (the Mount stays in play)", (effects) => { const fought = fightL(effects, "f0", "f3", { ...MOUNT1, staging: ["300080", STEEDS], threat: [30, 30] }, { undefended: true, tweak: (state) => damaged(state, "dh1", 5) }); expect(fought.run.state.seats[0]?.threat).toBe(31); });
  lineSpec("300080:A:2", "only the player who lost control raises threat: the second player does not", (effects) => { const fought = fightL(effects, "f0", "f3", { seats: 2, ...MOUNT1, staging: ["300080", STEEDS], threat: [30, 30] }, { undefended: true, tweak: (state) => damaged(state, "dh1", 5) }); expect(fought.run.state.seats[0]?.threat).toBe(31); expect(fought.run.state.seats[1]?.threat).toBe(30); });
});

describe("300075 Thruk", () => {
  lineSpec("300075:A:1", "Thruk in the staging area engages the first player (the second seat) at once", (effects) => { const { run } = passed(effects, { seats: 2, firstPlayer: 1, staging: [THRUK] }); expect(run.state.seats[1]?.engaged).toContain(idOf(run.state, THRUK)); expect(run.state.seats[0]?.engaged).not.toContain(idOf(run.state, THRUK)); });
  it("300075:A:1 Thruk guarding Felaróf stays in the staging area", () => { const { run } = passed(EFFECTS, { staging: [FELAROF], attached: [{ code: THRUK, to: FELAROF, guard: true }] }); expect(cardOf(run.state, THRUK).zone).toBe("staging"); });
  const thrukAttacks = (effects: readonly Effect[], guarding: boolean): number => {
    const t = tab(effects, { phase: "Encounter", engaged: [THRUK], staging: guarding ? [FELAROF] : [] });
    const start0 = guarding ? guardWith(t.state, idOf(t.state, THRUK), idOf(t.state, FELAROF), true) : t.state;
    let run = start(start0);
    const heroes = [idOf(run.state, "dh1"), idOf(run.state, "dh2")];
    let defended = 0;
    for (let guard = 0; guard < 60 && (run.state.phase === "Encounter" || run.state.phase === "Combat") && !run.state.lost; guard += 1) {
      if (run.state.window?.kind === "defense") {
        run = send(run, { type: "Undefended", heroId: heroes[defended % 2] ?? heroes[0]! }, t.ctx);
        defended += 1;
        continue;
      }
      if (run.state.window?.kind === "choose") {
        run = send(run, { type: "Choose", optionId: run.state.window.options[0] ?? "" }, t.ctx);
        continue;
      }
      const pass = legalIntents(run.state, t.ctx).find((intent) => intent.type === "DeclineEngage" || intent.type === "Pass" || intent.type === "DeclineAttack");
      if (!pass) break;
      run = send(run, pass as PlayerIntent, t.ctx);
    }
    return defended;
  };
  lineSpec("300075:A:2", "Thruk, engaged and guarding nothing, makes an immediate attack at the beginning of the combat phase and then his normal attack (2 attacks)", (effects) => {
    expect(thrukAttacks(effects, false)).toBe(2);
  });
  it("300075:A:2 Thruk guarding Felaróf makes no immediate attack: only his normal attack", () => {
    expect(thrukAttacks(EFFECTS, true)).toBe(1);
  });
});


// An undefended attack has no defending character when the shadow effect resolves: the hero who takes the damage is named at the damage step, after it (rr.step-6-4-1 to rr.step-6-4-3; the scenario's file, Readings).
describe("300021, 300023 and 300025 shadow effects on an undefended attack", () => {
  const vast = { active: "300022", attached: [{ code: "attachment", to: "dh1" }], deck: ["f0"] } as const;
  it("300021:A:3 the shadow deals no damage: the hero takes only the attack's own 1 damage", () => {
    const fought = fightL(EFFECTS, "300021", "f3", vast, { undefended: true });
    expect(dmg(fought.run.state, "dh1")).toBe(1);
  });
  it("300023:A:3 the shadow discards no attachment: the attachment of the hero who takes the damage stays in play", () => {
    const fought = fightL(EFFECTS, "300023", "f3", { ...vast, active: "300021" }, { undefended: true });
    expect(cardOf(fought.run.state, "attachment").zone).toBe("play");
  });
  it("300025:A:2 the shadow stops no hero from readying", () => {
    const fought = fightL(EFFECTS, "300025", "f3", { ...vast, active: "300021" }, { undefended: true });
    expect(modifiedStat(fought.during, cardOf(fought.during, "dh1"), "cannotReady", fought.made.ctx.cards)).toBe(0);
  });
});
