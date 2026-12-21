// Rules: rr.forced, rr.response, rr.shadow-effects, rr.travel, rr.explored, alep.the-mirror-of-galadriel-modular, alep.the-mirror-of-galadriel-defense, alep.the-mirror-of-galadriel-retreat, alep.the-mirror-of-galadriel-formidable, alep.the-mirror-of-galadriel-deserter-traits (data/rules/entries.json); docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md (The Mirror of Galadriel).
import { describe, it } from "vitest";

import { announce, answer, attack, attachedTo, cancel, cardSpecs, committed, count, damageOn, deckCount, defend, exhausted, flag, handCount, heldBy, lost, offers, progressOn, quest, refused, resolve, respond, resourcesOn, reveal, side, stat, stagingThreat, threat, travel, won, zone, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for The Mirror of Galadriel (alep-standalone-scenarios part 5): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards).
// `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests). The lines that need a card of the boons area, the Mirror log or a whole round are in boons.test.ts, fixes.test.ts and lines.test.ts.
const ROWS: readonly Row[] = [
  // 505006:B:1 printed: Defense. Time 2.
  { line: "505006:B:1", name: "the stage has Defense", layout: { stage: "505006" }, act: [], expect: flag("505006", "defenseKeyword") },
  // 505006:B:2 printed: Forced: After the last time token is removed from this stage, distribute X damage among characters in play. X is the amount of progress here. ... Advance to the next stage.
  { line: "505006:B:2", name: "the last time counter off: the progress becomes damage and the stage advances", layout: { stage: "505006", stages: ["505005", "505006", "505007"], progress: 2 }, act: [announce("lastTimeCounterRemoved", "505006")], expect: [damageOn("dh1", 2), zone("505007", "questStage")] },
  // 505007:A:1 printed: When Revealed: Shuffle the Wave 1 deck and the encounter discard pile into the encounter deck. Reveal the set-aside Wave 2 card and make the Wave 2 deck the current wave deck.
  { line: "505007:A:1", name: "When Revealed: the Wave 1 deck and the discard pile join the encounter deck", layout: { stage: "505007", side: "A", piles: { wave1Deck: ["01089", "01089"] }, discard: ["f0"] }, act: resolve("505007", "whenRevealed"), expect: [count("01089", "wave1Deck", 0), deckCount(3)] },
  // 505007:B:1 printed: Defense. Time 2.
  { line: "505007:B:1", name: "the stage has Defense", layout: { stage: "505007" }, act: [], expect: flag("505007", "defenseKeyword") },
  // 505007:B:2 printed: Commander enemies are immune to player card effects.
  { line: "505007:B:2", name: "a Commander enemy is immune to player card effects", layout: { stage: "505007", staging: ["505022"] }, act: [], expect: flag("505022", "immuneToPlayerCards") },
  // 505008:B:1 printed: Defense. Time 2.
  { line: "505008:B:1", name: "the stage has Defense", layout: { stage: "505008" }, act: [], expect: flag("505008", "defenseKeyword") },
  // 505008:B:2 printed: X is 10 Per Player. While there are any Commander enemies in play, the Villain enemy cannot take damage.
  { line: "505008:B:2", name: "X is 10 Per Player", layout: { stage: "505008", seats: 2 }, act: [], expect: stat("505008", "questPoints", 20) },
  { line: "505008:B:2", name: "with a Commander enemy in play the Villain enemy cannot take damage", layout: { stage: "505008", staging: ["505022", "505057"] }, act: [], expect: flag("505057", "cannotTakeDamage") },
  // 505008:B:3 printed: When this stage is defeated, or when the last time token is removed from this stage, the players lose the game.
  { line: "505008:B:3", name: "the last time counter off loses the game", layout: { stage: "505008" }, act: [announce("lastTimeCounterRemoved", "505008")], expect: lost },
  // 505021:A:1 printed: Setup: Search your collection for the cards of the wave and shuffle them to create the Wave 1 deck.
  { line: "505021:A:1", name: "Setup: the wave1 deck is built from the collection (3 copies of 01089)", layout: { setAside: ["505021"] }, act: resolve("505021", "setup"), expect: count("01089", "wave1Deck", 3) },
  // 505022:A:1 printed: Setup: Search your collection for the cards of the wave and shuffle them to create the Wave 1 deck.
  { line: "505022:A:1", name: "Setup: the wave1 deck is built from the collection (5 copies of 03031)", layout: { setAside: ["505022"] }, act: resolve("505022", "setup"), expect: count("03031", "wave1Deck", 5) },
  // 505023:A:1 printed: Setup: Search your collection for the cards of the wave and shuffle them to create the Wave 1 deck.
  { line: "505023:A:1", name: "Setup: the wave1 deck is built from the collection (3 copies of 05042)", layout: { setAside: ["505023"] }, act: resolve("505023", "setup"), expect: count("05042", "wave1Deck", 3) },
  // 505024:A:1 printed: Setup: Search your collection for the cards of the wave and shuffle them to create the Wave 1 deck.
  { line: "505024:A:1", name: "Setup: the wave1 deck is built from the collection (3 copies of 05062)", layout: { setAside: ["505024"] }, act: resolve("505024", "setup"), expect: count("05062", "wave1Deck", 3) },
  // 505025:A:1 printed: Setup: Search your collection for the cards of the wave and shuffle them to create the Wave 1 deck.
  { line: "505025:A:1", name: "Setup: the wave1 deck is built from the collection (3 copies of 07038)", layout: { setAside: ["505025"] }, act: resolve("505025", "setup"), expect: count("07038", "wave1Deck", 3) },
  // 505026:A:1 printed: Setup: Search your collection for the cards of the wave and shuffle them to create the Wave 1 deck.
  { line: "505026:A:1", name: "Setup: the wave1 deck is built from the collection (2 copies of 07046)", layout: { setAside: ["505026"] }, act: resolve("505026", "setup"), expect: count("07046", "wave1Deck", 2) },
  // 505027:A:1 printed: Setup: Search your collection for the cards of the wave and shuffle them to create the Wave 1 deck.
  { line: "505027:A:1", name: "Setup: the wave1 deck is built from the collection (3 copies of 16015)", layout: { setAside: ["505027"] }, act: resolve("505027", "setup"), expect: count("16015", "wave1Deck", 3) },
  // 505028:A:1 printed: Setup: Search your collection for the cards of the wave and shuffle them to create the Wave 1 deck.
  { line: "505028:A:1", name: "Setup: the wave1 deck is built from the collection (2 copies of 18051)", layout: { setAside: ["505028"] }, act: resolve("505028", "setup"), expect: count("18051", "wave1Deck", 2) },
  // 505029:A:1 printed: Setup: Search your collection for the cards of the wave and shuffle them to create the Wave 1 deck.
  { line: "505029:A:1", name: "Setup: the wave1 deck is built from the collection (3 copies of 300034)", layout: { setAside: ["505029"] }, act: resolve("505029", "setup"), expect: count("300034", "wave1Deck", 3) },
  // 505030:A:1 printed: Setup: Search your collection for the cards of the wave and shuffle them to create the Wave 1 deck.
  { line: "505030:A:1", name: "Setup: the wave1 deck is built from the collection (3 copies of 146058)", layout: { setAside: ["505030"] }, act: resolve("505030", "setup"), expect: count("146058", "wave1Deck", 3) },
  // 505032:A:1 printed: Setup: Search your collection for the cards of the wave and shuffle them to create the Wave 2 deck.
  { line: "505032:A:1", name: "Setup: the wave2 deck is built from the collection (3 copies of 07042)", layout: { setAside: ["505032"] }, act: resolve("505032", "setup"), expect: count("07042", "wave2Deck", 3) },
  // 505033:A:1 printed: Setup: Search your collection for the cards of the wave and shuffle them to create the Wave 2 deck.
  { line: "505033:A:1", name: "Setup: the wave2 deck is built from the collection (3 copies of 09043)", layout: { setAside: ["505033"] }, act: resolve("505033", "setup"), expect: count("09043", "wave2Deck", 3) },
  // 505034:A:1 printed: Setup: Search your collection for the cards of the wave and shuffle them to create the Wave 2 deck.
  { line: "505034:A:1", name: "Setup: the wave2 deck is built from the collection (2 copies of 09060)", layout: { setAside: ["505034"] }, act: resolve("505034", "setup"), expect: count("09060", "wave2Deck", 2) },
  // 505035:A:1 printed: Setup: Search your collection for the cards of the wave and shuffle them to create the Wave 2 deck.
  { line: "505035:A:1", name: "Setup: the wave2 deck is built from the collection (3 copies of 11064)", layout: { setAside: ["505035"] }, act: resolve("505035", "setup"), expect: count("11064", "wave2Deck", 3) },
  // 505036:A:1 printed: Setup: Search your collection for the cards of the wave and shuffle them to create the Wave 2 deck.
  { line: "505036:A:1", name: "Setup: the wave2 deck is built from the collection (3 copies of 11068)", layout: { setAside: ["505036"] }, act: resolve("505036", "setup"), expect: count("11068", "wave2Deck", 3) },
  // 505037:A:1 printed: Setup: Search your collection for the cards of the wave and shuffle them to create the Wave 2 deck.
  { line: "505037:A:1", name: "Setup: the wave2 deck is built from the collection (3 copies of 21020)", layout: { setAside: ["505037"] }, act: resolve("505037", "setup"), expect: count("21020", "wave2Deck", 3) },
  // 505038:A:1 printed: Setup: Search your collection for the cards of the wave and shuffle them to create the Wave 2 deck.
  { line: "505038:A:1", name: "Setup: the wave2 deck is built from the collection (4 copies of 141069)", layout: { setAside: ["505038"] }, act: resolve("505038", "setup"), expect: count("141069", "wave2Deck", 4) },
  // 505039:A:1 printed: Setup: Search your collection for the cards of the wave and shuffle them to create the Wave 2 deck.
  { line: "505039:A:1", name: "Setup: the wave2 deck is built from the collection (4 copies of 143036)", layout: { setAside: ["505039"] }, act: resolve("505039", "setup"), expect: count("143036", "wave2Deck", 4) },
  // 505040:A:1 printed: Setup: Search your collection for the cards of the wave and shuffle them to create the Wave 2 deck.
  { line: "505040:A:1", name: "Setup: the wave2 deck is built from the collection (3 copies of 300042)", layout: { setAside: ["505040"] }, act: resolve("505040", "setup"), expect: count("300042", "wave2Deck", 3) },
  // 506070:A:1 printed: Setup: Search your collection for the cards of the wave and shuffle them to create the Wave 1 deck.
  { line: "506070:A:1", name: "Setup: the wave1 deck is built from the collection (2 copies of 148011)", layout: { setAside: ["506070"] }, act: resolve("506070", "setup"), expect: count("148011", "wave1Deck", 2) },
  // 506071:A:1 printed: Setup: Search your collection for the cards of the wave and shuffle them to create the Wave 2 deck.
  { line: "506071:A:1", name: "Setup: the wave2 deck is built from the collection (3 copies of 50723)", layout: { setAside: ["506071"] }, act: resolve("506071", "setup"), expect: count("50723", "wave2Deck", 3) },
  // 505022:B:1 printed: X is 3 plus 2 Per Player.
  { line: "505022:B:1", name: "X is the hit points of the Commander", layout: { staging: [{ code: "505022", upgraded: true }] }, act: [], expect: stat("505022", "hitPoints", 5) },
  // 505023:B:1 printed: X is 3 plus 2 Per Player.
  { line: "505023:B:1", name: "X is the hit points of the Commander", layout: { staging: [{ code: "505023", upgraded: true }] }, act: [], expect: stat("505023", "hitPoints", 5) },
  // 505024:B:1 printed: X is 3 plus 2 Per Player.
  { line: "505024:B:1", name: "X is the hit points of the Commander", layout: { staging: [{ code: "505024", upgraded: true }] }, act: [], expect: stat("505024", "hitPoints", 5) },
  // 505025:B:1 printed: X is 3 plus 2 Per Player.
  { line: "505025:B:1", name: "X is the hit points of the Commander", layout: { staging: [{ code: "505025", upgraded: true }] }, act: [], expect: stat("505025", "hitPoints", 5) },
  // 505026:B:1 printed: X is 3 plus 2 Per Player.
  { line: "505026:B:1", name: "X is the hit points of the Commander", layout: { staging: [{ code: "505026", upgraded: true }] }, act: [], expect: stat("505026", "hitPoints", 5) },
  // 505028:B:1 printed: X is 3 plus 2 Per Player.
  { line: "505028:B:1", name: "X is the hit points of the Commander", layout: { staging: [{ code: "505028", upgraded: true }] }, act: [], expect: stat("505028", "hitPoints", 5) },
  // 505030:B:1 printed: X is 3 plus 2 Per Player.
  { line: "505030:B:1", name: "X is the hit points of the Commander", layout: { staging: [{ code: "505030", upgraded: true }] }, act: [], expect: stat("505030", "hitPoints", 5) },
  // 505032:B:1 printed: X is 6 plus 4 Per Player.
  { line: "505032:B:1", name: "X is the hit points of the Commander", layout: { staging: [{ code: "505032", upgraded: true }] }, act: [], expect: stat("505032", "hitPoints", 10) },
  // 505033:B:1 printed: X is 6 plus 4 Per Player.
  { line: "505033:B:1", name: "X is the hit points of the Commander", layout: { staging: [{ code: "505033", upgraded: true }] }, act: [], expect: stat("505033", "hitPoints", 10) },
  // 505034:B:1 printed: X is 6 plus 4 Per Player.
  { line: "505034:B:1", name: "X is the hit points of the Commander", layout: { staging: [{ code: "505034", upgraded: true }] }, act: [], expect: stat("505034", "hitPoints", 10) },
  // 505036:B:1 printed: X is 6 plus 4 Per Player.
  { line: "505036:B:1", name: "X is the hit points of the Commander", layout: { staging: [{ code: "505036", upgraded: true }] }, act: [], expect: stat("505036", "hitPoints", 10) },
  // 505037:B:1 printed: X is 6 plus 4 Per Player.
  { line: "505037:B:1", name: "X is the hit points of the Commander", layout: { staging: [{ code: "505037", upgraded: true }] }, act: [], expect: stat("505037", "hitPoints", 10) },
  // 505040:B:1 printed: X is 6 plus 4 Per Player.
  { line: "505040:B:1", name: "X is the hit points of the Commander", layout: { staging: [{ code: "505040", upgraded: true }] }, act: [], expect: stat("505040", "hitPoints", 10) },
  // 506070:B:1 printed: X is 6 plus 2 Per Player.
  { line: "506070:B:1", name: "X is the hit points of the Commander", layout: { staging: [{ code: "506070", upgraded: true }] }, act: [], expect: stat("506070", "hitPoints", 8) },
  // 505022:B:2 printed: To declare a character as a defender against an Orc enemy, the defending player must either spend 1 resource or retreat 3.
  { line: "505022:B:2", name: "declaring a defender against an Orc enemy: retreat 3", layout: { stage: "505007", side: "A", staging: [{ code: "505022", upgraded: true }] }, act: [announce("declaredDefender", "dh1", { seat: 0, other: "505022" })], expect: progressOn("505007", 3) },
  { line: "505022:B:2", name: "declaring a defender against an Orc enemy: spend 1 resource", layout: { stage: "505007", side: "A", heroResources: 2, staging: [{ code: "505022", upgraded: true }] }, act: [announce("declaredDefender", "dh1", { seat: 0, other: "505022" }), answer("spend")], expect: [resourcesOn("dh1", 1), progressOn("505007", 0)] },
  // 505023:B:2 printed: Forced: After a player optionally engages an enemy, they must either raise their threat by 3 or retreat 2.
  { line: "505023:B:2", name: "after an optional engagement: raise threat by 3", layout: { stage: "505007", side: "A", staging: [{ code: "505023", upgraded: true }] }, act: [announce("optionallyEngaged", undefined, { seat: 0, subject: "505023" }), answer("threat")], expect: threat(31) },
  { line: "505023:B:2", name: "after an optional engagement: retreat 2", layout: { stage: "505007", side: "A", staging: [{ code: "505023", upgraded: true }] }, act: [announce("optionallyEngaged", undefined, { seat: 0, subject: "505023" }), answer("retreat")], expect: progressOn("505007", 2) },
  // 505024:B:1 printed: X is 3 plus 2 Per Player. Each Orc enemy cannot have more than 3 shadow cards dealt to it.
  { line: "505024:B:1", name: "each Orc enemy holds the cap of 3 shadow cards", layout: { staging: [{ code: "505024", upgraded: true }, { code: "505022", upgraded: true }] }, act: [], expect: flag("505022", "shadowCap3") },
  // 505024:B:2 printed: Forced: After a shadow card with no shadow effect is flipped during an attack, the defending player either deals the attacking enemy an additional shadow card or retreats 2.
  { line: "505024:B:2", name: "a blank shadow card: retreat 2", layout: { stage: "505007", side: "A", staging: [{ code: "505024", upgraded: true }] }, act: [announce("blankShadowRevealed", "505024", { seat: 0, other: "dh1" }), answer("retreat")], expect: progressOn("505007", 2) },
  // 505025:B:2 printed: Forced: When a player would remove a time token from the quest due to an Orc card effect, that player retreats 2 instead. This ability triggers even while Zaca, Hunter of Whispers is in the victory display.
  { line: "505025:B:2", name: "the replacement of an Orc card's time removal is on", layout: { staging: [{ code: "505025", upgraded: true }] }, act: [], expect: flag("505025", "retreatForOrcTime") },
  // 505026:B:2 printed: Forced: After a player draws any number of cards, that player retreats 1.
  { line: "505026:B:2", name: "after a player draws: retreat 1", layout: { stage: "505007", side: "A", staging: [{ code: "505026", upgraded: true }] }, act: [announce("cardsDrawn", undefined, { seat: 0 })], expect: progressOn("505007", 1) },
  // 505027:B:1 printed: X is 3 plus 2 Per Player. When a player would remove any amount of progress from the main quest due to a Harad enemy's Forced effect, that player retreats by the same amount instead. ...
  { line: "505027:B:1", name: "X is the hit points of the Commander", layout: { staging: [{ code: "505027", upgraded: true }] }, act: [], expect: stat("505027", "hitPoints", 5) },
  { line: "505027:B:1", name: "the replacement of a Harad Forced progress removal is on", layout: { staging: [{ code: "505027", upgraded: true }] }, act: [], expect: flag("505027", "retreatForHaradProgress") },
  // 505028:B:2 printed: Forced: After a character takes combat damage from a Creature enemy, that character's controller retreats 2.
  { line: "505028:B:2", name: "combat damage from a Creature enemy: retreat 2", layout: { stage: "505007", side: "A", staging: [{ code: "505028", upgraded: true }] }, act: [announce("damagedByAttack", "dh1", { seat: 0, other: "505028" })], expect: progressOn("505007", 2) },
  // 505030:B:2 printed: If The One Ring is ready and attached to a hero, Orc enemies get -1 Attack.
  { line: "505030:B:2", name: "with The One Ring ready on a hero, Orc enemies get -1 Attack", layout: { staging: [{ code: "505030", upgraded: true }, { code: "505022", upgraded: true }], attached: [{ code: "505044", to: "dh1" }] }, act: [], expect: stat("505022", "attack", 3) },
  // 505032:B:2 printed: Forced: After a player declares an attack against a Dunland enemy, they retreat X. X is half the number of cards in their hand (rounded up).
  { line: "505032:B:2", name: "an attack against a Dunland enemy: retreat half the hand, rounded up", layout: { stage: "505007", side: "A", hand: ["filler", "filler", "filler"], staging: [{ code: "505032", upgraded: true }] }, act: [announce("declaredAttacker", "dh1", { seat: 0, other: "505032" })], expect: progressOn("505007", 2) },
  // 505033:B:2 printed: Forced: After a player declares a hero as a defender against an Orc enemy, that player must either retreat 2 or that enemy gets +2 Attack for that attack.
  { line: "505033:B:2", name: "a hero defends against an Orc enemy: retreat 2", layout: { stage: "505007", side: "A", staging: [{ code: "505033", upgraded: true }] }, act: [announce("declaredDefender", "dh1", { seat: 0, other: "505033" }), answer("retreat")], expect: progressOn("505007", 2) },
  { line: "505033:B:2", name: "a hero defends against an Orc enemy: the enemy gets +2 Attack", layout: { stage: "505007", side: "A", staging: [{ code: "505033", upgraded: true }] }, act: [announce("declaredDefender", "dh1", { seat: 0, other: "505033" }), answer("attack")], expect: stat("505033", "attack", 8) },
  // 505034:B:2 printed: Forced: After an Undead enemy engages a player, that player must either exhaust a character with 2 or more Willpower or retreat 2.
  { line: "505034:B:2", name: "an Undead enemy engages: retreat 2", layout: { stage: "505007", side: "A", staging: [{ code: "505034", upgraded: true }] }, act: [announce("engaged", undefined, { seat: 0, subject: "505034" }), answer("retreat")], expect: progressOn("505007", 2) },
  { line: "505034:B:2", name: "an Undead enemy engages: exhaust a character with 2 Willpower", layout: { stage: "505007", side: "A", staging: [{ code: "505034", upgraded: true }] }, act: [announce("engaged", undefined, { seat: 0, subject: "505034" }), answer("exhaust")], expect: [exhausted("dh1"), progressOn("505007", 0)] },
  // 505035:B:1 printed: When Revealed: Put Captain Sahír into play, enemy side faceup, and attach Raider Commander to him. Counts as a Title attachment ... Forced: After any amount of resources is placed on an enemy engaged with a player, that player retreats X.
  { line: "505035:B:1", name: "When Revealed: Captain Sahír joins and the title attaches to him", layout: { setAside: ["11076"] }, act: reveal("505035"), expect: attachedTo("505035", "11076") },
  // 505036:B:2 printed: Forced: After a player plays an ally with a printed cost of 2 or less, that player retreats 2.
  { line: "505036:B:2", name: "an ally of cost 2 or less is played: retreat 2", layout: { stage: "505007", side: "A", staging: [{ code: "505036", upgraded: true }], play: ["ally"] }, act: [announce("played", "ally", { seat: 0 })], expect: progressOn("505007", 2) },
  // 505037:B:2 printed: Archery 1 Per Player.
  { line: "505037:B:2", name: "Archery 1 Per Player", layout: { seats: 2, staging: [{ code: "505037", upgraded: true }] }, act: [], expect: stat("505037", "archeryBonus", 2) },
  // 505037:B:3 printed: Forced: After assigning damage from the archery keyword, each player retreats X. X is the amount of damage that player assigned to characters they control.
  { line: "505037:B:3", name: "after archery damage: retreat the damage assigned", layout: { stage: "505007", side: "A", staging: [{ code: "505037", upgraded: true }] }, act: [announce("archeryAssigned", undefined, { seat: 0, amount: 2 })], expect: progressOn("505007", 2) },
  // 505038:B:1 printed: When Revealed: Exhaust The One Ring. Add The Witch-king to the staging area and attach Steel Crown to it. ... The One Ring cannot ready. ...
  { line: "505038:B:1", name: "When Revealed: The One Ring exhausts and the Witch-king joins with the title", layout: { setAside: ["141068"], claimed: [{ code: "505044", by: "dh1" }] }, act: reveal("505038"), expect: [exhausted("505044"), zone("141068", "staging"), attachedTo("505038", "141068")] },
  // 505039:B:1 printed: When Revealed: Put Uglúk into play engaged with the first player and attach Uruk-hai Commander to him. ... Action: Any player may retreat X to give an enemy engaged with them -X toughness until the end of the phase.
  { line: "505039:B:1", name: "When Revealed: Ugluk is put into play and the title attaches to him", layout: { setAside: ["143023"] }, act: reveal("505039"), expect: [attachedTo("505039", "143023"), zone("143023", "engaged")] },
  // 505040:B:2 printed: Forced: After a player raises their threat by any amount, they retreat by the same amount.
  { line: "505040:B:2", name: "a threat raise of 3: retreat 3", layout: { stage: "505007", side: "A", staging: [{ code: "505040", upgraded: true }] }, act: [announce("threatRaised", undefined, { seat: 0, amount: 3 })], expect: progressOn("505007", 3) },
  // 505046:A:1 printed: While The Great Gate is your active location, enemies engaged with you get -1 Attack. While The Great Gate is in the victory display, players cannot travel to Level 0 locations.
  { line: "505046:A:1", name: "while it is the active location, engaged enemies get -1 Attack", layout: { active: "505046", engaged: [{ code: "505022", seat: 0 }] }, act: [], expect: stat("505022", "attack", 3) },
  // 505047:A:1 printed: Travel: Raise your threat by 2. The Ring-lord player may exhaust The One Ring to have you search your deck for an ally with 0 Attack or 0 Defense, put it into play under your control, and shuffle your deck.
  { line: "505047:A:1", name: "Travel: the threat rises by 2", layout: { phase: "Travel", staging: ["505047"] }, act: travel("505047"), expect: threat(31) },
  // 505047:A:2 printed: Shadow: Retreat 2.
  { line: "505047:A:2", name: "Shadow: retreat 2", layout: { stage: "505007", side: "A", engaged: ["505022"] }, act: attack("505022", { shadow: "505047" }), expect: progressOn("505007", 2) },
];

if (ROWS.length > 0) cardSpecs("the-mirror-of-galadriel", ROWS);
else describe("the-mirror-of-galadriel card specs", () => it.todo("a row for each record whose behaviour needs a game moment"));
