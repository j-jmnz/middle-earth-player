// Rules: rr.forced, rr.shadow-effects, rr.damage, rr.surge, rr.first-player, rr.travel, rr.restricted, alep.vast, alep.errata.300021, alep.errata.300022, alep.errata.300023, alep.errata.300024, alep.faq-300071 (data/rules/entries.json); ledger lines of The Horse Lord's Ire (data/printed/oaths-of-the-rohirrim.json).
import { announce, answer, attachedTo, attack, cardSpecs, count, damageOn, defend, exhausted, flag, handCount, progressOn, reveal, resolve, respond, stat, threat, zone, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for The Horse Lord's Ire (oaths-of-the-rohirrim part 3): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards).
// `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests).
// The stand-in heroes have 2 Willpower, 2 Attack, 2 Defense and 6 hit points; every seat starts at threat 28; seat 1's hero is dh3. `f3` and `f0` attack for 1. A vast active location is Humpbacked Downs (300024). What a row cannot hold (the false case of a
// condition, a limit, a count over three players, a duration over rounds, the claim of several Mounts) is a test titled with its line id in lines.test.ts and mounts.test.ts.
const STEEDS = "300071";
const FLINTHOOF = "300072";
const BRIGHTMANE = "300073";
const FELAROF = "300074";
const VAST = "300024";
const F0 = ["f0", "f0", "f0", "f0"];
const END_OF_TRAVEL = { seat: null, phase: "Travel" as const };
const BEGIN_TRAVEL = { seat: null, phase: "Travel" as const };

const ROWS: readonly Row[] = [
  // 300021 Wild Country, 300022 Endless Grasslands, 300023 Windworn Villages, 300024 Humpbacked Downs: the Forced effect with no vast active location, the Shadow effect with one (the corrected wording, alep.errata.300021 to alep.errata.300024).
  { line: "300021:A:2", name: "alep.errata.300021: Forced: with no active location each player deals 1 damage to a character they control", layout: { phase: "Travel", staging: ["300021"] }, act: [announce("endOfPhase", undefined, END_OF_TRAVEL), answer("dh2")], expect: [damageOn("dh2", 1), damageOn("dh1", 0)] },
  { line: "300021:A:2", name: "alep.errata.300021: Forced: each of two players deals the damage to a character they control", layout: { seats: 2, phase: "Travel", staging: ["300021"] }, act: [announce("endOfPhase", undefined, END_OF_TRAVEL), answer("dh2")], expect: [damageOn("dh2", 1), damageOn("dh3", 1)] },
  { line: "300021:A:3", name: "Shadow: with a vast active location 1 damage to the defending character", layout: { engaged: ["f3"], active: VAST }, act: [attack("f3", { shadow: "300021" }), defend("dh1")], expect: damageOn("dh1", 1) },
  { line: "300022:A:2", name: "alep.errata.300022: Forced: with no active location each player exhausts an ally they control", layout: { phase: "Travel", staging: ["300022"], play: ["ally"] }, act: announce("endOfPhase", undefined, END_OF_TRAVEL), expect: exhausted("ally") },
  { line: "300022:A:2", name: "alep.errata.300022: Forced: the other player exhausts an ally they control", layout: { seats: 2, phase: "Travel", staging: ["300022"], play: [{ code: "ally", seat: 1 }] }, act: announce("endOfPhase", undefined, END_OF_TRAVEL), expect: exhausted("ally") },
  { line: "300022:A:3", name: "Shadow: with a vast active location the attacking enemy makes an additional attack after this one", layout: { engaged: ["f3"], active: VAST }, act: attack("f3", { shadow: "300022", undefended: true }), expect: damageOn("dh1", 2) },
  { line: "300023:A:2", name: "alep.errata.300023: Forced: with no active location each player chooses and discards 1 card from their hand", layout: { seats: 2, phase: "Travel", staging: ["300023"], hand: ["event"] }, act: announce("endOfPhase", undefined, END_OF_TRAVEL), expect: [handCount(0, 0), handCount(0, 1), count("event", "discard", 2)] },
  { line: "300023:A:3", name: "Shadow: with a vast active location 1 attachment of the defending character is discarded", layout: { engaged: ["f3"], active: VAST, attached: [{ code: "attachment", to: "dh1" }] }, act: [attack("f3", { shadow: "300023" }), defend("dh1")], expect: count("attachment", "discard", 1) },
  { line: "300024:A:2", name: "alep.errata.300024: Forced: with no active location each player raises their threat by 1", layout: { seats: 2, phase: "Travel", staging: ["300024"] }, act: announce("endOfPhase", undefined, END_OF_TRAVEL), expect: [threat(29, 0), threat(29, 1)] },
  { line: "300024:A:3", name: "Shadow: with a vast active location you raise your threat by 2", layout: { engaged: ["f3"], active: "300021" }, act: attack("f3", { shadow: "300024", undefended: true }), expect: threat(30) },

  // 300025 Ride Through the Night. A:1 exhausts a restricted Mount a hero holds; with none ready it gains surge.
  { line: "300025:A:1", name: "When Revealed: every restricted attachment the players control is exhausted, a Mount a hero holds included, and there is no surge", layout: { claimed: [{ code: FLINTHOOF, by: "dh1" }], deck: ["f0"] }, act: reveal("300025"), expect: [exhausted(FLINTHOOF), count("f0", "encounterDeck", 1)] },
  { line: "300025:A:1", name: "When Revealed: with no restricted attachment ready it gains surge", layout: { deck: ["f0"] }, act: reveal("300025"), expect: zone("f0", "staging") },
  { line: "300025:A:2", name: "Shadow: with a vast active location the defending character cannot ready until the end of the round", layout: { engaged: ["f3"], active: VAST }, act: [attack("f3", { shadow: "300025" }), defend("dh1")], expect: flag("dh1", "cannotReady") },

  // 300026 The Green Sea.
  { line: "300026:A:1", name: "Vast locations get +3 quest points and are immune to player card effects", layout: { staging: ["300026", "300021"] }, act: [], expect: [stat("300021", "questPoints", 9), flag("300021", "immuneToPlayerCards")] },
  { line: "300026:A:2", name: "Forced: at the beginning of the travel phase with no vast location in the staging area cards are discarded until a vast location is discarded and it is added to the staging area", layout: { phase: "Travel", staging: ["300026"], deck: ["f0", "place", "300021", "f3"] }, act: announce("beginningOfPhase", undefined, BEGIN_TRAVEL), expect: [zone("300021", "staging"), count("f0", "encounterDiscard", 1), count("place", "encounterDiscard", 1)] },

  // 300041 Orc Battalion and the rest of the Orc host are in lines.test.ts and rounds.test.ts: the attackers and the choices need a played moment.
  { line: "300042:A:2", name: "Forced: when it attacks you raise your threat by 1", layout: { engaged: ["300042"] }, act: announce("attacks", "300042"), expect: threat(29) },
  { line: "300042:A:3", name: "Shadow: you raise your threat by 2", layout: { engaged: ["f3"] }, act: attack("f3", { shadow: "300042", undefended: true }), expect: threat(30) },
  { line: "300043:A:1", name: "Forced: at the beginning of the combat phase the first player chooses each player raises their threat by 1", layout: { seats: 2, phase: "Combat", engaged: ["300043"] }, act: [announce("beginningOfPhase", undefined, { seat: null, phase: "Combat" }), answer("raiseThreat")], expect: [threat(29, 0), threat(29, 1)] },
  { line: "300043:A:1", name: "Forced: or 4 damage is dealt among the characters in play", layout: { phase: "Combat", engaged: ["300043"] }, act: [announce("beginningOfPhase", undefined, { seat: null, phase: "Combat" }), answer("dealDamage"), answer("dh1"), answer("dh1"), answer("dh1"), answer("dh1")], expect: [damageOn("dh1", 4), threat(28)] },
  { line: "300043:A:2", name: "Shadow: 2 damage among characters you control", layout: { engaged: ["f3"] }, act: attack("f3", { shadow: "300043", undefended: true }), expect: damageOn("dh1", 3) },
  { line: "300044:A:2", name: "Shadow: either you discard an attachment you control", layout: { engaged: ["f3"], attached: [{ code: "attachment", to: "dh1" }] }, act: [attack("f3", { shadow: "300044", undefended: true }), answer("discard")], expect: [count("attachment", "discard", 1), threat(28)] },
  { line: "300044:A:2", name: "Shadow: or you raise your threat by 3", layout: { engaged: ["f3"], attached: [{ code: "attachment", to: "dh1" }] }, act: [attack("f3", { shadow: "300044", undefended: true }), answer("raiseThreat")], expect: [count("attachment", "discard", 0), threat(31)] },
  { line: "300046:A:1", name: "When Revealed: each player not engaged with an enemy searches for an enemy and puts it into play engaged with them", layout: { seats: 2, engaged: ["f0"], deck: ["f3"] }, act: resolve("300046", "whenRevealed"), expect: zone("f3", "engaged") },
  { line: "300046:A:2", name: "Each shadow card with no shadow effect gains: Shadow: Raise your threat by 1", layout: { staging: ["300046"], engaged: ["f3"] }, act: attack("f3", { shadow: "f0", undefended: true }), expect: threat(29) },

  // 300045 Crimson Banner.
  { line: "300045:A:3", name: "When Revealed: attach to the non-unique Orc enemy with the highest engagement cost", layout: { staging: ["300041", "300077", "300076"], deck: ["f0"] }, act: reveal("300045"), expect: attachedTo("300045", "300076") },
  { line: "300045:A:2", name: "While attached to an enemy, Forced: at the end of the round each player raises their threat by 1 for each Orc enemy in play", layout: { seats: 2, staging: ["300076", "300077", "f3"], attached: [{ code: "300045", to: "300076", encounter: true }] }, act: announce("endOfRound", undefined, { seat: null }), expect: [threat(30, 0), threat(30, 1)] },

  // 300071 Stolen Steeds. A:2: the progress goes on the quest card (and on the active location first, in lines.test.ts); the threat is for the Mounts in play that no player controls.
  { line: "300071:A:2", name: "alep.faq-300071: Forced: at the end of the round 1 progress to the main quest for each Mount objective the players control", layout: { staging: [STEEDS], claimed: [{ code: FLINTHOOF, by: "dh1" }, { code: BRIGHTMANE, by: "dh2" }] }, act: announce("endOfRound", undefined, { seat: null }), expect: [progressOn("300091", 2), threat(28)] },
  { line: "300071:A:2", name: "alep.faq-300071: Forced: then each player raises their threat by 1 for each Mount in play the players do not control", layout: { seats: 2, staging: [STEEDS, "f3", FELAROF], attached: [{ code: "f3", to: FELAROF, guard: true }] }, act: announce("endOfRound", undefined, { seat: null }), expect: [threat(29, 0), threat(29, 1), progressOn("300091", 0)] },

  // 300072 Flinthoof, 300073 Brightmane, 300074 Felaróf. A:1 is the Guarded keyword: the Mount is revealed and the first enemy (location) discarded from the deck guards it.
  { line: "300072:A:1", name: "Guarded (enemy): cards are discarded until an enemy is discarded and it becomes the guard", layout: { staging: [FLINTHOOF], deck: ["place", "f3"] }, act: resolve(FLINTHOOF, "whenRevealed"), expect: [attachedTo("f3", FLINTHOOF), count("place", "encounterDiscard", 1)] },
  { line: "300072:A:2", name: "The enemy guarding Flinthoof gets +1 Attack", layout: { staging: [FLINTHOOF], attached: [{ code: "f3", to: FLINTHOOF, guard: true }] }, act: [], expect: stat("f3", "attack", 2) },
  { line: "300072:A:3", name: "Attached hero gets +1 Attack", layout: { claimed: [{ code: FLINTHOOF, by: "dh1" }] }, act: [], expect: [stat("dh1", "attack", 3), stat("dh2", "attack", 2)] },
  { line: "300072:A:4", name: "Combat Action: exhaust Flinthoof to deal 1 damage to an enemy in play", layout: { phase: "Combat", claimed: [{ code: FLINTHOOF, by: "dh1" }], staging: ["f3"] }, act: respond(FLINTHOOF), expect: [exhausted(FLINTHOOF), damageOn("f3", 1)] },
  { line: "300073:A:1", name: "Guarded (location): cards are discarded until a location is discarded and it becomes the guard", layout: { staging: [BRIGHTMANE], deck: ["f3", "place"] }, act: resolve(BRIGHTMANE, "whenRevealed"), expect: [attachedTo("place", BRIGHTMANE), count("f3", "encounterDiscard", 1)] },
  { line: "300073:A:2", name: "The location guarding Brightmane gets +1 Threat", layout: { staging: [BRIGHTMANE], attached: [{ code: "place", to: BRIGHTMANE, guard: true }] }, act: [], expect: stat("place", "threat", 3) },
  { line: "300073:A:2", name: "The enemy guarding Brightmane gets +1 Threat", layout: { staging: [BRIGHTMANE], attached: [{ code: "f3", to: BRIGHTMANE, guard: true }] }, act: [], expect: stat("f3", "threat", 4) },
  { line: "300073:A:3", name: "Attached hero gets +1 Willpower", layout: { claimed: [{ code: BRIGHTMANE, by: "dh1" }] }, act: [], expect: [stat("dh1", "willpower", 3), stat("dh2", "willpower", 2)] },
  { line: "300073:A:4", name: "Quest Action: exhaust Brightmane to look at the top card of the encounter deck, a location may be discarded", layout: { phase: "Quest", claimed: [{ code: BRIGHTMANE, by: "dh1" }], deck: ["place", "f3"] }, act: [respond(BRIGHTMANE), answer("discard")], expect: [exhausted(BRIGHTMANE), zone("place", "encounterDiscard")] },
  { line: "300073:A:4", name: "Quest Action: or the location stays on the deck", layout: { phase: "Quest", claimed: [{ code: BRIGHTMANE, by: "dh1" }], deck: ["place", "f3"] }, act: [respond(BRIGHTMANE), answer("keep")], expect: [exhausted(BRIGHTMANE), zone("place", "encounterDeck")] },
  { line: "300074:A:1", name: "Guarded (enemy): cards are discarded until an enemy is discarded and it becomes the guard", layout: { staging: [FELAROF], deck: ["place", "f3"] }, act: resolve(FELAROF, "whenRevealed"), expect: attachedTo("f3", FELAROF) },

  { line: "300074:A:2", name: "Forced: when the enemy guarding Felaróf attacks it is dealt 2 additional shadow cards", layout: { staging: [FELAROF], attached: [{ code: "f3", to: FELAROF, guard: true }], deck: F0 }, act: announce("attacks", "f3"), expect: count("f0", "shadow", 2) },
  { line: "300074:A:3", name: "Combat Action: exhaust Felaróf to discard a facedown shadow card from play", layout: { phase: "Combat", claimed: [{ code: FELAROF, by: "dh1" }], engaged: ["300077"], deck: F0 }, act: [announce("attacks", "300077"), answer("deal"), respond(FELAROF)], expect: [exhausted(FELAROF), count("f0", "shadow", 1), count("f0", "encounterDiscard", 1)] },

  // 300075 Thruk.
  { line: "300075:A:1", name: "Thruk engages the first player while he guards no objective", layout: { phase: "Encounter", staging: ["300075"] }, act: announce("addedToStaging", "300075"), expect: zone("300075", "engaged") },
  // 300075:A:2 is in lines.test.ts: the immediate attack is told from the combat phase's own attacks by its mark.

  // 300076 Saddle-slasher, 300077 Rein-ripper.
  { line: "300076:A:1", name: "Archery X: 2 plus 1 for each Mount objective the players control", layout: { staging: ["300076"], claimed: [{ code: FLINTHOOF, by: "dh1" }, { code: BRIGHTMANE, by: "dh2" }] }, act: [], expect: stat("300076", "archery", 4) },
  { line: "300076:A:2", name: "Shadow: you attach the Mount you control to the attacking enemy as a guarded objective", layout: { engaged: ["f3"], claimed: [{ code: FLINTHOOF, by: "dh1" }] }, act: [attack("f3", { shadow: "300076" }), defend("dh1"), answer("attach")], expect: [attachedTo("f3", FLINTHOOF), zone("dh1", "heroes")] },
  { line: "300076:A:2", name: "Shadow: or the defending character is discarded after this attack resolves, and with Stolen Steeds in play the Mount it held is claimed again by the other hero", layout: { engaged: ["f3"], staging: [STEEDS], claimed: [{ code: FLINTHOOF, by: "dh1" }] }, act: [attack("f3", { shadow: "300076" }), defend("dh1"), answer("discard")], expect: [zone("dh1", "discard"), attachedTo(FLINTHOOF, "dh2")] },
  { line: "300077:A:2", name: "Shadow: the attacking enemy gets +1 Attack for each Mount objective the players control", layout: { engaged: ["f3"], claimed: [{ code: FLINTHOOF, by: "dh1" }, { code: BRIGHTMANE, by: "dh2" }] }, act: attack("f3", { shadow: "300077", undefended: true }), expect: damageOn("dh1", 3) },

  { line: "300077:A:1", name: "Forced: when it attacks it is dealt 2 additional shadow cards", layout: { engaged: ["300077"], deck: F0 }, act: announce("attacks", "300077"), expect: count("f0", "shadow", 2) },
  { line: "300077:A:1", name: "Forced: or the engaged player attaches a Mount they control to it as a guarded objective and it is dealt none", layout: { engaged: ["300077"], claimed: [{ code: FLINTHOOF, by: "dh1" }], deck: F0 }, act: [announce("attacks", "300077"), answer("attach")], expect: [attachedTo("300077", FLINTHOOF), count("f0", "shadow", 0)] },
  { line: "300077:A:1", name: "Forced: the engaged second player attaches the Mount they control", layout: { seats: 2, engaged: [{ code: "300077", seat: 1 }], claimed: [{ code: FLINTHOOF, by: "dh3" }], deck: F0 }, act: [announce("attacks", "300077", { seat: 1 }), answer("attach")], expect: [attachedTo("300077", FLINTHOOF), count("f0", "shadow", 0)] },

  // 300078 Bridle-biter.
  { line: "300078:A:2", name: "When Revealed: it engages the player who controls the most Mount objectives", layout: { seats: 2, claimed: [{ code: FLINTHOOF, by: "dh3" }], deck: ["f0"] }, act: reveal("300078"), expect: zone("300078", "engaged") },
  { line: "300078:A:3", name: "Shadow: put it into play engaged with you and deal it a shadow card", layout: { engaged: ["f3"] }, act: attack("f3", { shadow: "300078", undefended: true }), expect: zone("300078", "engaged") },

  // 300080 Spoiled Pasture.
  { line: "300080:A:1", name: "X is 2 plus 2 for each Mount objective the players control", layout: { staging: ["300080"], claimed: [{ code: FLINTHOOF, by: "dh1" }, { code: BRIGHTMANE, by: "dh2" }] }, act: [], expect: stat("300080", "threat", 6) },
  { line: "300080:A:2", name: "Forced: after a player loses control of a Mount objective their threat is raised by 1", layout: { seats: 2, staging: ["300080", FLINTHOOF] }, act: announce("mountLost", FLINTHOOF, { seat: 1 }), expect: [threat(28, 0), threat(29, 1)] },
  { line: "300080:A:3", name: "Shadow: raise your threat by 1 for each Mount objective you control", layout: { engaged: ["f3"], claimed: [{ code: FLINTHOOF, by: "dh1" }, { code: BRIGHTMANE, by: "dh2" }] }, act: attack("f3", { shadow: "300080", undefended: true }), expect: threat(30) },

  // 300081 Horse Thieves' Hovel, 300082 Horse Lord's Lodge: A:1 the forced travel is in lines.test.ts. A:2 with fewer than 1 Per Player enemies (locations) in play.
  { line: "300081:A:2", name: "Forced: after it leaves play explored with fewer than 1 Per Player enemies in play an enemy is discarded from the deck and added to the staging area", layout: { seats: 2, staging: ["f0"], discard: ["300081"], deck: ["place", "f3"] }, act: announce("leftPlay", "300081", { explored: true }), expect: [zone("f3", "staging"), count("place", "encounterDiscard", 1)] },
  { line: "300082:A:2", name: "Forced: after it leaves play explored with fewer than 1 Per Player locations in play a location is discarded from the deck and added to the staging area", layout: { seats: 2, staging: ["place"], discard: ["300082"], deck: ["f0", "300021"] }, act: announce("leftPlay", "300082", { explored: true }), expect: [zone("300021", "staging"), count("f0", "encounterDiscard", 1)] },

  // 300083 Thirst for Horse Blood, 300084 Overburdened.
  { line: "300083:A:1", name: "When Revealed: the player who controls a Mount reveals an encounter card", layout: { claimed: [{ code: FLINTHOOF, by: "dh1" }], staging: ["f3"], deck: ["place"] }, act: [reveal("300083"), answer("reveal")], expect: [zone("place", "staging"), attachedTo(FLINTHOOF, "dh1")] },
  { line: "300083:A:1", name: "When Revealed: or attaches a Mount they control to the enemy with the highest engagement cost and no attachment, as a guarded objective", layout: { seats: 2, claimed: [{ code: FLINTHOOF, by: "dh3" }], staging: ["f3"], deck: ["place"] }, act: [reveal("300083"), answer("attach")], expect: [attachedTo("f3", FLINTHOOF), zone("place", "encounterDeck")] },
  { line: "300083:A:1", name: "When Revealed: with no Mount controlled it gains surge", layout: { staging: ["f3"], deck: ["place"] }, act: reveal("300083"), expect: zone("place", "staging") },
  { line: "300084:A:1", name: "When Revealed: a player with more than 2 attachments discards 1, a Mount excepted", layout: { claimed: [{ code: FLINTHOOF, by: "dh1" }, { code: BRIGHTMANE, by: "dh1" }], attached: [{ code: "attachment", to: "dh1" }], deck: ["f0"] }, act: reveal("300084"), expect: [count("attachment", "discard", 1), attachedTo(FLINTHOOF, "dh1"), attachedTo(BRIGHTMANE, "dh1"), count("f0", "encounterDeck", 1)] },
  { line: "300084:A:1", name: "When Revealed: with none discarded it gains surge", layout: { attached: [{ code: "attachment", to: "dh1" }], deck: ["f0"] }, act: reveal("300084"), expect: zone("f0", "staging") },
  { line: "300084:A:2", name: "Shadow: discard 1 random card from your hand", layout: { engaged: ["f3"], hand: ["event"] }, act: attack("f3", { shadow: "300084", undefended: true }), expect: [handCount(0), count("event", "discard", 1)] },
];

cardSpecs("the-horse-lords-ire", ROWS);
