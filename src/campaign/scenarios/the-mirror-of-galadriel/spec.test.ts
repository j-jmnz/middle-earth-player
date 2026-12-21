// Rules: rr.forced, rr.response, rr.shadow-effects, rr.travel, rr.explored, alep.the-mirror-of-galadriel-modular, alep.the-mirror-of-galadriel-defense, alep.the-mirror-of-galadriel-retreat, alep.the-mirror-of-galadriel-formidable, alep.the-mirror-of-galadriel-deserter (data/rules/entries.json); docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md (The Mirror of Galadriel).
import { describe, it } from "vitest";

import { announce, answer, attack, attachedTo, cardSpecs, count, damageOn, deckCount, defender, exhausted, flag, handCount, lost, progressOn, resolve, revealedBy, resourcesOn, reveal, stat, window, threat, travel, won, zone, type Row } from "../../../../test/harness/card-spec.ts";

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
  // 505043:A:1 printed: Setup: Set aside Sauron from The Mirror of Galadriel - Sauron encounter set. Shuffle the remaining cards of that encounter set together to create the Villain deck. Flip this card over and add it to the staging area.
  { line: "505043:A:1", name: "Setup: the Villain deck is built and the objective flips into the staging area", layout: { setAside: ["505043", "505058"] }, act: resolve("505043", "setup"), expect: [zone("505043", "staging"), count("505058", "villainDeck", 1)] },
  // 505043:B:1 printed: Forced: After The One Ring exhausts, add 1 Threat token to The Dark Lord Beckons.
  { line: "505043:B:1", name: "Forced: The One Ring exhausts and a Threat token is placed", layout: { staging: [{ code: "505043", upgraded: true }], claimed: [{ code: "505044", by: "dh1" }] }, act: announce("exhausted", "505044", { seat: 0 }), expect: stat("505043", "threat", 1) },
  // 505043:B:2 printed: Give Me the Ring (trigger only when instructed): The Ring-lord gains turncoat until the end of the game. Attach The One Ring to Sauron, Claimed side faceup.
  { line: "505043:B:2", name: "Give Me the Ring: The One Ring attaches to Sauron", layout: { staging: [{ code: "505043", upgraded: true }, "505057"], claimed: [{ code: "505044", by: "dh1" }] }, act: announce("giveMeTheRing", undefined, { seat: 0 }), expect: attachedTo("505044", "505057") },
  // 505044:A:1 printed: Immune to non-Master player card effects.
  { line: "505044:A:1", name: "The One Ring is immune to non-Master player card effects", layout: { claimed: [{ code: "505044", by: "dh1" }] }, act: [], expect: flag("505044", "immuneToNonMasterPlayer") },
  // 505044:B:2 printed: Each character attacking the attached enemy cannot gain more than 5 Attack from a single card effect.
  { line: "505044:B:2", name: "the attached enemy holds the cap of 5 Attack gained from one card", layout: { staging: ["505022"], attached: [{ code: "505044", to: "505022", encounter: true, side: "B" }] }, act: [], expect: flag("505022", "attackGainCap5") },
  // 505044:B:3 printed: Forced: After attached enemy attacks you, retreat X. X is the amount of excess damage dealt by its attack.
  { line: "505044:B:3", name: "after the attached enemy attacks, retreat the excess damage", layout: { stage: "505007", side: "A", staging: ["505022"], attached: [{ code: "505044", to: "505022", encounter: true, side: "B" }] }, act: [announce("attackResolved", "505022", { seat: 0, amount: 3 })], expect: progressOn("505007", 3) },
  // 505048:A:1 printed: While Contested Courtyard is your active location, it gains: "Forced: After an enemy engages you, retreat 1." Travel: ...
  { line: "505048:A:1", name: "while it is the active location an enemy engaging you makes you retreat 1", layout: { stage: "505007", side: "A", active: "505048", staging: ["505022"] }, act: announce("engaged", undefined, { seat: 0, subject: "505022" }), expect: progressOn("505048", 1) },
  // 505049:A:1 printed: Travel: Raise your threat by 2. The Ring-lord player may exhaust The One Ring to ...
  { line: "505049:A:1", name: "Travel: the threat rises by 2", layout: { phase: "Travel", staging: ["505049"] }, act: travel("505049"), expect: threat(31) },
  // 505049:A:2 printed: Shadow: Discard an attachment you control.
  { line: "505049:A:2", name: "Shadow: an attachment you control is discarded", layout: { engaged: ["505022"], attached: [{ code: "attachment", to: "dh1" }] }, act: attack("505022", { shadow: "505049" }), expect: zone("attachment", "discard") },
  // 505050:A:1 printed: Guard Tower gets +X quest points. X is the Defense of the attached ally. Travel: Raise your threat by 2 and attach an ally from your hand to Guard Tower. ...
  { line: "505050:A:1", name: "Travel: the threat rises by 2 and an ally from the hand is attached", layout: { phase: "Travel", staging: ["505050"], hand: ["ally"] }, act: travel("505050"), expect: [threat(31), handCount(0)] },
  // 505051:A:1 printed: Travel: Raise your threat by 2. The Ring-lord player may exhaust The One Ring to ...
  { line: "505051:A:1", name: "Travel: the threat rises by 2", layout: { phase: "Travel", staging: ["505051"] }, act: travel("505051"), expect: threat(31) },
  // 505051:A:2 printed: Shadow: Either discard a Mount attachment you control, or attacking enemy gets +2 Attack.
  { line: "505051:A:2", name: "Shadow: with no Mount the attacking enemy gets +2 Attack", layout: { engaged: ["505022"] }, act: attack("505022", { shadow: "505051" }), expect: damageOn("dh1", 4) },
  // 505053:A:3 printed: Shadow: Attacking enemy gets +1 Attack (+3 Attack instead if you do not have an active location).
  { line: "505053:A:3", name: "Shadow: +1 Attack with an active location", layout: { engaged: ["505022"], active: "505045" }, act: attack("505022", { shadow: "505053" }), expect: damageOn("dh1", 3) },
  { line: "505053:A:3", name: "Shadow: +3 Attack with no active location", layout: { engaged: ["505022"] }, act: attack("505022", { shadow: "505053" }), expect: damageOn("dh1", 5) },
  // 505055:A:3 printed: Shadow: Either retreat 2 or attacking enemy makes an additional attack against you after this one.
  { line: "505055:A:3", name: "Shadow: retreat 2", layout: { stage: "505007", side: "A", engaged: ["505022"] }, act: [attack("505022", { shadow: "505055" }), answer("retreat")], expect: progressOn("505007", 2) },
  // 505056:A:1 printed: When Revealed: The last player retreats 5. That player may raise their threat by X and distribute X damage among characters they control to reduce that retreat value by X.
  { line: "505056:A:1", name: "When Revealed: the last player retreats 5", layout: { stage: "505007", side: "A" }, act: reveal("505056"), expect: progressOn("505007", 5) },
  // 505056:A:2 printed: Shadow: Attacking enemy gets +3 Attack. You may retreat by X to reduce this value by X.
  { line: "505056:A:2", name: "Shadow: the attacking enemy gets +3 Attack", layout: { engaged: ["505022"] }, act: attack("505022", { shadow: "505056" }), expect: damageOn("dh1", 5) },
  // 505057:A:1 printed: X is 10 plus 6 Per Player. Ring attachments cannot exhaust. Characters with 0 or 1 printed Willpower gain deserter (they lose their Traits).
  { line: "505057:A:1", name: "X is 10 plus 6 Per Player", layout: { staging: ["505057"] }, act: [], expect: stat("505057", "hitPoints", 16) },
  { line: "505057:A:1", name: "Ring attachments cannot exhaust", layout: { staging: ["505057"], claimed: [{ code: "505044", by: "dh1" }] }, act: [], expect: flag("505044", "cannotExhaust") },
  // 505057:A:2 printed: When Revealed: Trigger Give Me the Ring on The Dark Lord Beckons.
  { line: "505057:A:2", name: "When Revealed: Give Me the Ring is triggered", layout: { staging: [{ code: "505043", upgraded: true }], claimed: [{ code: "505044", by: "dh1" }] }, act: reveal("505057"), expect: attachedTo("505044", "505057") },
  // 505057:A:3 printed: When Sauron is destroyed, the players win the game.
  { line: "505057:A:3", name: "When Sauron is destroyed the players win", layout: { staging: ["505057"] }, act: announce("enemyDestroyed", "505057", { seat: 0 }), expect: won },
  // 505058:A:1 printed: If the effect below is canceled, the player who revealed this card raises their threat by 10.
  { line: "505058:A:1", name: "canceled: the revealer raises their threat by 10", layout: { staging: ["505058"] }, act: announce("revealed", "505058", { seat: 0, revealCanceled: true }), expect: threat(38) },
  // 505059:A:1 printed: If the effect below is canceled, the player who revealed this card raises their threat by 10.
  { line: "505059:A:1", name: "canceled: the revealer raises their threat by 10", layout: { staging: ["505059"] }, act: announce("revealed", "505059", { seat: 0, revealCanceled: true }), expect: threat(38) },
  // 505060:A:1 printed: If the effect below is canceled, the player who revealed this card raises their threat by 10.
  { line: "505060:A:1", name: "canceled: the revealer raises their threat by 10", layout: { staging: ["505060"] }, act: announce("revealed", "505060", { seat: 0, revealCanceled: true }), expect: threat(38) },
  // 505061:A:1 printed: If the effect below is canceled, the player who revealed this card raises their threat by 10.
  { line: "505061:A:1", name: "canceled: the revealer raises their threat by 10", layout: { staging: ["505061"] }, act: announce("revealed", "505061", { seat: 0, revealCanceled: true }), expect: threat(38) },
  // 505007:B:3 printed: Forced: After the last time token is removed from this stage, distribute X damage among characters in play. X is the amount of progress here. ... Advance to the next stage.
  { line: "505007:B:3", name: "the last time counter off: the progress becomes damage and the stage advances", layout: { stage: "505007", stages: ["505006", "505007", "505008"], progress: 2 }, act: [announce("lastTimeCounterRemoved", "505007")], expect: [damageOn("dh1", 2), zone("505008", "questStage")] },
  // 505008:A:1 printed: When Revealed: Shuffle the Wave 2 deck and the encounter discard pile into the encounter deck. Reveal the set-aside Villain card and make the Villain deck the current wave deck.
  { line: "505008:A:1", name: "When Revealed: the Wave 2 deck and the discard pile join the encounter deck", layout: { stage: "505008", side: "A", piles: { wave2Deck: ["07042", "07042"] }, discard: ["f0"] }, act: resolve("505008", "whenRevealed"), expect: [count("07042", "wave2Deck", 0), deckCount(3)] },
  // 505020:A:1 printed: Setup: Choose a starting hero (a Gondor hero, if able) and attach The One Ring to it, Tempting side faceup. Use The Mirror of Galadriel - Gondor encounter set to build the encounter deck. Flip this card over and add it to the staging area.
  { line: "505020:A:1", name: "Setup: The One Ring attaches to a hero and the objective flips into the staging area", layout: { setAside: ["505020"], staging: ["505044"] }, act: resolve("505020", "setup"), expect: zone("505020", "staging") },
  // 505020:B:1 printed: Each character gains the Gondor trait. Each character with the printed Gondor trait gets +1 hit point.
  { line: "505020:B:1", name: "each character gains the Gondor trait", layout: { staging: [{ code: "505020", upgraded: true }] }, act: [], expect: flag("dh1", "traitGondor") },
  // 505020:B:2 printed: Forced: After a Minas Tirith location is explored, place X Threat tokens here, where X is its printed Threat.
  { line: "505020:B:2", name: "a Minas Tirith location explored: its printed Threat in Threat tokens", layout: { staging: [{ code: "505020", upgraded: true }, "505045"] }, act: announce("locationExplored", undefined, { seat: null, subject: "505045" }), expect: stat("505020", "threat", 2) },
  // 506068:A:1 printed: Setup: To play easy mode, attach this card to Siege of Middle-earth.
  { line: "506068:A:1", name: "Setup: the card attaches to Siege of Middle-earth", layout: { setAside: ["506068"], staging: ["505019"] }, act: resolve("506068", "setup"), expect: attachedTo("506068", "505019") },
  // 506069:A:1 printed: Setup: Choose a starting hero (a Hobbit hero, if able) and attach The One Ring to it, Tempting side faceup. Use The Mirror of Galadriel - Shire encounter set to build the encounter deck. Flip this card over and add it to the staging area.
  { line: "506069:A:1", name: "Setup: the objective flips into the staging area", layout: { setAside: ["506069"], staging: ["505044"] }, act: resolve("506069", "setup"), expect: zone("506069", "staging") },
  // 506069:B:1 printed: Forced: After your active location is explored, place 2 Threat tokens here and retreat 2. The Ring-lord player may exhaust The One Ring to cancel the retreat 2.
  { line: "506069:B:1", name: "an active location explored: 2 Threat tokens on the objective", layout: { staging: [{ code: "506069", upgraded: true }, "506075"] }, act: announce("activeExplored", undefined, { seat: 0, subject: "506075" }), expect: stat("506069", "threat", 2) },
  // 506070:B:2 printed: Forced: After a Wight enemy attacks and does not destroy a character, either the defending player retreats 2 or that enemy cannot take damage until the end of the round.
  { line: "506070:B:2", name: "a Wight enemy attacks and destroys nothing: retreat 2", layout: { stage: "505007", side: "A", engaged: [{ code: "506070", seat: 0, upgraded: true }] }, act: [announce("attackResolved", "506070", { seat: 0, other: "dh1" }), answer("retreat")], expect: progressOn("505007", 2) },
  { line: "506070:B:2", name: "a Wight enemy attacks and destroys nothing: it cannot take damage this round", layout: { stage: "505007", side: "A", engaged: [{ code: "506070", seat: 0, upgraded: true }] }, act: [announce("attackResolved", "506070", { seat: 0, other: "dh1" }), answer("protect")], expect: flag("506070", "cannotTakeDamage") },
  // 506072:A:1 printed: Setup: Resolve after the Setup effect of the Scenario objective. Unattach The One Ring and attach it, Tempting side faceup, to Gandalf ... Flip this card over and add it to the staging area.
  { line: "506072:A:1", name: "Setup: the objective flips into the staging area and Gandalf is put into play as a hero", layout: { setAside: ["506072", "506087"], staging: ["505044"] }, act: resolve("506072", "setup"), expect: [zone("506072", "staging"), zone("506087", "heroes")] },
  // 506073:A:2 printed: Shadow: Place 1 Threat token on The Ring Stays in the Shire (place 3 tokens instead if you do not have an active location).
  { line: "506073:A:2", name: "Shadow: 3 Threat tokens with no active location", layout: { engaged: ["505022"], staging: ["506069"] }, act: attack("505022", { shadow: "506073" }), expect: stat("506069", "threat", 3) },
  { line: "506073:A:2", name: "Shadow: 1 Threat token with an active location", layout: { engaged: ["505022"], staging: ["506069"], active: "505045" }, act: attack("505022", { shadow: "506073" }), expect: stat("506069", "threat", 1) },
  // 506075:A:2 printed: Shadow: Either the Ring-lord player exhausts The One Ring, or the attacking enemy gets +3 Attack.
  { line: "506075:A:2", name: "Shadow: the attacking enemy gets +3 Attack", layout: { engaged: ["505022"] }, act: attack("505022", { shadow: "506075" }), expect: damageOn("dh1", 5) },
  { line: "506075:A:2", name: "Shadow: the Ring-lord player exhausts The One Ring", layout: { engaged: ["505022"], claimed: [{ code: "505044", by: "dh1" }] }, act: [attack("505022", { shadow: "506075" }), answer("exhaust")], expect: exhausted("505044") },
  // 506076:A:2 printed: Shadow: Retreat 2 (retreat 4 instead if you do not have an active location).
  { line: "506076:A:2", name: "Shadow: retreat 4 with no active location", layout: { stage: "505007", side: "A", engaged: ["505022"] }, act: attack("505022", { shadow: "506076" }), expect: progressOn("505007", 4) },
  { line: "506076:A:2", name: "Shadow: retreat 2 with an active location", layout: { stage: "505007", side: "A", engaged: ["505022"], active: "505045" }, act: attack("505022", { shadow: "506076" }), expect: progressOn("505045", 2) },
  // 506077:A:1 printed: Forced: After North Farthing becomes your active location, either exhaust a Ranger character you control, or search the encounter deck and discard pile for a copy of Wraiths from the North and reveal it. ...
  { line: "506077:A:1", name: "becomes the active location: Wraiths from the North is searched for", layout: { staging: ["506077"], deck: ["506083", "f0"] }, act: announce("becameActive", "506077", { seat: 0 }), expect: revealedBy("506083", 0) },
  // 506077:A:2 printed: Shadow: Either deal 1 damage to the defending character or retreat 2 (if you do not have an active location, do both instead).
  { line: "506077:A:2", name: "Shadow: with no active location, 1 damage and retreat 2", layout: { stage: "505007", side: "A", engaged: ["505022"] }, act: attack("505022", { shadow: "506077" }), expect: [damageOn("dh1", 3), progressOn("505007", 2)] },
  // 506078:A:2 printed: Shadow: Either deal 1 damage to the defending character or retreat 2 (if you do not have an active location, do both instead).
  { line: "506078:A:2", name: "Shadow: with no active location, 1 damage and retreat 2", layout: { stage: "505007", side: "A", engaged: ["505022"] }, act: attack("505022", { shadow: "506078" }), expect: [damageOn("dh1", 3), progressOn("505007", 2)] },
  // 506079:A:2 printed: Shadow: Either deal 1 damage to the defending character or retreat 2 (if you do not have an active location, do both instead).
  { line: "506079:A:2", name: "Shadow: with no active location, 1 damage and retreat 2", layout: { stage: "505007", side: "A", engaged: ["505022"] }, act: attack("505022", { shadow: "506079" }), expect: [damageOn("dh1", 3), progressOn("505007", 2)] },
  // 506080:A:2 printed: Shadow: Either deal 1 damage to the defending character or retreat 2 (if you do not have an active location, do both instead).
  { line: "506080:A:2", name: "Shadow: with no active location, 1 damage and retreat 2", layout: { stage: "505007", side: "A", engaged: ["505022"] }, act: attack("505022", { shadow: "506080" }), expect: [damageOn("dh1", 3), progressOn("505007", 2)] },
  // 506078:A:1 printed: Travel: Discard 2 random cards from your hand. You may search your deck or collection for an ally ...
  { line: "506078:A:1", name: "Travel: 2 random cards are discarded from the hand", layout: { phase: "Travel", staging: ["506078"], hand: ["filler", "filler", "filler"] }, act: [travel("506078"), answer("decline")], expect: handCount(1) },
  // 506079:A:1 printed: Travel: Exhaust all ready attachments you control. If you exhausted at least 3 attachments, you may search your deck for an Item attachment ...
  { line: "506079:A:1", name: "Travel: the ready attachments are exhausted", layout: { phase: "Travel", staging: ["506079"], attached: [{ code: "attachment", to: "dh1" }] }, act: resolve("506079", "travel"), expect: exhausted("attachment") },
  // 506080:A:1 printed: Travel: Raise your threat by 5. You may search your deck, collection, or unearned The Mirror of Galadriel boons for a unique Hobbit ally ...
  { line: "506080:A:1", name: "Travel: the threat rises by 5", layout: { phase: "Travel", staging: ["506080"] }, act: [travel("506080"), answer("decline")], expect: threat(34) },
  // 506081:A:2 printed: Shadow: The defending character is no longer defending this attack. You may exhaust a different character to declare it as the defender.
  { line: "506081:A:2", name: "Shadow: the defending character no longer defends", layout: { engaged: ["505022"] }, act: attack("505022", { shadow: "506081" }), expect: defender("dh1", false) },
  // 506087:B:1 printed: X is 8 plus 4 Per Player.
  { line: "506087:B:1", name: "X is the hit points of the Villain Gandalf", layout: { staging: [{ code: "506072", upgraded: true }], heroes: ["506087"], claimed: [{ code: "505044", by: "506087" }] }, act: [announce("gandalfFlip", undefined, { seat: 0 })], expect: stat("506087~villain", "hitPoints", 12) },
  // 506087:B:3 printed: While there are any printed allies with turncoat in play, Gandalf gains indestructible.
  { line: "506087:B:3", name: "a turned ally in play makes Gandalf indestructible", layout: { staging: [{ code: "506072", upgraded: true }, "ally~turned"], heroes: ["506087"], claimed: [{ code: "505044", by: "506087" }] }, act: [announce("gandalfFlip", undefined, { seat: 0 })], expect: flag("506087~villain", "indestructible") },
  // 506087:B:4 printed: When Gandalf is destroyed, the players win the game.
  { line: "506087:B:4", name: "When Gandalf is destroyed the players win", layout: { staging: [{ code: "506072", upgraded: true }], heroes: ["506087"], claimed: [{ code: "505044", by: "506087" }] }, act: [announce("gandalfFlip", undefined, { seat: 0 }), announce("enemyDestroyed", "506087~villain", { seat: 0 })], expect: won },
  // 506088:A:1 printed: Cannot be canceled.
  { line: "506088:A:1", name: "When Revealed: Gandalf attacks with the cost of the discarded card as +X Attack", layout: { engaged: [{ code: "506087~villain", seat: 0, upgraded: true }], deckOf: ["c3"] }, act: reveal("506088"), expect: [window("defense"), stat("506087~villain", "attack", 11)] },
  // 506088:A:2 printed: When Revealed: The player that revealed this card discards the top card of their deck. Gandalf makes an immediate attack against that player and gets +X Attack for this attack. X is the printed cost of the discarded card.
  { line: "506088:A:2", name: "When Revealed: the top card is discarded and Gandalf attacks", layout: { engaged: [{ code: "506087~villain", seat: 0, upgraded: true }], deckOf: ["c3"] }, act: reveal("506088"), expect: zone("c3", "discard") },
  // 506089:A:1 printed: Cannot be canceled.
  { line: "506089:A:1", name: "When Revealed: 2 engaged enemies get +3 Attack and attack at once", layout: { engaged: ["505022", "505023"] }, act: reveal("506089"), expect: [window("defense"), stat("505022", "attack", 7)] },
  // 506090:A:1 printed: Cannot be canceled.
  { line: "506090:A:1", name: "When Revealed: 4 damage to a hero, 3 random cards discarded, threat up by 5", layout: { hand: ["filler", "filler", "filler"] }, act: reveal("506090"), expect: [damageOn("dh1", 4), handCount(0), threat(33)] },
  // 506090:A:2 printed: When Revealed: The player that revealed this card must deal 4 damage to a hero they control, discard 3 random cards from their hand, and raise their threat by 5.
  { line: "506090:A:2", name: "When Revealed: the threat rises by 5", layout: { hand: ["filler", "filler", "filler"] }, act: reveal("506090"), expect: threat(33) },
  // 506091:A:1 printed: Cannot be canceled.
  { line: "506091:A:1", name: "When Revealed: the enemy with the highest Attack is searched for and revealed", layout: { deck: ["505022", "505033", "f0"] }, act: reveal("506091"), expect: zone("505033", "staging") },
  // 506075:A:1 printed: Travel: Retreat 5. You may exhaust any number of characters to reduce this retreat value by their combined Defense.
  { line: "506075:A:1", name: "Travel: retreat 5", layout: { stage: "505007", side: "A", staging: ["506075"], exhaustedCards: ["dh1", "dh2", "dh3"] }, act: resolve("506075", "travel"), expect: progressOn("505007", 5) },
  // 506082:A:2 printed: Shadow: For each attachment on the defending character, discard it or retreat 2.
  { line: "506082:A:2", name: "Shadow: for each attachment on the defender, the player may discard it", layout: { engaged: ["505022"], attached: [{ code: "attachment", to: "dh1" }] }, act: [attack("505022", { shadow: "506082" }), answer("discard")], expect: zone("attachment", "discard") },
  // 506083:A:2 printed: Shadow: +1 Attack.
  { line: "506083:A:2", name: "Shadow: the attacker gets +1 Attack", layout: { engaged: ["505022"] }, act: attack("505022", { shadow: "506083" }), expect: damageOn("dh1", 3) },
  // 506084:A:2 printed: Shadow: +1 Attack.
  { line: "506084:A:2", name: "Shadow: the attacker gets +1 Attack", layout: { engaged: ["505022"] }, act: attack("505022", { shadow: "506084" }), expect: damageOn("dh1", 3) },
  // 506085:A:2 printed: Shadow: +1 Attack.
  { line: "506085:A:2", name: "Shadow: the attacker gets +1 Attack", layout: { engaged: ["505022"] }, act: attack("505022", { shadow: "506085" }), expect: damageOn("dh1", 3) },
  // 506086:A:2 printed: Shadow: +1 Attack.
  { line: "506086:A:2", name: "Shadow: the attacker gets +1 Attack", layout: { engaged: ["505022"] }, act: attack("505022", { shadow: "506086" }), expect: damageOn("dh1", 3) },
];

if (ROWS.length > 0) cardSpecs("the-mirror-of-galadriel", ROWS);
else describe("the-mirror-of-galadriel card specs", () => it.todo("a row for each record whose behaviour needs a game moment"));
