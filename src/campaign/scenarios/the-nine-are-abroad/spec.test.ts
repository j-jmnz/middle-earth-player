// Rules: rr.forced, rr.response, rr.reveal, rr.shadow-effects, rr.lasting-effects, rr.explored, rr.triggered-ability, rr.quest-advancement, rr.first-player, alep.middle-earth-map, alep.exploring-middle-earth, alep.investigate-rumors, alep.faq-the-nine-are-abroad-revealing, alep.faq-501014, alep.modes-the-nine-are-abroad (data/rules/entries.json); docs/scenarios/alep-standalone-scenarios/the-nine-are-abroad.md (Readings).
import { describe, it } from "vitest";

import { announce, answer, attack, cardSpecs, attachedTo, count, damageOn, defend, endPhase, endRound, exhausted, flag, handCount, offers, revealedBy, progressOn, quest, resolve, resourcesOn, reveal, side, stat, threat, won, notWon, zone, type Row } from "../../../../test/harness/card-spec.ts";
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

];

cardSpecs("the-nine-are-abroad", ROWS);
void describe;
void it;
