// Rules: rr.forced, rr.response, rr.reveal, rr.shadow-effects, rr.lasting-effects, rr.explored, rr.triggered-ability, rr.quest-advancement, rr.first-player, alep.middle-earth-map, alep.exploring-middle-earth, alep.investigate-rumors, alep.faq-the-nine-are-abroad-revealing, alep.faq-501014, alep.modes-the-nine-are-abroad (data/rules/entries.json); docs/scenarios/alep-standalone-scenarios/the-nine-are-abroad.md (Readings).
import { describe, it } from "vitest";

import { announce, answer, attack, cardSpecs, attachedTo, attackersOf, classFlag, count, damageOn, defend, endPhase, endRound, exhausted, flag, handCount, offers, revealedBy, progressOn, quest, resolve, respond, resourcesOn, reveal, side, stat, threat, won, notWon, zone, type Row } from "../../../../test/harness/card-spec.ts";
import type { Layout } from "../../../../test/harness/scene-kit.ts";

// Card specs for The Nine are Abroad (alep-standalone-scenarios part 2): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards).
// `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests). The map is the layout key `regions`: the group's current region is Eriador
// (501005, the region of the grid with Arnor to its north, Mirkwood to its east, Enedwaith to its south and Harlindon to its west) unless a row says otherwise. The lines whose records do nothing in a game of one group, and the engine checks
// of the family (who acts, which player an effect names), are tests of `lines.test.ts`.
const ARNOR = "501002";
const HARLINDON = "501004";
const ERIADOR = "501005";
const MIRKWOOD = "501006";
const ENEDWAITH = "501007";
// The table of a row: quest stage 1B, the map with the group on Eriador; `more` adds to the layout.
const map = (more: Layout = {}, regions: NonNullable<Layout["regions"]> = { current: ERIADOR }): Layout => ({ stage: "501011", regions, ...more });
const ROWS: readonly Row[] = [
  // 501011 Search for the Nine.
  // 501011:B:2 printed: When the number of Nazgûl enemies in play matches the number of groups, advance to stage 2A at the end of the current phase.
  { line: "501011:B:2", name: "with a Nazgûl enemy in play (one group) the quest advances to stage 2A at the end of the phase", layout: map({ staging: ["501018"], setAside: ["501013"], play: ["501014"] }, { current: ERIADOR, nazgul: ["501018"] }), act: announce("endOfPhase", undefined, { seat: null, phase: "Quest" }), expect: [zone("501012", "questStage")] },

  // 501012 To Mordor We Will Send Them.
  // 501012:A:1 printed: When Revealed: Remove all resource tokens from each region. Flip Shadows of Terror over, Found side faceup. Attach the set aside Chief of the Nine objective to the Nazgûl enemy that entered play last. That enemy is "the Witch-king". If there are other groups, take a moment to strategize with them about who will handle each Nazgûl enemy.
  { line: "501012:A:1", name: "When Revealed: every token leaves the map, Shadows of Terror flips and Chief of the Nine attaches to the Nazgûl enemy placed last", layout: map({ stage: "501012", side: "A", staging: ["501018", "501019"], setAside: ["501013"], play: ["501014"] }, { current: ERIADOR, tokens: { "501001": 2, [ERIADOR]: 1 }, nazgul: ["501018", "501019"] }), act: resolve("501012", "whenRevealed"), expect: [resourcesOn("501001", 0), resourcesOn(ERIADOR, 0), side("501014", "B"), attachedTo("501013", "501019")] },
  // 501012:B:3 printed: If there are no Nazgûl enemies in play, the players win the game.
  { line: "501012:B:3", name: "with no Nazgûl enemy in play the players win", layout: map({ stage: "501012", staging: ["f0"] }), act: endPhase, expect: [won] },

  // 501013 Chief of the Nine, attached to the Witch-king (the Nazgûl enemy placed last).
  // 501013:A:1 printed: The Witch-king gets +5 Threat, +2 Attack, and its attacks are immune to sentinel. Your group cannot deal it more than 5 Per Player damage per round, and it cannot be defeated while there are other Nazgûl enemies in play.
  { line: "501013:A:1", name: "the Witch-king gets +5 Threat and +2 Attack, its attacks are immune to sentinel and it takes at most 5 damage a round (one player)", layout: map({ stage: "501012", staging: ["501018"], attached: [{ code: "501013", to: "501018" }] }), act: [], expect: [stat("501018", "threat", 5), stat("501018", "attack", 8), flag("501018", "immuneToSentinel"), stat("501018", "damageCap", 5)] },
  { line: "501013:A:1", name: "with two players the Witch-king takes at most 10 damage a round", layout: map({ stage: "501012", seats: 2, staging: ["501018"], attached: [{ code: "501013", to: "501018" }] }), act: [], expect: [stat("501018", "damageCap", 10)] },
  { line: "501013:A:1", name: "with another Nazgûl enemy in play the Witch-king cannot be defeated", layout: map({ stage: "501012", staging: ["501018", "501019"], attached: [{ code: "501013", to: "501018" }] }), act: [], expect: [flag("501018", "indestructible"), flag("501019", "indestructible", false)] },
  // 501013:A:2 printed: Instead of its printed hit points, the Witch-king has 10 hit points for each group, plus 5 hit points for each player among all groups.
  { line: "501013:A:2", name: "the Witch-king has 10 hit points and 5 for the one player: 15", layout: map({ stage: "501012", staging: ["501018"], attached: [{ code: "501013", to: "501018" }] }), act: [], expect: [stat("501018", "hitPoints", 15)] },

  // 501014 Shadows of Terror.
  // 501014:A:1 printed: Nazgûl enemies are immune to player card effects and cannot be optionally engaged.
  { line: "501014:A:1", name: "Nazgûl enemies are immune to player card effects in every zone and cannot be optionally engaged", layout: map({ play: ["501014"], staging: ["501018"] }), act: [], expect: [flag("table", "nazgulImmuneAnywhere"), flag("501018", "cannotBeOptionallyEngaged")] },
  // 501014:A:2 printed: Forced: The first time a Nazgûl enemy is revealed each round, the first player must trigger its shadow effect.
  { line: "501014:A:2", name: "Forced: the first Nazgûl enemy revealed in a round has its shadow effect triggered for the first player: threat +1, and no more for the second", layout: map({ play: ["501014"], deck: ["f0", "f0", "f0", "f0"] }), act: [reveal("501018"), reveal("501019")], expect: [threat(29)] },
  // 501014:B:1 printed: Nazgûl enemies are immune to player card effects and cannot be optionally engaged. Nazgûl enemies on your current region are considered to be engaged with each player.
  { line: "501014:B:1", name: "the Nazgûl enemy on the current region is considered engaged with each player and cannot be engaged, the one off it is not", layout: map({ play: [{ code: "501014", upgraded: true }], staging: ["501018", "501019"] }, { current: ERIADOR, at: { "501018": ERIADOR, "501019": MIRKWOOD } }), act: [], expect: [flag("501018", "engagedWithAll"), flag("501018", "cannotBeEngaged"), flag("501018", "attackableByAny"), flag("501019", "engagedWithAll", false), flag("table", "nazgulImmuneAnywhere")] },
  // 501014:B:2 printed: Forced: After a Nazgûl enemy attacks, it triggers its own shadow effect.
  { line: "501014:B:2", name: "Forced: after a Nazgûl enemy attacks the player it triggers its own shadow effect: the First Rider raises their threat by 1", layout: map({ play: [{ code: "501014", upgraded: true }], threat: [30, 30], deck: ["f0", "f0"] }), act: [attack("501018", { undefended: true })], expect: [threat(31)] },
  // 501014:B:3 printed: Forced: At the end of the round, each player triggers the Witch-king's shadow effect.
  { line: "501014:B:3", name: "Forced: at the end of the round each player triggers the Witch-king's shadow effect (the First Rider raises their threat by 1)", layout: map({ play: [{ code: "501014", upgraded: true }], staging: ["501018"], attached: [{ code: "501013", to: "501018", encounter: true }], threat: [30, 30] }, { current: ERIADOR, nazgul: ["501018"] }), act: announce("endOfRound", undefined, { seat: null }), expect: [threat(31)] },

  // 501015 Dúnedain Tracker.
  // 501015:A:1 printed: Cannot quest. If Dúnedain Tracker leaves play, remove it from the game.
  { line: "501015:A:1", name: "the Tracker cannot quest and is removed from the game when it leaves play", layout: map({ play: ["501015"] }), act: [], expect: [flag("501015", "cannotQuest"), flag("501015", "removedWhenLeavesPlay")] },
  // 501015:A:2 printed: Planning Action: Exhaust Dúnedain Tracker to reveal the bottommost location in the encounter discard pile.
  { line: "501015:A:2", name: "Planning Action: the bottommost location of the encounter discard pile is revealed", layout: map({ play: ["501015"], phase: "Planning", discard: ["501040", "501041"] }), act: resolve("501015", "action"), expect: [zone("501040", "staging"), zone("501041", "encounterDiscard")] },
  // 501015:A:3 printed: Action: Discard Dúnedain Tracker to move 1 resource token from your current region to a neighboring region.
  { line: "501015:A:3", name: "Action: a token moves from the current region to the neighboring region the player chooses", layout: map({ play: ["501015"] }, { current: ERIADOR, tokens: { [ERIADOR]: 1 } }), act: [resolve("501015", "action"), answer(ARNOR)], expect: [resourcesOn(ERIADOR, 0), resourcesOn(ARNOR, 1)] },
  // 501018 The First Rider.
  // 501018:A:1 printed: When Revealed: This card gains surge. Discard this card.
  { line: "501018:A:1", name: "When Revealed: it gains surge (the next card is revealed) and is discarded", layout: map({ deck: ["f0", "f0"] }), act: reveal("501018"), expect: [zone("501018", "encounterDiscard"), revealedBy("f0", 0)] },
  // 501018:A:2 printed: Rumor: Each player must trigger this card's shadow effect. Choose either the region east or west of your current region and place 1 resource token on it.
  { line: "501018:A:2", name: "Rumor: each player triggers the shadow effect, then the group places 1 token on the region it chooses", layout: map(), act: [resolve("501018", "triggered"), answer("501006")], expect: [threat(29), resourcesOn("501006", 1)] },
  // 501018:A:3 printed: Shadow: Raise your threat by 1.
  { line: "501018:A:3", name: "Shadow effect", layout: map({ threat: [30, 30] }), act: [attack("f0", { shadow: "501018", undefended: true })], expect: [threat(31)] },

  // 501019 The Second Rider.
  // 501019:A:1 printed: When Revealed: This card gains surge. Discard this card.
  { line: "501019:A:1", name: "When Revealed: it gains surge (the next card is revealed) and is discarded", layout: map({ deck: ["f0", "f0"] }), act: reveal("501019"), expect: [zone("501019", "encounterDiscard"), revealedBy("f0", 0)] },
  // 501019:A:2 printed: Rumor: Each player must trigger this card's shadow effect. Choose either the region north or south of your current region and place 1 resource token on it.
  { line: "501019:A:2", name: "Rumor: each player triggers the shadow effect, then the group places 1 token on the region it chooses", layout: map({ heroResources: 2 }), act: [resolve("501019", "triggered"), answer("501002")], expect: [resourcesOn("dh1", 1), resourcesOn("501002", 1)] },
  // 501019:A:3 printed: Shadow: Discard 1 resource from the pool of each hero you control.
  { line: "501019:A:3", name: "Shadow effect", layout: map({ heroResources: 2 }), act: [attack("f0", { shadow: "501019", undefended: true })], expect: [resourcesOn("dh1", 1)] },

  // 501020 The Third Rider.
  // 501020:A:1 printed: When Revealed: This card gains surge. Discard this card.
  { line: "501020:A:1", name: "When Revealed: it gains surge (the next card is revealed) and is discarded", layout: map({ deck: ["f0", "f0"] }), act: reveal("501020"), expect: [zone("501020", "encounterDiscard"), revealedBy("f0", 0)] },
  // 501020:A:2 printed: Rumor: Each player must trigger this card's shadow effect. Choose either the region northeast or southwest of your current region and place 1 resource token on it.
  { line: "501020:A:2", name: "Rumor: each player triggers the shadow effect, then the group places 1 token on the region it chooses", layout: map(), act: [resolve("501020", "triggered"), answer("dh1")], expect: [exhausted("dh1"), resourcesOn("501003", 1)] },
  // 501020:A:3 printed: Shadow: Exhaust 1 hero you control.
  { line: "501020:A:3", name: "Shadow effect", layout: map(), act: [attack("f0", { shadow: "501020", undefended: true }), answer("dh1")], expect: [exhausted("dh1")] },

  // 501021 The Fourth Rider.
  // 501021:A:1 printed: When Revealed: This card gains surge. Discard this card.
  { line: "501021:A:1", name: "When Revealed: it gains surge (the next card is revealed) and is discarded", layout: map({ deck: ["f0", "f0"] }), act: reveal("501021"), expect: [zone("501021", "encounterDiscard"), revealedBy("f0", 0)] },
  // 501021:A:2 printed: Rumor: Each player must trigger this card's shadow effect. Choose either the region southeast or northwest of your current region and place 1 resource token on it.
  { line: "501021:A:2", name: "Rumor: each player triggers the shadow effect, then the group places 1 token on the region it chooses", layout: map({ hand: ["filler", "filler"] }), act: [resolve("501021", "triggered"), answer("501008")], expect: [handCount(1), resourcesOn("501008", 1)] },
  // 501021:A:3 printed: Shadow: Discard 1 random card from your hand.
  { line: "501021:A:3", name: "Shadow effect", layout: map({ hand: ["filler", "filler"] }), act: [attack("f0", { shadow: "501021", undefended: true })], expect: [handCount(1)] },

  // 501022 The Fifth Rider.
  // 501022:A:1 printed: When Revealed: This card gains surge. Discard this card.
  { line: "501022:A:1", name: "When Revealed: it gains surge (the next card is revealed) and is discarded", layout: map({ deck: ["f0", "f0"] }), act: reveal("501022"), expect: [zone("501022", "encounterDiscard"), revealedBy("f0", 0)] },
  // 501022:A:2 printed: Rumor: Each player must trigger this card's shadow effect. Choose either the region north or south of your current region and place 1 resource token on it.
  { line: "501022:A:2", name: "Rumor: each player triggers the shadow effect, then the group places 1 token on the region it chooses", layout: map(), act: [resolve("501022", "triggered"), answer("dh1"), answer("501007")], expect: [damageOn("dh1", 2), resourcesOn("501007", 1)] },
  // 501022:A:3 printed: Shadow: Deal 2 damage to a character you control.
  { line: "501022:A:3", name: "Shadow effect", layout: map(), act: [attack("f0", { shadow: "501022" }), defend("dh1"), answer("dh1")], expect: [damageOn("dh1", 2)] },

  // 501023 The Sixth Rider.
  // 501023:A:1 printed: When Revealed: This card gains surge. Discard this card.
  { line: "501023:A:1", name: "When Revealed: it gains surge (the next card is revealed) and is discarded", layout: map({ deck: ["f0", "f0"] }), act: reveal("501023"), expect: [zone("501023", "encounterDiscard"), revealedBy("f0", 0)] },
  // 501023:A:2 printed: Rumor: Each player must trigger this card's shadow effect. Choose either the region east or west of your current region and place 1 resource token on it.
  { line: "501023:A:2", name: "Rumor: each player triggers the shadow effect, then the group places 1 token on the region it chooses", layout: map({ attached: [{ code: "attachment", to: "dh1" }] }), act: [resolve("501023", "triggered"), answer("501006")], expect: [count("attachment", "discard", 1), resourcesOn("501006", 1)] },
  // 501023:A:3 printed: Shadow: Discard an attachment you control.
  { line: "501023:A:3", name: "Shadow effect", layout: map({ attached: [{ code: "attachment", to: "dh1" }] }), act: [attack("f0", { shadow: "501023", undefended: true })], expect: [count("attachment", "discard", 1)] },

  // 501024 The Seventh Rider.
  // 501024:A:1 printed: When Revealed: This card gains surge. Discard this card.
  { line: "501024:A:1", name: "When Revealed: it gains surge (the next card is revealed) and is discarded", layout: map({ deck: ["f0", "f0"] }), act: reveal("501024"), expect: [zone("501024", "encounterDiscard"), revealedBy("f0", 0)] },
  // 501024:A:2 printed: Rumor: Each player must trigger this card's shadow effect. Choose either the region northeast or southwest of your current region and place 1 resource token on it.
  { line: "501024:A:2", name: "Rumor: each player triggers the shadow effect, then the group places 1 token on the region it chooses", layout: map({ play: ["ally"] }), act: [resolve("501024", "triggered")], expect: [exhausted("ally"), damageOn("ally", 1), resourcesOn("501003", 1)] },
  // 501024:A:3 printed: Shadow: Choose 1 ready ally you control. Exhaust it and deal 1 damage to it.
  { line: "501024:A:3", name: "Shadow effect", layout: map({ play: ["ally"] }), act: [attack("f0", { shadow: "501024" }), defend("dh1")], expect: [exhausted("ally"), damageOn("ally", 1)] },

  // 501025 The Eighth Rider.
  // 501025:A:1 printed: When Revealed: This card gains surge. Discard this card.
  { line: "501025:A:1", name: "When Revealed: it gains surge (the next card is revealed) and is discarded", layout: map({ deck: ["f0", "f0"] }), act: reveal("501025"), expect: [zone("501025", "encounterDiscard"), revealedBy("f0", 0)] },
  // 501025:A:2 printed: Rumor: Each player must trigger this card's shadow effect. Choose either the region southeast or northwest of your current region and place 1 resource token on it.
  { line: "501025:A:2", name: "Rumor: each player triggers the shadow effect, then the group places 1 token on the region it chooses", layout: map({ deckOf: ["ally"], play: ["ally"] }), act: [resolve("501025", "triggered"), answer("501008")], expect: [count("ally", "discard", 2), resourcesOn("501008", 1)] },
  // 501025:A:3 printed: Shadow: Discard the top card of your deck, then discard 1 copy of that card from play.
  { line: "501025:A:3", name: "Shadow effect", layout: map({ deckOf: ["ally"], play: ["ally"] }), act: [attack("f0", { shadow: "501025", undefended: true })], expect: [count("ally", "discard", 2)] },

  // 501026 The Ninth Rider.
  // 501026:A:1 printed: When Revealed: This card gains surge. Discard this card.
  { line: "501026:A:1", name: "When Revealed: it gains surge (the next card is revealed) and is discarded", layout: map({ deck: ["f0", "f0"] }), act: reveal("501026"), expect: [zone("501026", "encounterDiscard"), revealedBy("f0", 0)] },
  // 501026:A:2 printed: Rumor: Each player must trigger this card's shadow effect. Place 1 resource token on your current region.
  { line: "501026:A:2", name: "Rumor: each player triggers the shadow effect, then the group places 1 token on the region it chooses", layout: map({ deck: ["f3"] }), act: [resolve("501026", "triggered")], expect: [zone("f3", "engaged"), resourcesOn("501005", 1)] },
  // 501026:A:3 printed: Shadow: Discard the top card of the encounter deck. If it is a non-unique enemy, engage it.
  { line: "501026:A:3", name: "Shadow effect", layout: map({ deck: ["f3", "f0"] }), act: [attack("f0", { shadow: "501026", undefended: true })], expect: [zone("f3", "engaged")] },


  // 501027 Johnny Goblin-fingers.
  // 501027:A:2 printed: Forced: When Johnny Goblin-fingers is defeated, your group investigates rumors.
  { line: "501027:A:2", name: "Forced: when Johnny is defeated the group investigates rumors (a ready character exhausts)", layout: map({ engaged: ["501027"], deck: ["f0", "f0", "f0", "f0"] }), act: announce("enemyDestroyed", "501027"), expect: [exhausted("dh1")] },
  // 501027:A:3 printed: Shadow: Reveal Johnny Goblin-fingers.
  { line: "501027:A:3", name: "Shadow: Johnny is revealed and joins the staging area", layout: map({ deck: ["f0"] }), act: attack("f0", { shadow: "501027", undefended: true }), expect: [zone("501027", "staging")] },

  // 501028 Pursuing Wargs.
  // 501028:A:2 printed: Pursuing Wargs cannot take combat damage unless it has been dealt a shadow card with a shadow effect this round.
  { line: "501028:A:2", name: "it takes no combat damage until a shadow card with a shadow effect is dealt to it", layout: map({ engaged: ["501028"] }), act: [], expect: [flag("501028", "combatDamageCanceled")] },
  { line: "501028:A:2", name: "dealt a shadow card with a shadow effect (and a blank one) it takes combat damage for the rest of the round", layout: map({ deck: ["f0", "f0"], engaged: ["501028"] }), act: attack("501028", { shadow: "501046", undefended: true }), expect: [flag("501028", "shadowEffectDealt"), flag("501028", "combatDamageCanceled", false)] },
  // 501028:A:3 printed: Shadow: Engage Pursuing Wargs.
  { line: "501028:A:3", name: "Shadow: the Wargs engage the defending player", layout: map(), act: attack("f0", { shadow: "501028", undefended: true }), expect: [zone("501028", "engaged")] },

  // 501029 Roaming Easterling.
  // 501029:A:2 printed: If Roaming Easterling did not enter play this round, it gets +2 Attack.
  { line: "501029:A:2", name: "it gets +2 Attack when it did not enter play this round", layout: map({ staging: ["501029"] }), act: [], expect: [stat("501029", "attack", 5)] },
  // 501029:A:3 printed: Rumor: The first player engages this enemy. Choose either the region north or south of your current region and place 1 resource token on it.
  { line: "501029:A:3", name: "Rumor: the first player engages it, and the group places 1 token north or south of the current region", layout: map({ staging: ["501029"] }), act: [resolve("501029", "triggered"), answer(ARNOR)], expect: [zone("501029", "engaged"), resourcesOn(ARNOR, 1)] },

  // 501030 South Downs Troll.
  // 501030:A:2 printed: Excess combat damage dealt by South Downs Troll must be assigned as an increase to your threat.
  { line: "501030:A:2", name: "excess combat damage raises the defending player's threat", layout: map({ threat: [30, 30], play: ["ally"] }), act: [attack("501030"), defend("ally")], expect: [threat(33)] },
  // 501030:A:3 printed: Shadow: Attacking enemy gets +1 Attack. If this attack destroys a character, attacking enemy makes an additional attack against you.
  { line: "501030:A:3", name: "Shadow: the attacker gets +1 Attack, and when the attack destroys a character it makes an additional attack against you", layout: map({ play: [{ code: "ally", damage: 1 }], deck: ["f0", "f0"] }), act: [attack("f0", { shadow: "501030" }), defend("ally")], expect: [zone("ally", "discard"), attackersOf("dh2", ["f0"])] },

  // 501031 Barrow-wight.
  // 501031:A:2 printed: Characters attacking or defending Barrow-wight use their Willpower in place of their Attack and Defense.
  { line: "501031:A:2", name: "characters attacking it use their Willpower in place of their Attack", layout: map({ staging: ["501031"] }), act: [], expect: [flag("501031", "attackedByWillpower")] },
  // 501031:A:3 printed: Rumor: The first player engages this enemy. Choose either the region east or west of your current region and place 1 resource token on it.
  { line: "501031:A:3", name: "Rumor: the first player engages it, and the group places 1 token east or west of the current region", layout: map({ staging: ["501031"] }), act: [resolve("501031", "triggered"), answer(MIRKWOOD)], expect: [zone("501031", "engaged"), resourcesOn(MIRKWOOD, 1)] },

  // 501032 Dunlending Warband.
  // 501032:A:2 printed: X is the number of cards in the hand of the player with the greatest number of cards in their hand.
  { line: "501032:A:2", name: "X, its Attack and its hit points, is the most cards any player holds in hand", layout: map({ staging: ["501032"], hand: ["filler", "filler", "filler"] }), act: [], expect: [stat("501032", "attack", 3), stat("501032", "hitPoints", 3)] },
  // 501032:A:3 printed: Shadow: Deal 1 damage to the defending character.
  { line: "501032:A:3", name: "Shadow: 1 damage to the defending character", layout: map(), act: [attack("f0", { shadow: "501032" }), defend("dh1")], expect: [damageOn("dh1", 1)] },

  // 501033 Morgul Scout.
  // 501033:A:2 printed: Forced: After Morgul Scout is destroyed, reveal an encounter card.
  { line: "501033:A:2", name: "Forced: after it is destroyed an encounter card is revealed", layout: map({ engaged: ["501033"], deck: ["f3"] }), act: announce("enemyDestroyed", "501033"), expect: [revealedBy("f3", 0)] },
  // 501033:A:3 printed: Rumor: The first player engages this enemy. Choose either the region northeast or southwest of your current region and place 1 resource token on it.
  { line: "501033:A:3", name: "Rumor: the first player engages it, and the group places 1 token northeast of the current region", layout: map({ staging: ["501033"] }), act: resolve("501033", "triggered"), expect: [zone("501033", "engaged"), resourcesOn("501003", 1)] },

  // 501034 Anfalas Pillager.
  // 501034:A:1 printed: While not engaged, place this card on The Outlands. Anfalas Pillager gets +1 Defense for each resource token on it.
  { line: "501034:A:1", name: "it gets +1 Defense for each resource token on it", layout: map({ staging: [{ code: "501034", resources: 2 }] }), act: [], expect: [stat("501034", "defense", 5)] },
  // 501034:A:2 printed: Forced: After Anfalas Pillager attacks, move 1 resource from a hero you control to Anfalas Pillager.
  { line: "501034:A:2", name: "Forced: after it attacks 1 resource moves from a hero you control to it", layout: map({ heroResources: 1 }), act: [attack("501034", { undefended: true }), answer("dh1")], expect: [resourcesOn("501034", 1)] },
  // 501034:A:3 printed: Rumor: The first player engages this enemy. Choose either the region southeast or northwest of your current region and place 1 resource token on it.
  { line: "501034:A:3", name: "Rumor: the first player engages it, and the group places 1 token southeast or northwest of the current region", layout: map({ staging: ["501034"] }), act: [resolve("501034", "triggered"), answer("501008")], expect: [zone("501034", "engaged"), resourcesOn("501008", 1)] },

  // 501035 Gladden Fields.
  // 501035:A:1 printed: Forced: After this card enters play, place it on Mirkwood. Then, raise each player's threat by 2.
  { line: "501035:A:1", name: "Forced: after it enters play each player raises their threat by 2", layout: map({ staging: ["501035"], threat: [30, 30] }), act: announce("addedToStaging", "501035"), expect: [threat(32)] },
  // 501035:A:2 printed: Forced: After Gladden Fields is explored, choose a group. If you are in stage 1, place 1 resource token on that group's Mirkwood region. Then, your group investigates rumors.
  { line: "501035:A:2", name: "Forced: after it is explored, in stage 1, 1 token goes on Mirkwood and the group investigates rumors", layout: map({ staging: ["501035"], deck: ["f0", "f0", "f0", "f0"] }), act: announce("leftPlay", "501035", { explored: true }), expect: [resourcesOn(MIRKWOOD, 1), exhausted("dh1")] },
  // 501035:A:3 printed: Shadow: Attacking enemy gets +1 Attack.
  { line: "501035:A:3", name: "Shadow: the attacking enemy gets +1 Attack", layout: map(), act: attack("f0", { shadow: "501035", undefended: true }), expect: [damageOn("dh1", 2)] },

  // 501036 Icebay of Forochel.
  // 501036:A:1 printed: Forced: After this card enters play, place it on The Blue Mountains. Then, the first player must discard the highest cost attachment they control.
  { line: "501036:A:1", name: "Forced: after it enters play the first player discards the highest cost attachment they control", layout: map({ staging: ["501036"], attached: [{ code: "attachment", to: "dh1" }] }), act: announce("addedToStaging", "501036"), expect: [count("attachment", "discard", 1)] },
  // 501036:A:2 printed: Forced: After Icebay of Forochel is explored, choose a group. Reduce each player's threat in that group by 5. Then, your group investigates rumors.
  { line: "501036:A:2", name: "Forced: after it is explored each player's threat falls by 5 and the group investigates rumors", layout: map({ staging: ["501036"], threat: [33, 33], deck: ["f0", "f0", "f0", "f0"] }), act: announce("leftPlay", "501036", { explored: true }), expect: [threat(28), exhausted("dh1")] },

  // 501037 The Carrock.
  // 501037:A:1 printed: Forced: After this card enters play, place it on Rhovanion. Then, each player must exhaust 1 non-Creature character they control.
  { line: "501037:A:1", name: "Forced: after it enters play each player exhausts 1 non-Creature character they control", layout: map({ staging: ["501037"] }), act: [announce("addedToStaging", "501037"), answer("dh1")], expect: [exhausted("dh1"), exhausted("dh2", false)] },
  // 501037:A:2 printed: Forced: When The Carrock is explored, choose a group. That group may move from their current region to any other region in their map. Then, your group investigates rumors.
  { line: "501037:A:2", name: "Forced: after it is explored the group may move to another region, then investigates rumors", layout: map({ staging: ["501037"], deck: ["f0", "f0", "f0", "f0"] }), act: [announce("leftPlay", "501037", { explored: true }), answer(HARLINDON)], expect: [exhausted("dh1")] },

  // 501038 Old Púkel Land.
  // 501038:A:1 printed: Forced: After this card enters play, place it on The Outlands. Then, discard 1 resource from each hero in play.
  { line: "501038:A:1", name: "Forced: after it enters play 1 resource is discarded from each hero in play", layout: map({ staging: ["501038"], heroResources: 2 }), act: announce("addedToStaging", "501038"), expect: [resourcesOn("dh1", 1), resourcesOn("dh2", 1)] },
  // 501038:A:2 printed: Forced: When Old Púkel Land is explored, choose a group. Add 6 progress to that group's main quest for each player in that group (bypassing any active locations). Then, your group investigates rumors.
  { line: "501038:A:2", name: "Forced: after it is explored 6 progress go on the main quest, an active location takes none, then the group investigates rumors", layout: map({ staging: ["501038", "501041"], deck: ["f0", "f0", "f0", "f0"] }, { current: ERIADOR, at: { "501041": ERIADOR } }), act: announce("leftPlay", "501038", { explored: true }), expect: [progressOn("501011", 6), progressOn("501041", 0), exhausted("dh1")] },

  // 501039 Paths of the Dead.
  // 501039:A:1 printed: Forced: After this card enters play, place it on Rohan. Then, for each non-Noble hero in play, its controller must either exhaust it or deal 1 damage to it.
  { line: "501039:A:1", name: "Forced: after it enters play each non-Noble hero is exhausted or takes 1 damage, its controller chooses", layout: map({ staging: ["501039"] }), act: [announce("addedToStaging", "501039"), answer("exhaust"), answer("damage")], expect: [exhausted("dh1"), damageOn("dh2", 1)] },
  // 501039:A:2 printed: Forced: After Paths of the Dead is explored, choose a group. Deal 2 damage to all enemies engaged with that group's players. Then, your group investigates rumors.
  { line: "501039:A:2", name: "Forced: after it is explored 2 damage go on each enemy engaged with the players, then the group investigates rumors", layout: map({ staging: ["501039"], engaged: ["f3"], deck: ["f0", "f0", "f0", "f0"] }), act: announce("leftPlay", "501039", { explored: true }), expect: [damageOn("f3", 2), exhausted("dh1")] },

  // 501040 The Anduin River, 501041 Shores of Belegaer and 501042 Old North-South Road.
  // 501041:A:2 printed: Forced: After Shores of Belegaer is explored, the first player reduces their threat by 2. Then, your group investigates rumors.
  { line: "501041:A:2", name: "Forced: after it is explored the first player reduces their threat by 2, then the group investigates rumors", layout: map({ staging: ["501041"], threat: [30, 30], deck: ["f0", "f0", "f0", "f0"] }), act: announce("leftPlay", "501041", { explored: true }), expect: [threat(28), exhausted("dh1")] },
  // 501042:A:2 printed: Forced: After Old North-South Road is explored, the first player discards the top 2 cards of their deck and may add 1 of those cards to their hand. Then, your group investigates rumors.
  { line: "501042:A:2", name: "Forced: after it is explored the first player discards the top 2 cards of their deck and may add 1 to their hand, then the group investigates rumors", layout: map({ staging: ["501042"], deckOf: ["ally", "ally", "ally"], deck: ["f0", "f0", "f0", "f0"] }), act: [announce("leftPlay", "501042", { explored: true }), answer("ally")], expect: [handCount(1), exhausted("dh1")] },

  // 501043 Late for Tea.
  // 501043:A:1 printed: When Revealed: Heal 1 damage from each character that shares a Trait with your current region. Deal 1 damage to each exhausted character that does not.
  { line: "501043:A:1", name: "When Revealed: 1 damage to each exhausted character that shares no Trait with the current region", layout: map({ exhaustedCards: ["dh1"] }), act: resolve("501043", "whenRevealed"), expect: [damageOn("dh1", 1), damageOn("dh2", 0)] },
  // 501043:A:2 printed: Rumor: Each player deals 3 damage among characters they control. Place 1 resource token on your current region.
  { line: "501043:A:2", name: "Rumor: each player deals 3 damage among characters they control, and the group places 1 token on the current region", layout: map(), act: [resolve("501043", "triggered"), answer("dh1"), answer("dh1"), answer("dh1")], expect: [damageOn("dh1", 3), resourcesOn(ERIADOR, 1)] },

  // 501044 The Nine are Abroad.
  // 501044:A:2 printed: When Revealed: Announce to all groups, "The Nine are Abroad." Each player in each group must choose to either deal 1 damage to 1 character they control, or raise their threat by 1. Then, add The Nine are Abroad to the victory display.
  { line: "501044:A:2", name: "When Revealed: each player chooses 1 damage to a character they control or 1 threat, then it goes to the victory display", layout: map({ deck: ["f0", "f0"] }), act: [reveal("501044"), answer("threat")], expect: [threat(29), zone("501044", "victory")] },
  { line: "501044:A:2", name: "or the player deals 1 damage to a character they control", layout: map({ deck: ["f0", "f0"] }), act: [reveal("501044"), answer("damage"), answer("dh1")], expect: [damageOn("dh1", 1), zone("501044", "victory")] },
  // 501044:A:3 printed: Shadow: Resolve this card's "when revealed" effect.
  { line: "501044:A:3", name: "Shadow: its When Revealed effect resolves", layout: map(), act: [attack("f0", { shadow: "501044", undefended: true }), answer("threat")], expect: [threat(29)] },

  // 501045 to 501048 (Black Speech).
  // 501045:A:2 printed: When Revealed: Each player must resolve this card's shadow effect.
  { line: "501045:A:2", name: "When Revealed: each player resolves the shadow effect, here discarding an attachment", layout: map({ attached: [{ code: "attachment", to: "dh1" }], deck: ["f0", "f0"] }), act: [reveal("501045"), answer("discard")], expect: [count("attachment", "discard", 1)] },
  // 501045:A:3 printed: Shadow: For each attachment you control, either exhaust it, discard it, or deal 1 damage to its attached character.
  { line: "501045:A:3", name: "Shadow: for each attachment you control, exhaust it, discard it or deal 1 damage to its attached character", layout: map({ attached: [{ code: "attachment", to: "dh1" }] }), act: [attack("f0", { shadow: "501045", undefended: true }), answer("damage")], expect: [damageOn("dh1", 2)] },
  // 501046:A:2 printed: When Revealed: Each player must resolve this card's shadow effect.
  { line: "501046:A:2", name: "When Revealed: each player resolves the shadow effect: threat +2", layout: map({ deck: ["f0", "f0"] }), act: reveal("501046"), expect: [threat(31)] },
  // 501046:A:3 printed: Shadow: Raise your threat by 2.
  { line: "501046:A:3", name: "Shadow: raise your threat by 2", layout: map({ threat: [30, 30] }), act: attack("f0", { shadow: "501046", undefended: true }), expect: [threat(32)] },
  // 501047:A:2 printed: When Revealed: Each player must resolve this card's shadow effect.
  { line: "501047:A:2", name: "When Revealed: each player resolves the shadow effect, here engaging a non-unique enemy off the current region", layout: map({ staging: ["f3"], deck: ["f0", "f0"] }), act: [reveal("501047"), answer("engage")], expect: [zone("f3", "engaged")] },
  // 501047:A:3 printed: Shadow: Either engage a non-unique enemy on a region other than your current region, or discard the top 3 cards of the encounter deck and engage the topmost non-unique enemy in the encounter discard pile.
  { line: "501047:A:3", name: "Shadow: or discard the top 3 cards of the encounter deck and engage the topmost non-unique enemy of the discard pile", layout: map({ deck: ["f0", "f0", "f3", "f0"] }), act: [attack("f0", { shadow: "501047", undefended: true }), answer("discard")], expect: [zone("f3", "engaged")] },
  // 501048:A:2 printed: When Revealed: Each player must resolve this card's shadow effect.
  { line: "501048:A:2", name: "When Revealed: each player resolves the shadow effect: exhaust 1 character, and their characters cannot be readied by player card effects", layout: map({ deck: ["f0", "f0"] }), act: [reveal("501048"), answer("dh1")], expect: [exhausted("dh1"), classFlag("dh2", "cannotReadyByPlayerCard")] },
  // 501048:A:3 printed: Shadow: Exhaust 1 character you control. Until the end of the round, your characters cannot be readied by player card effects.
  { line: "501048:A:3", name: "Shadow: exhaust 1 character; until the end of the round characters you control, those that enter play later too, cannot be readied by player card effects", layout: map({ play: ["ally"] }), act: [attack("f0", { shadow: "501048", undefended: true }), answer("dh1")], expect: [exhausted("dh1"), classFlag("ally", "cannotReadyByPlayerCard")] },

  // 501049 Lost in Goblin Town.
  // 501049:A:1 printed: When Revealed: Attach to a hero. Counts as a Condition attachment with the text: "Attached hero cannot quest, attack, defend, or ready. Treat attached hero's text box as if it were blank, except for Traits. Response: After the players move between Arnor and Rhovanion, add Lost in Goblin Town to the victory display."
  { line: "501049:A:1", name: "When Revealed: attached to a hero, which counts as a Condition: the hero cannot quest, attack, defend or ready and its text box is blank", layout: map({ deck: ["f0", "f0"] }), act: [reveal("501049"), answer("dh1")], expect: [attachedTo("501049", "dh1"), flag("dh1", "cannotQuest"), flag("dh1", "cannotAttack"), flag("dh1", "cannotDefend"), flag("dh1", "cannotReady"), flag("dh1", "blankText")] },

  // 501050 Charter the Dream-chaser, 501051 Mordor and 501052 Rhûn.
  // 501050:A:2 printed: Charter the Dream-chaser cannot be chosen as the current quest during the quest phase unless your current region is Harlindon.
  { line: "501050:A:2", name: "it cannot be the current quest unless the current region is Harlindon", layout: map({ staging: ["501050"] }), act: [], expect: [flag("501050", "cannotBeCurrentQuest")] },
  // 501050:A:4 printed: Response: After Charter the Dream-chaser is defeated, move your group to any other Coastland region. If you are in stage 1, place 1 resource token on that region. Otherwise, place 4 progress tokens on a location on that region.
  { line: "501050:A:4", name: "Response: after it is defeated the group moves to another Coastland region; in stage 1 a token goes on it", layout: map({ staging: [{ code: "501050", progress: 5 }] }), act: [announce("questDefeated", "501050"), respond("501050"), answer(HARLINDON)], expect: [resourcesOn(HARLINDON, 1)] },
  // 501051:A:2 printed: Mordor is not a map region, and cannot be chosen as the current quest during the quest phase unless your current region is Gondor.
  { line: "501051:A:2", name: "Mordor cannot be the current quest unless the current region is Gondor", layout: map({ staging: ["501051"] }), act: [], expect: [flag("501051", "cannotBeCurrentQuest")] },
  // 501051:A:3 printed: Black Speech card effects cannot be canceled.
  { line: "501051:A:3", name: "Black Speech card effects cannot be canceled", layout: map({ staging: ["501051"] }), act: [], expect: [flag("table", "blackSpeechUncancelable")] },
  // 501051:A:5 printed: Forced: At the end of the round, raise each player's threat by 1.
  { line: "501051:A:5", name: "Forced: at the end of the round each player raises their threat by 1", layout: map({ staging: ["501051"], threat: [30, 30] }), act: announce("endOfRound", undefined, { seat: null }), expect: [threat(31)] },
  // 501052:A:2 printed: Rhûn is not a map region, and cannot be chosen as the current quest during the quest phase unless your current region is Rohan.
  { line: "501052:A:2", name: "Rhûn cannot be the current quest unless the current region is Rohan", layout: map({ staging: ["501052"] }), act: [], expect: [flag("501052", "cannotBeCurrentQuest")] },
  // 501052:A:4 printed: Forced: At the end of the round, discard the top card of the encounter deck. If that card is a non-unique enemy, reveal it.
  { line: "501052:A:4", name: "Forced: at the end of the round the top card of the encounter deck is discarded, and a non-unique enemy is revealed", layout: map({ staging: ["501052"], deck: ["f3"] }), act: announce("endOfRound", undefined, { seat: null }), expect: [zone("f3", "staging")] },
];

cardSpecs("the-nine-are-abroad", ROWS);
void describe;
void it;
