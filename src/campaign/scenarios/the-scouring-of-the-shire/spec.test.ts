// Rules: TODO name the rule ids the rows exercise (data/rules/entries.json).
import { describe, it } from "vitest";

import { announce, answer, attack, cardSpecs, committed, attachedTo, classFlag, count, damageOn, endPhase, notWon, offers, deckCount, defend, exhausted, flag, handCount, lost, progressOn, quest, resolve, respond, resourcesOn, reveal, side, stat, threat, travel, won, zone, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for The Scouring of the Shire (alep-standalone-scenarios part 1): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards).
// `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests).
// TODO: the rows; the todo below stands in until there is one.
const ROWS: readonly Row[] = [
  // 500001 Many Partings.
  // 500001:B:1 printed: Action: Exhaust a non-Fellowship hero and discard a resource token from its pool. Then, add 2 resource tokens to the set-aside Saruman.
  // records 500001:action:1; timing action
  { line: "500001:B:1", name: "Action: a non-Fellowship hero exhausts and discards a resource, and 2 resources go on the set-aside Saruman", layout: { stage: "500001", setAside: ["500007"], heroResources: 1 }, act: resolve("500001", "action"), expect: [exhausted("dh1"), resourcesOn("dh1", 0), resourcesOn("500007", 2)] },
  // 500001:B:2 printed: At the end of the planning phase, advance to the next quest stage.
  // records 500001:triggered:1; timing triggered
  { line: "500001:B:2", name: "at the end of the planning phase the quest advances to the next stage", layout: { stage: "500001", phase: "Planning" }, act: announce("endOfPhase", undefined, { seat: null, phase: "Planning" }), expect: [zone("500002", "questStage")] },

  // 500002 Escorted “Prisoners”.
  // 500002:A:1 printed: When Revealed: Make Brandywine Gate the active location and add Three-farthing Stone to the staging area.
  // records 500002:whenRevealed:1; timing whenRevealed
  { line: "500002:A:1", name: "When Revealed: the set-aside Brandywine Gate is the active location and Three-farthing Stone joins the staging area", layout: { stage: "500002", setAside: ["500008", "500009"] }, act: resolve("500002", "whenRevealed"), expect: [zone("500008", "activeLocation"), zone("500009", "staging")] },
  // 500002:B:1 printed: This stage cannot have more than 12 progress tokens on it.
  // records 500002:constant:2; timing constant
  { line: "500002:B:1", name: "the stage cannot have more than 12 progress tokens on it", layout: { stage: "500002" }, act: [], expect: [flag("500002", "stageCapped")] },
  // 500002:B:2 printed: Forced: At the end of the quest phase, if no progress was placed here as a result of questing successfully, the first player raises their threat by 3. If more than 3 progress was placed, each player engaged with 2 or more Shirriff enemies may discard 1 of them.
  // records 500002:forced:1, 500002:forced:2; timing forced
  { line: "500002:B:2", name: "Forced: with no progress placed by questing the first player raises their threat by 3", layout: { stage: "500002", phase: "Quest", threat: [30, 30] }, act: announce("endOfPhase", undefined, { seat: null, phase: "Quest" }), expect: [threat(33)] },

  // 500003 Raise the Shire.
  // 500003:B:1 printed: Forced: After a side quest is defeated, search the encounter deck and discard pile for a Shirriff enemy and add it to the staging area. Shuffle the encounter deck.
  // records 500003:forced:1; timing forced
  { line: "500003:B:1", name: "Forced: after a side quest is defeated a Shirriff is searched from the deck and added to the staging area", layout: { stage: "500003", staging: ["500016"], deck: ["f0", "500023", "f0"] }, act: announce("questCardDefeated", "500016"), expect: [zone("500023", "staging")] },
  // 500003:B:2 printed: Forced: At the end of the round, place 1 resource token here and raise each player's threat by the total number of resource tokens here. Then, the players may choose to advance to the next quest stage.
  // records 500003:forced:2; timing forced
  { line: "500003:B:2", name: "Forced: at the end of the round 1 token goes on the stage and each player's threat rises by the tokens on it", layout: { stage: "500003", seats: 2, threat: [30, 30] }, act: [announce("endOfRound", undefined, { seat: null }), answer("stay")], expect: [resourcesOn("500003", 1), threat(31), threat(31, 1)] },
  { line: "500003:B:2", name: "the first player may choose to advance to the next stage", layout: { stage: "500003" }, act: [announce("endOfRound", undefined, { seat: null }), answer("advance")], expect: [zone("500004", "questStage")] },

  // 500004 The Battle of Bywater.
  // 500004:B:1 printed: While any Ruffian enemy in play has any remaining hit points, all Ruffian enemies gain indestructible.
  // records 500004:constant:1; timing constant
  { line: "500004:B:1", name: "while any Ruffian has remaining hit points all Ruffians gain indestructible, the damaged one too", layout: { stage: "500004", staging: [{ code: "500024", damage: 99 }, "500025"] }, act: [], expect: [flag("500024", "indestructible"), flag("500025", "indestructible")] },
  // 500004:B:2 printed: If there are no enemies in play, advance to the next quest stage.
  // records 500004:constant:2; timing constant
  { line: "500004:B:2", name: "with no enemies in play the quest advances to the next stage", layout: { stage: "500004" }, act: [], expect: [flag("500004", "advanceNow")] },

  // 500005 The Very Last Stroke.
  // 500005:A:1 printed: When Revealed: If it is the combat phase, end the phase. Add Saruman and Gríma's Choice to the staging area.
  // records 500005:whenRevealed:1; timing whenRevealed
  { line: "500005:A:1", name: "When Revealed: Saruman and Gríma's Choice join the staging area", layout: { stage: "500005", setAside: ["500007", "500015"] }, act: resolve("500005", "whenRevealed"), expect: [zone("500007", "staging"), zone("500015", "staging")] },
  // 500005:B:2 printed: Action: Exhaust a hero and discard 1 resource token from its pool to add 1 resource token to Saruman.
  // records 500005:action:1; timing action
  { line: "500005:B:2", name: "Action: a hero exhausts and discards a resource to add 1 resource token to Saruman", layout: { stage: "500005", staging: ["500007"], heroResources: 1 }, act: resolve("500005", "action"), expect: [exhausted("dh1"), resourcesOn("dh1", 0), resourcesOn("500007", 1)] },
  // 500005:B:3 printed: This stage cannot be defeated while Saruman is in play. When this stage is defeated, the players win the game.
  // records 500005:constant:2, 500005:questResolution:1; timing constant, questResolution
  { line: "500005:B:3", name: "the stage cannot be defeated while Saruman is in play", layout: { stage: "500005", progress: 5, engaged: [{ code: "500007", seat: 0, resources: 6 }], phase: "Quest", deck: ["f0"] }, act: quest("success"), expect: [notWon, progressOn("500005", 7)] },
  { line: "500005:B:3", name: "when the stage is defeated the players win the game", layout: { stage: "500005" }, act: resolve("500005", "questResolution"), expect: [won] },

  // 500006 Frodo Baggins.
  // 500006:A:2 printed: Response: After Frodo Baggins is declared as a defender, spend 1 Fellowship resource to reduce your threat by the attacking enemy's Threat. Until the end of the round, that enemy cannot take damage.
  // records 500006:response:1; timing response
  // 500006:A:2 is tested in lines.test.ts (it needs the defense window).

  // 500008 Brandywine Gate.
  // 500008:A:2 printed: Forced: After Brandywine Gate is explored, each player searches the encounter deck for a Feather-capped Shirriff and engages it. Shuffle the encounter deck.
  // records 500008:forced:1; timing forced
  { line: "500008:A:2", name: "Forced: after it is explored each player searches the encounter deck for a Feather-capped Shirriff and engages it", layout: { staging: ["500008"], deck: ["f0", "500023", "f3"] }, act: announce("locationExplored", "500008"), expect: [zone("500023", "engaged")] },

  // 500009 Three-farthing Stone.
  // 500009:A:1 printed: X is 3 Per Player. Immune to player card effects. The players cannot travel here unless there are 12 progress tokens on Escorted "Prisoners".
  // records 500009:constant:1, 500009:constant:2; timing constant
  { line: "500009:A:1", name: "X is 3 Per Player and it is immune to player card effects", layout: { stage: "500002", staging: ["500009"] }, act: [], expect: [stat("500009", "questPoints", 3), flag("500009", "immuneToPlayerCards")] },
  // 500009:A:2 printed: Response: After Three-farthing Stone leaves play as an explored location, each player reduces their threat by 3.
  // records 500009:response:1; timing response
  { line: "500009:A:2", name: "Response: after it leaves play explored each player reduces their threat by 3", layout: { stage: "500003", threat: [30, 30], active: { code: "500009", progress: 2 }, phase: "Quest", deck: ["f0"] }, act: [quest("success"), respond("500009")], expect: [threat(27)] },

  // 500010 Hidden Blade.
  // 500010:A:1 printed: When Revealed: Saruman makes an immediate attack against each player in turn order. Allies cannot defend against Saruman.
  // records 500010:whenRevealed:1; timing whenRevealed
  { line: "500010:A:1", name: "When Revealed: Saruman attacks the player and allies cannot defend against him", layout: { staging: ["500007"], play: ["ally"] }, act: resolve("500010", "whenRevealed"), expect: [flag("500007", "alliesCannotDefend")] },

  // 500011 One Ill Turn.
  // 500011:A:1 printed: When Revealed: Deal 1 damage to each exhausted character. Until the end of the round, characters cannot be healed.
  // records 500011:whenRevealed:1; timing whenRevealed
  { line: "500011:A:1", name: "When Revealed: 1 damage to each exhausted character; characters cannot be healed this round, one that enters play later too", layout: { exhaustedCards: ["dh1"], play: ["ally"] }, act: resolve("500011", "whenRevealed"), expect: [damageOn("dh1", 1), damageOn("dh2", 0), classFlag("dh1", "cannotBeHealed"), classFlag("ally", "cannotBeHealed")] },

  // 500013 Curse Upon the Shire.
  // 500013:A:1 printed: When Revealed: Each player must choose: either raise your threat by 1 for each ally you control, or discard 2 allies you control.
  // records 500013:whenRevealed:1; timing whenRevealed
  { line: "500013:A:1", name: "When Revealed: the player raises their threat by 1 for each ally", layout: { threat: [30, 30], play: ["ally", "ally"] }, act: [resolve("500013", "whenRevealed"), answer("threat")], expect: [threat(32)] },
  { line: "500013:A:1", name: "or discards 2 allies", layout: { threat: [30, 30], play: ["ally", "ally"] }, act: [resolve("500013", "whenRevealed"), answer("allies")], expect: [threat(30), count("ally", "discard", 2)] },

  // 500014 To the Road Again, Worm!.
  // 500014:A:1 printed: When Revealed: Discard cards from the encounter deck until a location is discarded and add that location to the staging area. Deal X damage among characters in play. X is twice the number of locations in play (3 times the number of locations in play if there are 3 or more players).
  // records 500014:whenRevealed:1; timing whenRevealed
  { line: "500014:A:1", name: "When Revealed: a location joins the staging area and twice the locations in play is dealt as damage among characters", layout: { staging: ["place"], deck: ["f0", "place", "f0"], play: ["ally"] }, act: resolve("500014", "whenRevealed"), expect: [count("place", "staging", 2), damageOn("dh1", 4)] },

  // 500015 Gríma’s Choice.
  // 500015:A:1 printed: X is 3 Per Player. This stage cannot be chosen as the current quest while The Very Last Stroke has remaining quest points.
  // records 500015:constant:1, 500015:constant:2; timing constant
  { line: "500015:A:1", name: "X is 3 Per Player", layout: { staging: ["500015"] }, act: [], expect: [stat("500015", "questPoints", 3)] },
  { line: "500015:A:1", name: "it cannot be chosen as the current quest while The Very Last Stroke has remaining quest points", layout: { stage: "500005", progress: 2, staging: ["500015"] }, act: [], expect: [flag("500015", "cannotBeCurrentQuest")] },
  // 500015:A:2 printed: Forced: When this stage is defeated, discard Saruman from play.
  // records 500015:forced:1; timing forced
  { line: "500015:A:2", name: "Forced: when this stage is defeated Saruman is discarded from play", layout: { staging: ["500015", "500007"] }, act: announce("questDefeating", "500015"), expect: [zone("500007", "encounterDiscard")] },

  // 500016 Rouse the Cottons.
  // 500016:A:1 printed: While Rouse the Cottons is the current quest, allies cannot commit to the quest.
  // records 500016:constant:1; timing constant
  { line: "500016:A:1", name: "While it is the current quest allies cannot commit to the quest", layout: { staging: ["500016"], play: ["ally"], modified: [{ code: "500016", from: "500016", stats: [["currentQuest", 1]] }] }, act: [], expect: [flag("ally", "cannotQuest")] },
  // 500016:B:1 printed: While attached, counts as a Condition attachment with the text: "Attached card loses indestructible and the enemy card type and gains the ally card type with Willpower equal to its Threat. If either attached card or Roused Hobbits would leave play, remove both cards from the game."
  // records 500016:constant:9; timing constant
  { line: "500016:B:1", name: "the attached Shirriff loses the enemy type and is an ally with Willpower equal to its Threat", layout: { staging: [{ code: "500016", progress: 6 }], engaged: [{ code: "500023", seat: 0 }], phase: "Quest", deck: ["f0"] }, act: endPhase, expect: [zone("500023~turncoat", "play"), stat("500023~turncoat", "willpower", 1)] },

  // 500017 Awake! Fire, Foes! Awake!.
  // 500017:A:1 printed: Encounter Action: Engage a Ruffian enemy in the encounter discard pile. Any player may trigger this effect.
  // records 500017:action:1; timing action
  { line: "500017:A:1", name: "Encounter Action: a Ruffian from the encounter discard pile is engaged", layout: { staging: ["500017"], discard: ["500024"] }, act: resolve("500017", "action"), expect: [zone("500024", "engaged")] },
  // 500017:A:2 printed: Response: After the first player destroys an enemy, place 2 progress here.
  // records 500017:response:1; timing response
  // 500017:A:2 is tested in lines.test.ts (a Response to a destroyed enemy needs the combat flow).
  // 500017:A:3 printed: Forced: When this quest is defeated, flip this card over and reveal it.
  // records 500017:forced:1; timing forced
  { line: "500017:A:3", name: "Forced: when this quest is defeated it flips over and its side B is revealed", layout: { staging: [{ code: "500017", progress: 12 }], engaged: [{ code: "500023", seat: 0 }], phase: "Quest", deck: ["f0"] }, act: endPhase, expect: [side("500017", "B"), zone("500017", "attached")] },
  // 500017:B:1 printed: While attached, counts as a Condition attachment with the text: "Attached card loses indestructible and the enemy card type and gains the ally card type with Willpower equal to its Threat. If either attached card or Roused Hobbits would leave play, remove both cards from the game."
  // records 500017:constant:9; timing constant
  { line: "500017:B:1", name: "the attached Shirriff loses the enemy type and is an ally with Willpower equal to its Threat", layout: { staging: [{ code: "500017", progress: 12 }], engaged: [{ code: "500023", seat: 0 }], phase: "Quest", deck: ["f0"] }, act: endPhase, expect: [zone("500023~turncoat", "play"), stat("500023~turncoat", "willpower", 1)] },
  // 500017:B:2 printed: When Revealed: Choose 1 player to take control of a Shirriff enemy engaged with them and attach Roused Hobbits to it (if there are no engaged Shirriff enemies, remove Roused Hobbits from the game).
  // records 500017:whenRevealed:1; timing whenRevealed
  { line: "500017:B:2", name: "When Revealed: the Shirriff engaged with the player is controlled by them and Roused Hobbits attaches to it", layout: { staging: [{ code: "500017", progress: 12 }], engaged: [{ code: "500023", seat: 0 }], phase: "Quest", deck: ["f0"] }, act: endPhase, expect: [attachedTo("500017", "500023~turncoat")] },

  // 500018 Set up Barriers.
  // 500018:A:1 printed: Players cannot draw cards.
  // records 500018:constant:1; timing constant
  { line: "500018:A:1", name: "Players cannot draw cards", layout: { staging: ["500018"] }, act: [], expect: [flag("table", "cannotDraw")] },
  // 500018:A:2 printed: Action: Spend 1 Per Player resources as a group to place 3 progress on Set up Barriers.
  // records 500018:action:1, 500018:action:2, 500018:action:3, 500018:action:4; timing action
  { line: "500018:A:2", name: "Action: 1 Per Player resources are spent as a group to place 3 progress here", layout: { staging: ["500018"], heroResources: 1 }, act: resolve("500018", "action"), expect: [progressOn("500018", 3), resourcesOn("dh1", 0)] },
  // 500018:B:1 printed: While attached, counts as a Condition attachment with the text: "Attached card loses indestructible and the enemy card type and gains the ally card type with Willpower equal to its Threat. If either attached card or Roused Hobbits would leave play, remove both cards from the game."
  // records 500018:constant:9; timing constant
  { line: "500018:B:1", name: "the attached Shirriff loses the enemy type and is an ally with Willpower equal to its Threat", layout: { staging: [{ code: "500018", progress: 12 }], engaged: [{ code: "500023", seat: 0 }], phase: "Quest", deck: ["f0"] }, act: endPhase, expect: [zone("500023~turncoat", "play"), stat("500023~turncoat", "willpower", 1)] },
  // 500018:B:2 printed: When Revealed: Choose 1 player to take control of a Shirriff enemy engaged with them and attach Roused Hobbits to it (if there are no engaged Shirriff enemies, remove Roused Hobbits from the game).
  // records 500018:whenRevealed:1; timing whenRevealed
  { line: "500018:B:2", name: "When Revealed: the Shirriff engaged with the player is controlled by them and Roused Hobbits attaches to it", layout: { staging: [{ code: "500018", progress: 12 }], engaged: [{ code: "500023", seat: 0 }], phase: "Quest", deck: ["f0"] }, act: endPhase, expect: [attachedTo("500018", "500023~turncoat")] },

  // 500019 Muster the Tooks.
  // 500019:A:1 printed: X is 4 Per Player. While Muster the Tooks is the current quest, heroes cannot commit to the quest.
  // records 500019:constant:1, 500019:constant:2; timing constant
  { line: "500019:A:1", name: "X is 4 Per Player", layout: { staging: ["500019"] }, act: [], expect: [stat("500019", "questPoints", 4)] },
  { line: "500019:A:1", name: "while it is the current quest heroes cannot commit to the quest", layout: { staging: ["500019"], modified: [{ code: "500019", from: "500019", stats: [["currentQuest", 1]] }] }, act: [], expect: [flag("dh1", "cannotQuest")] },
  // 500019:A:2 printed: Forced: When this quest is defeated, flip this card over and reveal it.
  // records 500019:forced:1; timing forced
  { line: "500019:A:2", name: "Forced: when this quest is defeated it flips over and its side B is revealed", layout: { staging: [{ code: "500019", progress: 4 }], engaged: [{ code: "500023", seat: 0 }], phase: "Quest", deck: ["f0"] }, act: endPhase, expect: [side("500019", "B"), zone("500019", "attached")] },
  // 500019:B:1 printed: While attached, counts as a Condition attachment with the text: "Attached card loses indestructible and the enemy card type and gains the ally card type with Willpower equal to its Threat. If either attached card or Roused Hobbits would leave play, remove both cards from the game."
  // records 500019:constant:9; timing constant
  { line: "500019:B:1", name: "the attached Shirriff loses the enemy type and is an ally with Willpower equal to its Threat", layout: { staging: [{ code: "500019", progress: 4 }], engaged: [{ code: "500023", seat: 0 }], phase: "Quest", deck: ["f0"] }, act: endPhase, expect: [zone("500023~turncoat", "play"), stat("500023~turncoat", "willpower", 1)] },
  // 500019:B:2 printed: When Revealed: Choose 1 player to take control of a Shirriff enemy engaged with them and attach Roused Hobbits to it (if there are no engaged Shirriff enemies, remove Roused Hobbits from the game).
  // records 500019:whenRevealed:1; timing whenRevealed
  { line: "500019:B:2", name: "When Revealed: the Shirriff engaged with the player is controlled by them and Roused Hobbits attaches to it", layout: { staging: [{ code: "500019", progress: 4 }], engaged: [{ code: "500023", seat: 0 }], phase: "Quest", deck: ["f0"] }, act: endPhase, expect: [attachedTo("500019", "500023~turncoat")] },

  // 500020 Ambush Sharkey’s Men.
  // 500020:A:1 printed: Forced: After a Gang of Ruffians is defeated, flip this card over and reveal it.
  // records 500020:forced:1; timing forced
  { line: "500020:A:1", name: "Forced: after a Gang of Ruffians is defeated this card flips over and its side B is revealed", layout: { staging: ["500020"], engaged: [{ code: "500023", seat: 0 }, { code: "500026", seat: 0 }], phase: "Quest", deck: ["f0"] }, act: announce("enemyDestroyed", "500026", { seat: 0 }), expect: [side("500020", "B"), attachedTo("500020", "500023~turncoat")] },
  // 500020:A:2 printed: Forced: At the end of the quest phase, if no progress was placed on Ambush Sharkey's Men this round, search the encounter deck and discard pile for a Ruffian enemy and add it to the staging area. Shuffle the encounter deck.
  // records 500020:forced:2; timing forced
  { line: "500020:A:2", name: "Forced: at the end of the quest phase with no progress placed here a Ruffian is searched into the staging area", layout: { staging: ["500020"], phase: "Quest", deck: ["f0", "500024", "f0"] }, act: announce("endOfPhase", undefined, { seat: null, phase: "Quest" }), expect: [zone("500024", "staging")] },
  // 500020:B:1 printed: While attached, counts as a Condition attachment with the text: "Attached card loses indestructible and the enemy card type and gains the ally card type with Willpower equal to its Threat. If either attached card or Roused Hobbits would leave play, remove both cards from the game."
  // records 500020:constant:9; timing constant
  { line: "500020:B:1", name: "the attached Shirriff loses the enemy type and is an ally with Willpower equal to its Threat", layout: { staging: ["500020"], engaged: [{ code: "500023", seat: 0 }, { code: "500026", seat: 0 }], phase: "Quest", deck: ["f0"] }, act: announce("enemyDestroyed", "500026", { seat: 0 }), expect: [zone("500023~turncoat", "play"), stat("500023~turncoat", "willpower", 1)] },
  // 500020:B:2 printed: When Revealed: Choose 1 player to take control of a Shirriff enemy engaged with them and attach Roused Hobbits to it (if there are no engaged Shirriff enemies, remove Roused Hobbits from the game).
  // records 500020:whenRevealed:1; timing whenRevealed
  { line: "500020:B:2", name: "When Revealed: the Shirriff engaged with the player is controlled by them and Roused Hobbits attaches to it", layout: { staging: ["500020"], engaged: [{ code: "500023", seat: 0 }, { code: "500026", seat: 0 }], phase: "Quest", deck: ["f0"] }, act: announce("enemyDestroyed", "500026", { seat: 0 }), expect: [attachedTo("500020", "500023~turncoat")] },

  // 500021 Find the Gaffer.
  // 500021:A:1 printed: Travel Action: Exhaust a hero you control to place 2 progress on Find the Gaffer. You cannot declare defenders or attackers this round. Any player may trigger this effect.
  // records 500021:action:1; timing action
  { line: "500021:A:1", name: "Travel Action: a hero exhausts to place 2 progress here", layout: { staging: ["500021"], phase: "Travel" }, act: resolve("500021", "action"), expect: [exhausted("dh1"), progressOn("500021", 2)] },
  // 500021:A:2 printed: Forced: When this quest is defeated, flip this card over and reveal it.
  // records 500021:forced:1; timing forced
  { line: "500021:A:2", name: "Forced: when this quest is defeated it flips over and its side B is revealed", layout: { staging: [{ code: "500021", progress: 8 }], engaged: [{ code: "500023", seat: 0 }], phase: "Quest", deck: ["f0"] }, act: endPhase, expect: [side("500021", "B"), zone("500021", "attached")] },
  // 500021:B:1 printed: While attached, counts as a Condition attachment with the text: "Attached card loses indestructible and the enemy card type and gains the ally card type with Willpower equal to its Threat. If either attached card or Roused Hobbits would leave play, remove both cards from the game."
  // records 500021:constant:9; timing constant
  { line: "500021:B:1", name: "the attached Shirriff loses the enemy type and is an ally with Willpower equal to its Threat", layout: { staging: [{ code: "500021", progress: 8 }], engaged: [{ code: "500023", seat: 0 }], phase: "Quest", deck: ["f0"] }, act: endPhase, expect: [zone("500023~turncoat", "play"), stat("500023~turncoat", "willpower", 1)] },
  // 500021:B:2 printed: When Revealed: Choose 1 player to take control of a Shirriff enemy engaged with them and attach Roused Hobbits to it (if there are no engaged Shirriff enemies, remove Roused Hobbits from the game).
  // records 500021:whenRevealed:1; timing whenRevealed
  { line: "500021:B:2", name: "When Revealed: the Shirriff engaged with the player is controlled by them and Roused Hobbits attaches to it", layout: { staging: [{ code: "500021", progress: 8 }], engaged: [{ code: "500023", seat: 0 }], phase: "Quest", deck: ["f0"] }, act: endPhase, expect: [attachedTo("500021", "500023~turncoat")] },

  // 500022 Watch the East Road.
  // 500022:A:1 printed: Cannot be chosen as the current quest. X is 1 plus 1 Per Player.
  // records 500022:constant:1; timing constant
  { line: "500022:A:1", name: "it cannot be chosen as the current quest and X is 1 plus 1 Per Player", layout: { staging: ["500022"] }, act: [], expect: [flag("500022", "cannotBeCurrentQuest"), stat("500022", "questPoints", 2)] },
  // 500022:A:2 printed: Response: At the beginning of the staging step, the first player places any number of progress here and reveal an equal number of encounter cards.
  // records 500022:response:1; timing response
  // 500022:A:2 is tested in lines.test.ts (the Response comes at the beginning of the staging step).
  // 500022:A:3 printed: Forced: When this quest is defeated, flip this card over and reveal it.
  // records 500022:forced:2; timing forced
  { line: "500022:A:3", name: "Forced: when this quest is defeated it flips over and its side B is revealed", layout: { staging: [{ code: "500022", progress: 2 }], engaged: [{ code: "500023", seat: 0 }], phase: "Quest", deck: ["f0"] }, act: endPhase, expect: [side("500022", "B"), zone("500022", "attached")] },
  // 500022:B:1 printed: While attached, counts as a Condition attachment with the text: "Attached card loses indestructible and the enemy card type and gains the ally card type with Willpower equal to its Threat. If either attached card or Roused Hobbits would leave play, remove both cards from the game."
  // records 500022:constant:9; timing constant
  { line: "500022:B:1", name: "the attached Shirriff loses the enemy type and is an ally with Willpower equal to its Threat", layout: { staging: [{ code: "500022", progress: 2 }], engaged: [{ code: "500023", seat: 0 }], phase: "Quest", deck: ["f0"] }, act: endPhase, expect: [zone("500023~turncoat", "play"), stat("500023~turncoat", "willpower", 1)] },
  // 500022:B:2 printed: When Revealed: Choose 1 player to take control of a Shirriff enemy engaged with them and attach Roused Hobbits to it (if there are no engaged Shirriff enemies, remove Roused Hobbits from the game).
  // records 500022:whenRevealed:1; timing whenRevealed
  { line: "500022:B:2", name: "When Revealed: the Shirriff engaged with the player is controlled by them and Roused Hobbits attaches to it", layout: { staging: [{ code: "500022", progress: 2 }], engaged: [{ code: "500023", seat: 0 }], phase: "Quest", deck: ["f0"] }, act: endPhase, expect: [attachedTo("500022", "500023~turncoat")] },

  // 500023 Feather-capped Shirriff.
  // 500023:A:1 printed: Indestructible. Damage dealt by Feather-capped Shirriff to your characters is instead assigned as an increase to your threat.
  // records 500023:constant:1; timing constant
  { line: "500023:A:1", name: "it is indestructible and its damage to your characters raises your threat instead", layout: { threat: [30, 30] }, act: attack("500023", { undefended: true }), expect: [threat(33)] },
  { line: "500023:A:1", name: "while nobody holds the flag it is indestructible", layout: { staging: ["500023"] }, act: [], expect: [flag("500023", "indestructible"), flag("500023", "phantom")] },
  { line: "500023:A:2", name: "it gets +1 Attack while the engaged player's threat is above its engagement cost", layout: { threat: [30, 30], engaged: [{ code: "500023", seat: 0 }] }, act: [], expect: [stat("500023", "attack", 3)] },

  // 500024 Thieving Ruffian.
  // 500024:A:1 printed: Forced: When Thieving Ruffian attacks you, raise your threat by 1 for each attachment on the defending character.
  // records 500024:forced:1; timing forced
  { line: "500024:A:1", name: "Forced: when it attacks you your threat rises by 1 for each attachment on the defending character", layout: { threat: [30, 30], attached: [{ code: "attachment", to: "dh1" }] }, act: [attack("500024"), defend("dh1")], expect: [threat(31)] },

  // 500025 Highway Robber.
  // 500025:A:1 printed: Forced: When Highway Robber attacks you, either discard 1 resource from a hero you control or Highway Robber gets +2 Attack for this attack.
  // records 500025:forced:1; timing forced
  { line: "500025:A:1", name: "Forced: when it attacks you a resource is discarded from a hero you control", layout: { heroResources: 1 }, act: [attack("500025"), answer("discard")], expect: [resourcesOn("dh1", 0)] },

  // 500026 Gang of Ruffians.
  // 500026:A:2 printed: Forced: After Gang of Ruffians attacks, if the attack destroyed at least 1 of your characters, discard 1 card at random from your hand and raise your threat by 1.
  // records 500026:forced:1; timing forced
  { line: "500026:A:2", name: "Forced: after it attacks, if the attack destroyed a character of yours, a card is discarded from your hand at random and your threat rises by 1", layout: { threat: [30, 30], hand: ["filler", "filler"], play: ["ally"] }, act: [attack("500026"), defend("ally")], expect: [handCount(1), threat(31)] },

  // 500028 East Road.
  // 500028:A:2 printed: When Revealed: Either raise your threat by 2 or East Road gains surge.
  // records 500028:whenRevealed:1; timing whenRevealed
  { line: "500028:A:2", name: "When Revealed: the player raises their threat by 2", layout: { threat: [30, 30], deck: ["500028"] }, act: [reveal("500028"), answer("threat")], expect: [threat(32)] },

  // 500029 Shirriff House.
  // 500029:A:2 printed: Forced: After Shirriff House leaves play, the first player must search the encounter deck and discard pile for a Shirriff enemy and engage it, if able. Shuffle the encounter deck.
  // records 500029:forced:2; timing forced
  { line: "500029:A:2", name: "Forced: after it leaves play the first player searches the deck for a Shirriff and engages it", layout: { staging: ["500029"], deck: ["f0", "500023", "f0"] }, act: announce("leftPlay", "500029"), expect: [zone("500023", "engaged")] },

  // 500030 Hobbiton Road.
  // 500030:A:1 printed: Forced: After Hobbiton Road leaves play, put a Ruffian enemy in the discard pile into play engaged with a player.
  // records 500030:forced:1; timing forced
  { line: "500030:A:1", name: "Forced: after it leaves play a Ruffian from the discard pile is put into play engaged with a player", layout: { staging: ["500030"], discard: ["500024"] }, act: announce("leftPlay", "500030"), expect: [zone("500024", "engaged")] },
  // 500030:A:2 printed: Shadow: Deal 1 damage to the defending character or raise your threat by 1.
  // records 500030:shadow:1; timing shadow
  { line: "500030:A:2", name: "Shadow: 1 damage to the defending character", layout: {}, act: [attack("f0", { shadow: "500030" }), defend("dh1"), answer("damage")], expect: [damageOn("dh1", 1)] },
  { line: "500030:A:2", name: "or the player raises their threat by 1", layout: { threat: [30, 30] }, act: [attack("f0", { shadow: "500030" }), defend("dh1"), answer("threat")], expect: [threat(31)] },

  // 500031 Brick Building.
  // 500031:A:1 printed: While Brick Building is in the staging area, characters cannot be healed.
  // records 500031:constant:1; timing constant
  { line: "500031:A:1", name: "While it is in the staging area characters cannot be healed", layout: { staging: ["500031"] }, act: [], expect: [classFlag("dh1", "cannotBeHealed")] },
  // 500031:A:2 printed: Shadow: Deal 2 damage to the defending character or raise your threat by 2.
  // records 500031:shadow:1; timing shadow
  { line: "500031:A:2", name: "Shadow: the player raises their threat by 2", layout: { threat: [30, 30] }, act: [attack("f0", { shadow: "500031" }), defend("dh1"), answer("threat")], expect: [threat(32)] },
  { line: "500031:A:2", name: "or 2 damage is dealt to the defending character", layout: {}, act: [attack("f0", { shadow: "500031" }), defend("dh1"), answer("damage")], expect: [damageOn("dh1", 2)] },

  // 500032 Wooden Shed.
  // 500032:A:1 printed: While Wooden Shed is in the staging area, players cannot reduce their threat by more than 1 each round.
  // records 500032:constant:1; timing constant
  { line: "500032:A:1", name: "While it is in the staging area players cannot reduce their threat by more than 1 each round", layout: { stage: "500003", threat: [30, 30], active: { code: "500009", progress: 2 }, staging: ["500032"], phase: "Quest", deck: ["f0"] }, act: [quest("success"), respond("500009")], expect: [threat(29)] },
  // 500032:A:2 printed: Shadow: Either raise your threat by 1 or exhaust a character you control.
  // records 500032:shadow:1; timing shadow
  { line: "500032:A:2", name: "Shadow: the player raises their threat by 1", layout: { threat: [30, 30] }, act: [attack("f0", { shadow: "500032" }), defend("dh1"), answer("threat")], expect: [threat(31)] },
  { line: "500032:A:2", name: "or exhausts a character they control", layout: {}, act: [resolve("500032", "shadow"), answer("exhaust")], expect: [exhausted("dh1")] },

  // 500033 Once Beloved Place.
  // 500033:A:2 printed: When Revealed: Each location gets +1 Threat until the end of the round. If there are fewer than 1 Per Player locations in the staging area, discard cards from the encounter deck until a location is discarded and add it to the staging area.
  // records 500033:whenRevealed:1; timing whenRevealed
  { line: "500033:A:2", name: "When Revealed: each location gets +1 Threat, and a location arrives in the staging area when there is none", layout: { deck: ["f0", "place", "f0"] }, act: resolve("500033", "whenRevealed"), expect: [zone("place", "staging"), stat("place", "threat", 3)] },

  // 500034 Against the Rules.
  // 500034:A:1 printed: When Revealed: Exhaust each character with 3 or more printed Attack. Each player that exhausted no characters by this effect must choose and exhaust 1 character they control.
  // records 500034:whenRevealed:1; timing whenRevealed
  { line: "500034:A:1", name: "When Revealed: a player none of whose characters it exhausts chooses and exhausts 1 character they control", layout: {}, act: resolve("500034", "whenRevealed"), expect: [exhausted("dh1")] },
  // 500034:A:2 printed: Shadow: If your threat is higher than the attacking enemy's engagement cost, the attacking enemy gets +2 Attack. Otherwise, raise your threat by 2.
  // records 500034:shadow:1; timing shadow
  { line: "500034:A:2", name: "Shadow: with the player's threat above the attacker's engagement cost the attacker gets +2 Attack", layout: { threat: [30, 30] }, act: [attack("500024", { shadow: "500034" }), defend("dh1")], expect: [damageOn("dh1", 3)] },
  { line: "500034:A:2", name: "otherwise the player raises their threat by 2", layout: { threat: [20, 20] }, act: [attack("500024", { shadow: "500034" }), defend("dh1")], expect: [threat(22)] },

  // 500035 Take Him, Lads!.
  // 500035:A:1 printed: When Revealed: Raise each player's threat by 4. Then, each player discards an ally they control and reduces their threat by X, where X is the printed cost of their discarded ally.
  // records 500035:whenRevealed:1; timing whenRevealed
  { line: "500035:A:1", name: "When Revealed: threat +4, then an ally is discarded and the threat falls by its printed cost", layout: { threat: [30, 30], play: ["ally"] }, act: resolve("500035", "whenRevealed"), expect: [threat(33), zone("ally", "discard")] },
  // 500035:A:2 printed: Shadow: If your threat is higher than the attacking enemy's engagement cost, the attacking enemy gets +2 Attack. Otherwise, raise your threat by 2.
  // records 500035:shadow:1; timing shadow
  { line: "500035:A:2", name: "Shadow: otherwise the player raises their threat by 2", layout: { threat: [20, 20] }, act: [attack("500024", { shadow: "500035" }), defend("dh1")], expect: [threat(22)] },

  // 500036 Sharkey’s Men.
  // 500036:A:1 printed: When Revealed: Each enemy in play gets +1 Attack until the end of the round. If there are fewer than 1 Per Player Ruffian enemies in play, discard cards from the encounter deck until a Ruffian enemy is discarded and add it to the staging area.
  // records 500036:whenRevealed:1; timing whenRevealed
  { line: "500036:A:1", name: "When Revealed: each enemy gets +1 Attack, and a Ruffian arrives in the staging area when there is none", layout: { staging: ["f3"], deck: ["f0", "500024", "f0"] }, act: resolve("500036", "whenRevealed"), expect: [stat("f3", "attack", 2), zone("500024", "staging"), stat("500024", "attack", 4)] },
  // 500036:A:2 printed: Shadow: If the attacking enemy is a Ruffian, it makes an additional attack. The defending player may discard an ally they control to cancel this effect.
  // records 500036:shadow:1; timing shadow
  { line: "500036:A:2", name: "Shadow: a Ruffian attacker makes an additional attack", layout: {}, act: [attack("500024", { shadow: "500036" }), defend("dh1"), answer("allow")], expect: [deckCount(2)] },
  { line: "500016:A:2", name: "Forced: when this quest is defeated it flips over and its side B is revealed", layout: { staging: [{ code: "500016", progress: 6 }], engaged: [{ code: "500023", seat: 0 }], phase: "Quest", deck: ["f0"] }, act: endPhase, expect: [side("500016", "B"), zone("500016", "attached")] },
  { line: "500016:B:1", name: "the attached Shirriff loses the enemy type and is an ally with Willpower equal to its Threat", layout: { staging: [{ code: "500016", progress: 6 }], engaged: [{ code: "500023", seat: 0 }], phase: "Quest", deck: ["f0"] }, act: endPhase, expect: [zone("500023~turncoat", "play"), stat("500023~turncoat", "willpower", 1)] },
  { line: "500016:B:2", name: "When Revealed: the Shirriff engaged with the player is controlled by them and Roused Hobbits attaches to it", layout: { staging: [{ code: "500016", progress: 6 }], engaged: [{ code: "500023", seat: 0 }], phase: "Quest", deck: ["f0"] }, act: endPhase, expect: [attachedTo("500016", "500023~turncoat")] },
  { line: "500017:A:3", name: "Forced: when this quest is defeated it flips over and its side B is revealed", layout: { staging: [{ code: "500017", progress: 12 }], engaged: [{ code: "500023", seat: 0 }], phase: "Quest", deck: ["f0"] }, act: endPhase, expect: [side("500017", "B"), zone("500017", "attached")] },
  { line: "500017:B:1", name: "the attached Shirriff loses the enemy type and is an ally with Willpower equal to its Threat", layout: { staging: [{ code: "500017", progress: 12 }], engaged: [{ code: "500023", seat: 0 }], phase: "Quest", deck: ["f0"] }, act: endPhase, expect: [zone("500023~turncoat", "play"), stat("500023~turncoat", "willpower", 1)] },
  { line: "500017:B:2", name: "When Revealed: the Shirriff engaged with the player is controlled by them and Roused Hobbits attaches to it", layout: { staging: [{ code: "500017", progress: 12 }], engaged: [{ code: "500023", seat: 0 }], phase: "Quest", deck: ["f0"] }, act: endPhase, expect: [attachedTo("500017", "500023~turncoat")] },
  { line: "500018:A:3", name: "Forced: when this quest is defeated it flips over and its side B is revealed", layout: { staging: [{ code: "500018", progress: 12 }], engaged: [{ code: "500023", seat: 0 }], phase: "Quest", deck: ["f0"] }, act: endPhase, expect: [side("500018", "B"), zone("500018", "attached")] },
  { line: "500018:B:1", name: "the attached Shirriff loses the enemy type and is an ally with Willpower equal to its Threat", layout: { staging: [{ code: "500018", progress: 12 }], engaged: [{ code: "500023", seat: 0 }], phase: "Quest", deck: ["f0"] }, act: endPhase, expect: [zone("500023~turncoat", "play"), stat("500023~turncoat", "willpower", 1)] },
  { line: "500018:B:2", name: "When Revealed: the Shirriff engaged with the player is controlled by them and Roused Hobbits attaches to it", layout: { staging: [{ code: "500018", progress: 12 }], engaged: [{ code: "500023", seat: 0 }], phase: "Quest", deck: ["f0"] }, act: endPhase, expect: [attachedTo("500018", "500023~turncoat")] },
  { line: "500019:A:2", name: "Forced: when this quest is defeated it flips over and its side B is revealed", layout: { staging: [{ code: "500019", progress: 4 }], engaged: [{ code: "500023", seat: 0 }], phase: "Quest", deck: ["f0"] }, act: endPhase, expect: [side("500019", "B"), zone("500019", "attached")] },
  { line: "500019:B:1", name: "the attached Shirriff loses the enemy type and is an ally with Willpower equal to its Threat", layout: { staging: [{ code: "500019", progress: 4 }], engaged: [{ code: "500023", seat: 0 }], phase: "Quest", deck: ["f0"] }, act: endPhase, expect: [zone("500023~turncoat", "play"), stat("500023~turncoat", "willpower", 1)] },
  { line: "500019:B:2", name: "When Revealed: the Shirriff engaged with the player is controlled by them and Roused Hobbits attaches to it", layout: { staging: [{ code: "500019", progress: 4 }], engaged: [{ code: "500023", seat: 0 }], phase: "Quest", deck: ["f0"] }, act: endPhase, expect: [attachedTo("500019", "500023~turncoat")] },
  { line: "500021:A:2", name: "Forced: when this quest is defeated it flips over and its side B is revealed", layout: { staging: [{ code: "500021", progress: 8 }], engaged: [{ code: "500023", seat: 0 }], phase: "Quest", deck: ["f0"] }, act: endPhase, expect: [side("500021", "B"), zone("500021", "attached")] },
  { line: "500021:B:1", name: "the attached Shirriff loses the enemy type and is an ally with Willpower equal to its Threat", layout: { staging: [{ code: "500021", progress: 8 }], engaged: [{ code: "500023", seat: 0 }], phase: "Quest", deck: ["f0"] }, act: endPhase, expect: [zone("500023~turncoat", "play"), stat("500023~turncoat", "willpower", 1)] },
  { line: "500021:B:2", name: "When Revealed: the Shirriff engaged with the player is controlled by them and Roused Hobbits attaches to it", layout: { staging: [{ code: "500021", progress: 8 }], engaged: [{ code: "500023", seat: 0 }], phase: "Quest", deck: ["f0"] }, act: endPhase, expect: [attachedTo("500021", "500023~turncoat")] },
  { line: "500022:A:3", name: "Forced: when this quest is defeated it flips over and its side B is revealed", layout: { staging: [{ code: "500022", progress: 2 }], engaged: [{ code: "500023", seat: 0 }], phase: "Quest", deck: ["f0"] }, act: endPhase, expect: [side("500022", "B"), zone("500022", "attached")] },
  { line: "500022:B:1", name: "the attached Shirriff loses the enemy type and is an ally with Willpower equal to its Threat", layout: { staging: [{ code: "500022", progress: 2 }], engaged: [{ code: "500023", seat: 0 }], phase: "Quest", deck: ["f0"] }, act: endPhase, expect: [zone("500023~turncoat", "play"), stat("500023~turncoat", "willpower", 1)] },
  { line: "500022:B:2", name: "When Revealed: the Shirriff engaged with the player is controlled by them and Roused Hobbits attaches to it", layout: { staging: [{ code: "500022", progress: 2 }], engaged: [{ code: "500023", seat: 0 }], phase: "Quest", deck: ["f0"] }, act: endPhase, expect: [attachedTo("500022", "500023~turncoat")] },
  { line: "500020:A:1", name: "Forced: after a Gang of Ruffians is defeated this card flips over and its side B is revealed", layout: { staging: ["500020"], engaged: [{ code: "500023", seat: 0 }, { code: "500026", seat: 0 }], phase: "Quest", deck: ["f0"] }, act: announce("enemyDestroyed", "500026", { seat: 0 }), expect: [side("500020", "B"), attachedTo("500020", "500023~turncoat")] },
  { line: "500020:B:1", name: "the attached Shirriff loses the enemy type and is an ally with Willpower equal to its Threat", layout: { staging: ["500020"], engaged: [{ code: "500023", seat: 0 }, { code: "500026", seat: 0 }], phase: "Quest", deck: ["f0"] }, act: announce("enemyDestroyed", "500026", { seat: 0 }), expect: [zone("500023~turncoat", "play"), stat("500023~turncoat", "willpower", 1)] },
  { line: "500020:B:2", name: "When Revealed: the Shirriff engaged with the player is controlled by them and Roused Hobbits attaches to it", layout: { staging: ["500020"], engaged: [{ code: "500023", seat: 0 }, { code: "500026", seat: 0 }], phase: "Quest", deck: ["f0"] }, act: announce("enemyDestroyed", "500026", { seat: 0 }), expect: [attachedTo("500020", "500023~turncoat")] },
  { line: "500001:A:1", name: "Setup: the set-aside Sharkey cards form the Sharkey deck and the table notes the progress questing places", layout: { stage: "500001", setAside: ["500010", "500011", "500012", "500013", "500014", "500023"] }, act: resolve("500001", "setup"), expect: [count("500010", "sharkeyDeck", 1), count("500014", "sharkeyDeck", 1), zone("500023", "setAside"), flag("table", "noteQuestingProgress")] },
  { line: "500003:A:1", name: "When Revealed: 3 of the set-aside non-Doom side quests are put into play", layout: { stage: "500003", setAside: ["500015", "500016", "500017", "500018"] }, act: resolve("500003", "whenRevealed"), expect: [zone("500016", "staging"), zone("500017", "staging"), zone("500018", "staging"), zone("500015", "setAside")] },
  { line: "500004:A:1", name: "When Revealed: the Shirriffs leave the game, the Gang of Ruffians is engaged and the encounter side quests leave the game", layout: { stage: "500004", staging: ["500023", "500016"], deck: ["500024", "f0", "f0"], victory: ["500026"], discard: ["500025"] }, act: resolve("500004", "whenRevealed"), expect: [zone("500023", "removed"), zone("500026", "engaged"), zone("500016", "removed"), count("500024", "staging", 1)] },
  { line: "500004:A:1", name: "with no Gang of Ruffians to find, what follows Then is not attempted: the side quests stay", layout: { stage: "500004", staging: ["500023", "500016"], deck: ["500024", "f0", "f0"] }, act: resolve("500004", "whenRevealed"), expect: [zone("500023", "removed"), zone("500016", "staging"), count("500024", "encounterDeck", 1)] },
  { line: "500007:A:1", name: "he is immune to player card effects, cannot be engaged and Sharkey card effects cannot be canceled", layout: { staging: ["500007"] }, act: [], expect: [flag("500007", "immuneToPlayerCards"), flag("500007", "cannotBeEngaged"), flag("table", "sharkeyUncancelable")] },
  { line: "500007:A:2", name: "Forced: at the end of the staging step he gets 1 token per player and the first player reveals the top Sharkey card, which goes to the bottom of the deck", layout: { staging: ["500007"], piles: { sharkeyDeck: ["500011", "500014"] }, exhaustedCards: ["dh1"] }, act: announce("stagingStepEnds"), expect: [resourcesOn("500007", 1), damageOn("dh1", 1), count("500011", "sharkeyDeck", 1)] },
  { line: "500012:A:1", name: "When Revealed: a random ally deals its Attack to a hero and is discarded, and the attachments stay", layout: { play: ["ally"], attached: [{ code: "attachment", to: "dh1" }] }, act: resolve("500012", "whenRevealed"), expect: [damageOn("dh1", 1), zone("ally", "discard"), zone("attachment", "play")] },
  { line: "500012:A:1", name: "with no ally the player discards all attachments of the hero with the most", layout: { attached: [{ code: "attachment", to: "dh1" }] }, act: resolve("500012", "whenRevealed"), expect: [zone("attachment", "discard"), damageOn("dh1", 0)] },
  { line: "500029:A:1", name: "After it becomes the active location each character with 2 or more printed Attack exhausts", layout: { staging: ["500029"], play: ["ally"] }, act: announce("becameActive", "500029"), expect: [exhausted("dh1"), exhausted("dh2"), exhausted("ally", false)] },
  { line: "500005:B:1", name: "X is 6 Per Player and the stage cannot have more progress than the tokens on Saruman", layout: { stage: "500005" }, act: [], expect: [stat("500005", "questPoints", 6), flag("500005", "stageCappedByTokens")] },
  { line: "500027:A:2", name: "When Revealed: the highest cost ally you control goes under it", layout: { staging: ["500027"], play: ["ally"] }, act: resolve("500027", "whenRevealed"), expect: [zone("ally", "captured")] },
  { line: "500027:A:3", name: "Forced: after it is explored the ally under it comes back into play", layout: { staging: ["500027"], play: ["ally"] }, act: [resolve("500027", "whenRevealed"), announce("leftPlay", "500027", { explored: true })], expect: [zone("ally", "play"), exhausted("ally", false)] },
];

if (ROWS.length > 0) cardSpecs("the-scouring-of-the-shire", ROWS);
else describe("the-scouring-of-the-shire card specs", () => it.todo("a row for each record whose behaviour needs a game moment"));
