// Rules: TODO name the rule ids the rows exercise (data/rules/entries.json).
import { describe, it } from "vitest";

import { cardSpecs, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for The Nine are Abroad (alep-standalone-scenarios part 2): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards).
// `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests).
// TODO: the rows; the todo below stands in until there is one.
const ROWS: readonly Row[] = [
  // 501011 Search for the Nine.
  // 501011:B:2 printed: When the number of Nazgûl enemies in play matches the number of groups, advance to stage 2A at the end of the current phase.
  // records 501011:triggered:1; timing triggered
  { line: "501011:B:2", name: "When the number of Nazgûl enemies in play matches the number of", todo: "write the row from the printed line (1 record, timing triggered)", layout: {}, act: [], expect: [] },

  // 501012 To Mordor We Will Send Them.
  // 501012:A:1 printed: When Revealed: Remove all resource tokens from each region. Flip Shadows of Terror over, Found side faceup. Attach the set aside Chief of the Nine objective to the Nazgûl enemy that entered play last. That enemy is "the Witch-king". If there are other groups, take a moment to strategize with them about who will handle each Nazgûl enemy.
  // records 501012:whenRevealed:1; timing whenRevealed
  { line: "501012:A:1", name: "When Revealed: Remove all resource tokens from each region. Flip", todo: "write the row from the printed line (1 record, timing whenRevealed)", layout: {}, act: [], expect: [] },
  // 501012:B:1 printed: When calculating the remaining hit points of a Nazgûl enemy, add up all damage on each copy of that enemy among all groups.
  // records 501012:constant:1; timing constant
  { line: "501012:B:1", name: "When calculating the remaining hit points of a Nazgûl enemy, add up", todo: "write the row from the printed line (1 record, timing constant)", layout: {}, act: [], expect: [] },
  // 501012:B:3 printed: If there are no Nazgûl enemies in play, the players win the game.
  // records 501012:constant:3; timing constant
  { line: "501012:B:3", name: "If there are no Nazgûl enemies in play, the players win the game.", todo: "write the row from the printed line (1 record, timing constant)", layout: {}, act: [], expect: [] },

  // 501013 Chief of the Nine.
  // 501013:A:1 printed: The Witch-king gets +5 Threat, +2 Attack, and its attacks are immune to sentinel. Your group cannot deal it more than 5 Per Player damage per round, and it cannot be defeated while there are other Nazgûl enemies in play.
  // records 501013:constant:1, 501013:constant:2, 501013:constant:7, 501013:constant:8, 501013:constant:9, 501013:constant:10; timing constant
  { line: "501013:A:1", name: "The Witch-king gets +5 Threat, +2 Attack, and its attacks are immune", todo: "write the row from the printed line (6 records, timing constant)", layout: {}, act: [], expect: [] },
  // 501013:A:2 printed: Instead of its printed hit points, the Witch-king has 10 hit points for each group, plus 5 hit points for each player among all groups.
  // records 501013:constant:21, 501013:constant:23, 501013:constant:24; timing constant
  { line: "501013:A:2", name: "Instead of its printed hit points, the Witch-king has 10 hit points", todo: "write the row from the printed line (3 records, timing constant)", layout: {}, act: [], expect: [] },

  // 501014 Shadows of Terror.
  // 501014:A:1 printed: Nazgûl enemies are immune to player card effects and cannot be optionally engaged.
  // records 501014:constant:1; timing constant
  { line: "501014:A:1", name: "Nazgûl enemies are immune to player card effects and cannot be", todo: "write the row from the printed line (1 record, timing constant)", layout: {}, act: [], expect: [] },
  // 501014:A:2 printed: Forced: The first time a Nazgûl enemy is revealed each round, the first player must trigger its shadow effect.
  // records 501014:forced:1; timing forced
  { line: "501014:A:2", name: "Forced: The first time a Nazgûl enemy is revealed each round, the", todo: "write the row from the printed line (1 record, timing forced)", layout: {}, act: [], expect: [] },
  // 501014:B:1 printed: Nazgûl enemies are immune to player card effects and cannot be optionally engaged. Nazgûl enemies on your current region are considered to be engaged with each player.
  // records 501014:constant:2, 501014:constant:3; timing constant
  { line: "501014:B:1", name: "Nazgûl enemies are immune to player card effects and cannot be", todo: "write the row from the printed line (2 records, timing constant)", layout: {}, act: [], expect: [] },
  // 501014:B:2 printed: Forced: After a Nazgûl enemy attacks, it triggers its own shadow effect.
  // records 501014:forced:2; timing forced
  { line: "501014:B:2", name: "Forced: After a Nazgûl enemy attacks, it triggers its own shadow", todo: "write the row from the printed line (1 record, timing forced)", layout: {}, act: [], expect: [] },
  // 501014:B:3 printed: Forced: At the end of the round, each player triggers the Witch-king's shadow effect.
  // records 501014:forced:3; timing forced
  { line: "501014:B:3", name: "Forced: At the end of the round, each player triggers the Witch-king's", todo: "write the row from the printed line (1 record, timing forced)", layout: {}, act: [], expect: [] },

  // 501015 Dúnedain Tracker.
  // 501015:A:1 printed: Cannot quest. If Dúnedain Tracker leaves play, remove it from the game.
  // records 501015:constant:1; timing constant
  { line: "501015:A:1", name: "Cannot quest. If Dúnedain Tracker leaves play, remove it from the", todo: "write the row from the printed line (1 record, timing constant)", layout: {}, act: [], expect: [] },
  // 501015:A:2 printed: Planning Action: Exhaust Dúnedain Tracker to reveal the bottommost location in the encounter discard pile.
  // records 501015:action:1; timing action
  { line: "501015:A:2", name: "Planning Action: Exhaust Dúnedain Tracker to reveal the bottommost", todo: "write the row from the printed line (1 record, timing action)", layout: {}, act: [], expect: [] },
  // 501015:B:3 printed: Action: Discard Dúnedain Tracker to move 1 resource token from a region in your map to a copy of that region in another group's map.
  // records 501015:action:3; timing action
  { line: "501015:B:3", name: "Action: Discard Dúnedain Tracker to move 1 resource token from a", todo: "write the row from the printed line (1 record, timing action)", layout: {}, act: [], expect: [] },

  // 501016 Nameless Fear.
  // 501016:A:2 printed: When Revealed: Place Nameless Fear between Eriador and Mirkwood. Cannot be canceled.
  // records 501016:whenRevealed:1; timing whenRevealed
  { line: "501016:A:2", name: "When Revealed: Place Nameless Fear between Eriador and Mirkwood.", todo: "write the row from the printed line (1 record, timing whenRevealed)", layout: {}, act: [], expect: [] },
  // 501016:A:3 printed: Forced: After your group moves between Eriador and Mirkwood, add Nameless Fear to the victory display. Then, deal 5 damage to 1 hero the players control.
  // records 501016:forced:1; timing forced
  { line: "501016:A:3", name: "Forced: After your group moves between Eriador and Mirkwood, add", todo: "write the row from the printed line (1 record, timing forced)", layout: {}, act: [], expect: [] },

  // 501017 Birds of Ill Omen.
  // 501017:A:2 printed: When Revealed: Place Birds of Ill Omen between Enedwaith and Rohan. Cannot be canceled.
  // records 501017:whenRevealed:1; timing whenRevealed
  { line: "501017:A:2", name: "When Revealed: Place Birds of Ill Omen between Enedwaith and Rohan.", todo: "write the row from the printed line (1 record, timing whenRevealed)", layout: {}, act: [], expect: [] },
  // 501017:A:3 printed: Forced: After your group moves between Enedwaith and Rohan, trigger doomed 2.
  // records 501017:forced:1; timing forced
  { line: "501017:A:3", name: "Forced: After your group moves between Enedwaith and Rohan, trigger", todo: "write the row from the printed line (1 record, timing forced)", layout: {}, act: [], expect: [] },

  // 501018 The First Rider.
  // 501018:A:1 printed: When Revealed: This card gains surge. Discard this card.
  // records 501018:whenRevealed:1; timing whenRevealed
  { line: "501018:A:1", name: "When Revealed: This card gains surge. Discard this card.", todo: "write the row from the printed line (1 record, timing whenRevealed)", layout: {}, act: [], expect: [] },

  // 501019 The Second Rider.
  // 501019:A:1 printed: When Revealed: This card gains surge. Discard this card.
  // records 501019:whenRevealed:1; timing whenRevealed
  { line: "501019:A:1", name: "When Revealed: This card gains surge. Discard this card.", todo: "write the row from the printed line (1 record, timing whenRevealed)", layout: {}, act: [], expect: [] },
  // 501019:A:2 printed: Rumor: Each player must trigger this card's shadow effect. Choose either the region north or south of your current region and place 1 resource token on it.
  // records 501019:triggered:1; timing triggered
  { line: "501019:A:2", name: "Rumor: Each player must trigger this card's shadow effect. Choose", todo: "write the row from the printed line (1 record, timing triggered)", layout: {}, act: [], expect: [] },
  // 501019:A:3 printed: Shadow: Discard 1 resource from the pool of each hero you control.
  // records 501019:shadow:1; timing shadow
  { line: "501019:A:3", name: "Shadow: Discard 1 resource from the pool of each hero you control.", todo: "write the row from the printed line (1 record, timing shadow)", layout: {}, act: [], expect: [] },

  // 501020 The Third Rider.
  // 501020:A:1 printed: When Revealed: This card gains surge. Discard this card.
  // records 501020:whenRevealed:1; timing whenRevealed
  { line: "501020:A:1", name: "When Revealed: This card gains surge. Discard this card.", todo: "write the row from the printed line (1 record, timing whenRevealed)", layout: {}, act: [], expect: [] },
  // 501020:A:2 printed: Rumor: Each player must trigger this card's shadow effect. Choose either the region northeast or southwest of your current region and place 1 resource token on it.
  // records 501020:triggered:1; timing triggered
  { line: "501020:A:2", name: "Rumor: Each player must trigger this card's shadow effect. Choose", todo: "write the row from the printed line (1 record, timing triggered)", layout: {}, act: [], expect: [] },
  // 501020:A:3 printed: Shadow: Exhaust 1 hero you control.
  // records 501020:shadow:1; timing shadow
  { line: "501020:A:3", name: "Shadow: Exhaust 1 hero you control.", todo: "write the row from the printed line (1 record, timing shadow)", layout: {}, act: [], expect: [] },

  // 501021 The Fourth Rider.
  // 501021:A:1 printed: When Revealed: This card gains surge. Discard this card.
  // records 501021:whenRevealed:1; timing whenRevealed
  { line: "501021:A:1", name: "When Revealed: This card gains surge. Discard this card.", todo: "write the row from the printed line (1 record, timing whenRevealed)", layout: {}, act: [], expect: [] },
  // 501021:A:2 printed: Rumor: Each player must trigger this card's shadow effect. Choose either the region southeast or northwest of your current region and place 1 resource token on it.
  // records 501021:triggered:1; timing triggered
  { line: "501021:A:2", name: "Rumor: Each player must trigger this card's shadow effect. Choose", todo: "write the row from the printed line (1 record, timing triggered)", layout: {}, act: [], expect: [] },
  // 501021:A:3 printed: Shadow: Discard 1 random card from your hand.
  // records 501021:shadow:1; timing shadow
  { line: "501021:A:3", name: "Shadow: Discard 1 random card from your hand.", todo: "write the row from the printed line (1 record, timing shadow)", layout: {}, act: [], expect: [] },

  // 501022 The Fifth Rider.
  // 501022:A:1 printed: When Revealed: This card gains surge. Discard this card.
  // records 501022:whenRevealed:1; timing whenRevealed
  { line: "501022:A:1", name: "When Revealed: This card gains surge. Discard this card.", todo: "write the row from the printed line (1 record, timing whenRevealed)", layout: {}, act: [], expect: [] },
  // 501022:A:2 printed: Rumor: Each player must trigger this card's shadow effect. Choose either the region north or south of your current region and place 1 resource token on it.
  // records 501022:triggered:1; timing triggered
  { line: "501022:A:2", name: "Rumor: Each player must trigger this card's shadow effect. Choose", todo: "write the row from the printed line (1 record, timing triggered)", layout: {}, act: [], expect: [] },
  // 501022:A:3 printed: Shadow: Deal 2 damage to a character you control.
  // records 501022:shadow:1; timing shadow
  { line: "501022:A:3", name: "Shadow: Deal 2 damage to a character you control.", todo: "write the row from the printed line (1 record, timing shadow)", layout: {}, act: [], expect: [] },

  // 501023 The Sixth Rider.
  // 501023:A:1 printed: When Revealed: This card gains surge. Discard this card.
  // records 501023:whenRevealed:1; timing whenRevealed
  { line: "501023:A:1", name: "When Revealed: This card gains surge. Discard this card.", todo: "write the row from the printed line (1 record, timing whenRevealed)", layout: {}, act: [], expect: [] },
  // 501023:A:2 printed: Rumor: Each player must trigger this card's shadow effect. Choose either the region east or west of your current region and place 1 resource token on it.
  // records 501023:triggered:1; timing triggered
  { line: "501023:A:2", name: "Rumor: Each player must trigger this card's shadow effect. Choose", todo: "write the row from the printed line (1 record, timing triggered)", layout: {}, act: [], expect: [] },
  // 501023:A:3 printed: Shadow: Discard an attachment you control.
  // records 501023:shadow:1; timing shadow
  { line: "501023:A:3", name: "Shadow: Discard an attachment you control.", todo: "write the row from the printed line (1 record, timing shadow)", layout: {}, act: [], expect: [] },

  // 501024 The Seventh Rider.
  // 501024:A:1 printed: When Revealed: This card gains surge. Discard this card.
  // records 501024:whenRevealed:1; timing whenRevealed
  { line: "501024:A:1", name: "When Revealed: This card gains surge. Discard this card.", todo: "write the row from the printed line (1 record, timing whenRevealed)", layout: {}, act: [], expect: [] },
  // 501024:A:2 printed: Rumor: Each player must trigger this card's shadow effect. Choose either the region northeast or southwest of your current region and place 1 resource token on it.
  // records 501024:triggered:1; timing triggered
  { line: "501024:A:2", name: "Rumor: Each player must trigger this card's shadow effect. Choose", todo: "write the row from the printed line (1 record, timing triggered)", layout: {}, act: [], expect: [] },
  // 501024:A:3 printed: Shadow: Choose 1 ready ally you control. Exhaust it and deal 1 damage to it.
  // records 501024:shadow:1; timing shadow
  { line: "501024:A:3", name: "Shadow: Choose 1 ready ally you control. Exhaust it and deal 1 damage", todo: "write the row from the printed line (1 record, timing shadow)", layout: {}, act: [], expect: [] },

  // 501025 The Eighth Rider.
  // 501025:A:1 printed: When Revealed: This card gains surge. Discard this card.
  // records 501025:whenRevealed:1; timing whenRevealed
  { line: "501025:A:1", name: "When Revealed: This card gains surge. Discard this card.", todo: "write the row from the printed line (1 record, timing whenRevealed)", layout: {}, act: [], expect: [] },
  // 501025:A:2 printed: Rumor: Each player must trigger this card's shadow effect. Choose either the region southeast or northwest of your current region and place 1 resource token on it.
  // records 501025:triggered:1; timing triggered
  { line: "501025:A:2", name: "Rumor: Each player must trigger this card's shadow effect. Choose", todo: "write the row from the printed line (1 record, timing triggered)", layout: {}, act: [], expect: [] },
  // 501025:A:3 printed: Shadow: Discard the top card of your deck, then discard 1 copy of that card from play.
  // records 501025:shadow:1; timing shadow
  { line: "501025:A:3", name: "Shadow: Discard the top card of your deck, then discard 1 copy of that", todo: "write the row from the printed line (1 record, timing shadow)", layout: {}, act: [], expect: [] },

  // 501026 The Ninth Rider.
  // 501026:A:1 printed: When Revealed: This card gains surge. Discard this card.
  // records 501026:whenRevealed:1; timing whenRevealed
  { line: "501026:A:1", name: "When Revealed: This card gains surge. Discard this card.", todo: "write the row from the printed line (1 record, timing whenRevealed)", layout: {}, act: [], expect: [] },
  // 501026:A:2 printed: Rumor: Each player must trigger this card's shadow effect. Place 1 resource token on your current region.
  // records 501026:triggered:1; timing triggered
  { line: "501026:A:2", name: "Rumor: Each player must trigger this card's shadow effect. Place 1", todo: "write the row from the printed line (1 record, timing triggered)", layout: {}, act: [], expect: [] },
  // 501026:A:3 printed: Shadow: Discard the top card of the encounter deck. If it is a non-unique enemy, engage it.
  // records 501026:shadow:1; timing shadow
  { line: "501026:A:3", name: "Shadow: Discard the top card of the encounter deck. If it is a", todo: "write the row from the printed line (1 record, timing shadow)", layout: {}, act: [], expect: [] },

  // 501027 Johnny Goblin-fingers.
  // 501027:A:1 printed: While not engaged, place this card on Eriador.
  // records 501027:constant:1; timing constant
  { line: "501027:A:1", name: "While not engaged, place this card on Eriador.", todo: "write the row from the printed line (1 record, timing constant)", layout: {}, act: [], expect: [] },
  // 501027:A:2 printed: Forced: When Johnny Goblin-fingers is defeated, your group investigates rumors.
  // records 501027:forced:1; timing forced
  { line: "501027:A:2", name: "Forced: When Johnny Goblin-fingers is defeated, your group", todo: "write the row from the printed line (1 record, timing forced)", layout: {}, act: [], expect: [] },
  // 501027:A:3 printed: Shadow: Reveal Johnny Goblin-fingers.
  // records 501027:shadow:1; timing shadow
  { line: "501027:A:3", name: "Shadow: Reveal Johnny Goblin-fingers.", todo: "write the row from the printed line (1 record, timing shadow)", layout: {}, act: [], expect: [] },

  // 501028 Pursuing Wargs.
  // 501028:A:1 printed: While not engaged, place this card on your current region.
  // records 501028:constant:1; timing constant
  { line: "501028:A:1", name: "While not engaged, place this card on your current region.", todo: "write the row from the printed line (1 record, timing constant)", layout: {}, act: [], expect: [] },
  // 501028:A:2 printed: Pursuing Wargs cannot take combat damage unless it has been dealt a shadow card with a shadow effect this round.
  // records 501028:constant:2, 501028:forced:1; timing constant, forced
  { line: "501028:A:2", name: "Pursuing Wargs cannot take combat damage unless it has been dealt a", todo: "write the row from the printed line (2 records, timing constant, forced)", layout: {}, act: [], expect: [] },
  // 501028:A:3 printed: Shadow: Engage Pursuing Wargs.
  // records 501028:shadow:1; timing shadow
  { line: "501028:A:3", name: "Shadow: Engage Pursuing Wargs.", todo: "write the row from the printed line (1 record, timing shadow)", layout: {}, act: [], expect: [] },

  // 501029 Roaming Easterling.
  // 501029:A:1 printed: While not engaged, place this card on Rhovanion.
  // records 501029:constant:1; timing constant
  { line: "501029:A:1", name: "While not engaged, place this card on Rhovanion.", todo: "write the row from the printed line (1 record, timing constant)", layout: {}, act: [], expect: [] },
  // 501029:A:2 printed: If Roaming Easterling did not enter play this round, it gets +2 Attack.
  // records 501029:constant:2; timing constant
  { line: "501029:A:2", name: "If Roaming Easterling did not enter play this round, it gets +2", todo: "write the row from the printed line (1 record, timing constant)", layout: {}, act: [], expect: [] },
  // 501029:A:3 printed: Rumor: The first player engages this enemy. Choose either the region north or south of your current region and place 1 resource token on it.
  // records 501029:triggered:1; timing triggered
  { line: "501029:A:3", name: "Rumor: The first player engages this enemy. Choose either the region", todo: "write the row from the printed line (1 record, timing triggered)", layout: {}, act: [], expect: [] },

  // 501030 South Downs Troll.
  // 501030:A:1 printed: While not engaged, place this card on Eriador.
  // records 501030:constant:1; timing constant
  { line: "501030:A:1", name: "While not engaged, place this card on Eriador.", todo: "write the row from the printed line (1 record, timing constant)", layout: {}, act: [], expect: [] },
  // 501030:A:2 printed: Excess combat damage dealt by South Downs Troll must be assigned as an increase to your threat.
  // records 501030:constant:2; timing constant
  { line: "501030:A:2", name: "Excess combat damage dealt by South Downs Troll must be assigned as an", todo: "write the row from the printed line (1 record, timing constant)", layout: {}, act: [], expect: [] },
  // 501030:A:3 printed: Shadow: Attacking enemy gets +1 Attack. If this attack destroys a character, attacking enemy makes an additional attack against you.
  // records 501030:shadow:1; timing shadow
  { line: "501030:A:3", name: "Shadow: Attacking enemy gets +1 Attack. If this attack destroys a", todo: "write the row from the printed line (1 record, timing shadow)", layout: {}, act: [], expect: [] },

  // 501031 Barrow-wight.
  // 501031:A:1 printed: While not engaged, place this card on Arnor.
  // records 501031:constant:1; timing constant
  { line: "501031:A:1", name: "While not engaged, place this card on Arnor.", todo: "write the row from the printed line (1 record, timing constant)", layout: {}, act: [], expect: [] },
  // 501031:A:2 printed: Characters attacking or defending Barrow-wight use their Willpower in place of their Attack and Defense.
  // records 501031:constant:2; timing constant
  { line: "501031:A:2", name: "Characters attacking or defending Barrow-wight use their Willpower in", todo: "write the row from the printed line (1 record, timing constant)", layout: {}, act: [], expect: [] },
  // 501031:A:3 printed: Rumor: The first player engages this enemy. Choose either the region east or west of your current region and place 1 resource token on it.
  // records 501031:triggered:1; timing triggered
  { line: "501031:A:3", name: "Rumor: The first player engages this enemy. Choose either the region", todo: "write the row from the printed line (1 record, timing triggered)", layout: {}, act: [], expect: [] },

  // 501032 Dunlending Warband.
  // 501032:A:1 printed: While not engaged, place this card on Enedwaith.
  // records 501032:constant:1; timing constant
  { line: "501032:A:1", name: "While not engaged, place this card on Enedwaith.", todo: "write the row from the printed line (1 record, timing constant)", layout: {}, act: [], expect: [] },
  // 501032:A:2 printed: X is the number of cards in the hand of the player with the greatest number of cards in their hand.
  // records 501032:constant:2; timing constant
  { line: "501032:A:2", name: "X is the number of cards in the hand of the player with the greatest", todo: "write the row from the printed line (1 record, timing constant)", layout: {}, act: [], expect: [] },
  // 501032:A:3 printed: Shadow: Deal 1 damage to the defending character.
  // records 501032:shadow:1; timing shadow
  { line: "501032:A:3", name: "Shadow: Deal 1 damage to the defending character.", todo: "write the row from the printed line (1 record, timing shadow)", layout: {}, act: [], expect: [] },

  // 501033 Morgul Scout.
  // 501033:A:1 printed: While not engaged, place this card on Gondor.
  // records 501033:constant:1; timing constant
  { line: "501033:A:1", name: "While not engaged, place this card on Gondor.", todo: "write the row from the printed line (1 record, timing constant)", layout: {}, act: [], expect: [] },
  // 501033:A:2 printed: Forced: After Morgul Scout is destroyed, reveal an encounter card.
  // records 501033:forced:1; timing forced
  { line: "501033:A:2", name: "Forced: After Morgul Scout is destroyed, reveal an encounter card.", todo: "write the row from the printed line (1 record, timing forced)", layout: {}, act: [], expect: [] },
  // 501033:A:3 printed: Rumor: The first player engages this enemy. Choose either the region northeast or southwest of your current region and place 1 resource token on it.
  // records 501033:triggered:1; timing triggered
  { line: "501033:A:3", name: "Rumor: The first player engages this enemy. Choose either the region", todo: "write the row from the printed line (1 record, timing triggered)", layout: {}, act: [], expect: [] },

  // 501034 Anfalas Pillager.
  // 501034:A:1 printed: While not engaged, place this card on The Outlands. Anfalas Pillager gets +1 Defense for each resource token on it.
  // records 501034:constant:1, 501034:constant:2; timing constant
  { line: "501034:A:1", name: "While not engaged, place this card on The Outlands. Anfalas Pillager", todo: "write the row from the printed line (2 records, timing constant)", layout: {}, act: [], expect: [] },
  // 501034:A:2 printed: Forced: After Anfalas Pillager attacks, move 1 resource from a hero you control to Anfalas Pillager.
  // records 501034:forced:1; timing forced
  { line: "501034:A:2", name: "Forced: After Anfalas Pillager attacks, move 1 resource from a hero", todo: "write the row from the printed line (1 record, timing forced)", layout: {}, act: [], expect: [] },
  // 501034:A:3 printed: Rumor: The first player engages this enemy. Choose either the region southeast or northwest of your current region and place 1 resource token on it.
  // records 501034:triggered:1; timing triggered
  { line: "501034:A:3", name: "Rumor: The first player engages this enemy. Choose either the region", todo: "write the row from the printed line (1 record, timing triggered)", layout: {}, act: [], expect: [] },

  // 501035 Gladden Fields.
  // 501035:A:2 printed: Forced: After Gladden Fields is explored, choose a group. If you are in stage 1, place 1 resource token on that group's Mirkwood region. Then, your group investigates rumors.
  // records 501035:forced:2; timing forced
  { line: "501035:A:2", name: "Forced: After Gladden Fields is explored, choose a group. If you are", todo: "write the row from the printed line (1 record, timing forced)", layout: {}, act: [], expect: [] },

  // 501036 Icebay of Forochel.
  // 501036:A:1 printed: Forced: After this card enters play, place it on The Blue Mountains. Then, the first player must discard the highest cost attachment they control.
  // records 501036:forced:1; timing forced
  { line: "501036:A:1", name: "Forced: After this card enters play, place it on The Blue Mountains.", todo: "write the row from the printed line (1 record, timing forced)", layout: {}, act: [], expect: [] },
  // 501036:A:2 printed: Forced: After Icebay of Forochel is explored, choose a group. Reduce each player's threat in that group by 5. Then, your group investigates rumors.
  // records 501036:forced:2; timing forced
  { line: "501036:A:2", name: "Forced: After Icebay of Forochel is explored, choose a group. Reduce", todo: "write the row from the printed line (1 record, timing forced)", layout: {}, act: [], expect: [] },

  // 501037 The Carrock.
  // 501037:A:1 printed: Forced: After this card enters play, place it on Rhovanion. Then, each player must exhaust 1 non-Creature character they control.
  // records 501037:forced:1; timing forced
  { line: "501037:A:1", name: "Forced: After this card enters play, place it on Rhovanion. Then, each", todo: "write the row from the printed line (1 record, timing forced)", layout: {}, act: [], expect: [] },

  // 501038 Old Púkel Land.
  // 501038:A:1 printed: Forced: After this card enters play, place it on The Outlands. Then, discard 1 resource from each hero in play.
  // records 501038:forced:1; timing forced
  { line: "501038:A:1", name: "Forced: After this card enters play, place it on The Outlands. Then", todo: "write the row from the printed line (1 record, timing forced)", layout: {}, act: [], expect: [] },
  // 501038:A:2 printed: Forced: When Old Púkel Land is explored, choose a group. Add 6 progress to that group's main quest for each player in that group (bypassing any active locations). Then, your group investigates rumors.
  // records 501038:forced:2; timing forced
  { line: "501038:A:2", name: "Forced: When Old Púkel Land is explored, choose a group. Add 6", todo: "write the row from the printed line (1 record, timing forced)", layout: {}, act: [], expect: [] },

  // 501039 Paths of the Dead.
  // 501039:A:1 printed: Forced: After this card enters play, place it on Rohan. Then, for each non-Noble hero in play, its controller must either exhaust it or deal 1 damage to it.
  // records 501039:forced:1; timing forced
  { line: "501039:A:1", name: "Forced: After this card enters play, place it on Rohan. Then, for each", todo: "write the row from the printed line (1 record, timing forced)", layout: {}, act: [], expect: [] },
  // 501039:A:2 printed: Forced: After Paths of the Dead is explored, choose a group. Deal 2 damage to all enemies engaged with that group's players. Then, your group investigates rumors.
  // records 501039:forced:2; timing forced
  { line: "501039:A:2", name: "Forced: After Paths of the Dead is explored, choose a group. Deal 2", todo: "write the row from the printed line (1 record, timing forced)", layout: {}, act: [], expect: [] },

  // 501040 The Anduin River.
  // 501040:A:1 printed: Forced: After this card enters play, place it on a River region without a copy of The Anduin River on it.
  // records 501040:forced:1; timing forced
  { line: "501040:A:1", name: "Forced: After this card enters play, place it on a River region", todo: "write the row from the printed line (1 record, timing forced)", layout: {}, act: [], expect: [] },
  // 501040:A:2 printed: Forced: After The Anduin River is explored, the first player shuffles up to 2 cards from their discard pile into their deck. Then, your group must investigate rumors.
  // records 501040:forced:2; timing forced
  { line: "501040:A:2", name: "Forced: After The Anduin River is explored, the first player shuffles", todo: "write the row from the printed line (1 record, timing forced)", layout: {}, act: [], expect: [] },

  // 501041 Shores of Belegaer.
  // 501041:A:1 printed: Forced: After this card enters play, place it on a Coastland region without a copy of Shores of Belegaer on it.
  // records 501041:forced:1; timing forced
  { line: "501041:A:1", name: "Forced: After this card enters play, place it on a Coastland region", todo: "write the row from the printed line (1 record, timing forced)", layout: {}, act: [], expect: [] },
  // 501041:A:2 printed: Forced: After Shores of Belegaer is explored, the first player reduces their threat by 2. Then, your group investigates rumors.
  // records 501041:forced:2; timing forced
  { line: "501041:A:2", name: "Forced: After Shores of Belegaer is explored, the first player reduces", todo: "write the row from the printed line (1 record, timing forced)", layout: {}, act: [], expect: [] },

  // 501042 Old North-South Road.
  // 501042:A:1 printed: Forced: After this card enters play, place it on a Road region without a copy of Old North-South Road on it.
  // records 501042:forced:1; timing forced
  { line: "501042:A:1", name: "Forced: After this card enters play, place it on a Road region without", todo: "write the row from the printed line (1 record, timing forced)", layout: {}, act: [], expect: [] },
  // 501042:A:2 printed: Forced: After Old North-South Road is explored, the first player discards the top 2 cards of their deck and may add 1 of those cards to their hand. Then, your group investigates rumors.
  // records 501042:forced:2; timing forced
  { line: "501042:A:2", name: "Forced: After Old North-South Road is explored, the first player", todo: "write the row from the printed line (1 record, timing forced)", layout: {}, act: [], expect: [] },

  // 501043 Late for Tea.
  // 501043:A:1 printed: When Revealed: Heal 1 damage from each character that shares a Trait with your current region. Deal 1 damage to each exhausted character that does not.
  // records 501043:whenRevealed:1; timing whenRevealed
  { line: "501043:A:1", name: "When Revealed: Heal 1 damage from each character that shares a Trait", todo: "write the row from the printed line (1 record, timing whenRevealed)", layout: {}, act: [], expect: [] },
  // 501043:A:2 printed: Rumor: Each player deals 3 damage among characters they control. Place 1 resource token on your current region.
  // records 501043:triggered:1; timing triggered
  { line: "501043:A:2", name: "Rumor: Each player deals 3 damage among characters they control. Place", todo: "write the row from the printed line (1 record, timing triggered)", layout: {}, act: [], expect: [] },

  // 501044 The Nine are Abroad.
  // 501044:A:2 printed: When Revealed: Announce to all groups, "The Nine are Abroad." Each player in each group must choose to either deal 1 damage to 1 character they control, or raise their threat by 1. Then, add The Nine are Abroad to the victory display.
  // records 501044:whenRevealed:1; timing whenRevealed
  { line: "501044:A:2", name: "When Revealed: Announce to all groups, \"The Nine are Abroad.\" Each", todo: "write the row from the printed line (1 record, timing whenRevealed)", layout: {}, act: [], expect: [] },
  // 501044:A:3 printed: Shadow: Resolve this card's "when revealed" effect.
  // records 501044:shadow:1; timing shadow
  { line: "501044:A:3", name: "Shadow: Resolve this card's \"when revealed\" effect.", todo: "write the row from the printed line (1 record, timing shadow)", layout: {}, act: [], expect: [] },

  // 501045 Ash Nazg Durbatulûk.
  // 501045:A:2 printed: When Revealed: Each player must resolve this card's shadow effect.
  // records 501045:whenRevealed:1; timing whenRevealed
  { line: "501045:A:2", name: "When Revealed: Each player must resolve this card's shadow effect.", todo: "write the row from the printed line (1 record, timing whenRevealed)", layout: {}, act: [], expect: [] },
  // 501045:A:3 printed: Shadow: For each attachment you control, either exhaust it, discard it, or deal 1 damage to its attached character.
  // records 501045:shadow:1; timing shadow
  { line: "501045:A:3", name: "Shadow: For each attachment you control, either exhaust it, discard", todo: "write the row from the printed line (1 record, timing shadow)", layout: {}, act: [], expect: [] },

  // 501046 Ash Nazg Gimbatul.
  // 501046:A:2 printed: When Revealed: Each player must resolve this card's shadow effect.
  // records 501046:whenRevealed:1; timing whenRevealed
  { line: "501046:A:2", name: "When Revealed: Each player must resolve this card's shadow effect.", todo: "write the row from the printed line (1 record, timing whenRevealed)", layout: {}, act: [], expect: [] },
  // 501046:A:3 printed: Shadow: Raise your threat by 2.
  // records 501046:shadow:1; timing shadow
  { line: "501046:A:3", name: "Shadow: Raise your threat by 2.", todo: "write the row from the printed line (1 record, timing shadow)", layout: {}, act: [], expect: [] },

  // 501047 Ash Nazg Thrakatulûk.
  // 501047:A:2 printed: When Revealed: Each player must resolve this card's shadow effect.
  // records 501047:whenRevealed:1; timing whenRevealed
  { line: "501047:A:2", name: "When Revealed: Each player must resolve this card's shadow effect.", todo: "write the row from the printed line (1 record, timing whenRevealed)", layout: {}, act: [], expect: [] },
  // 501047:A:3 printed: Shadow: Either engage a non-unique enemy on a region other than your current region, or discard the top 3 cards of the encounter deck and engage the topmost non-unique enemy in the encounter discard pile.
  // records 501047:shadow:1; timing shadow
  { line: "501047:A:3", name: "Shadow: Either engage a non-unique enemy on a region other than your", todo: "write the row from the printed line (1 record, timing shadow)", layout: {}, act: [], expect: [] },

  // 501048 Agh Burzum-ishi Krimpatul.
  // 501048:A:2 printed: When Revealed: Each player must resolve this card's shadow effect.
  // records 501048:whenRevealed:1; timing whenRevealed
  { line: "501048:A:2", name: "When Revealed: Each player must resolve this card's shadow effect.", todo: "write the row from the printed line (1 record, timing whenRevealed)", layout: {}, act: [], expect: [] },
  // 501048:A:3 printed: Shadow: Exhaust 1 character you control. Until the end of the round, your characters cannot be readied by player card effects.
  // records 501048:shadow:1; timing shadow
  { line: "501048:A:3", name: "Shadow: Exhaust 1 character you control. Until the end of the round", todo: "write the row from the printed line (1 record, timing shadow)", layout: {}, act: [], expect: [] },

  // 501049 Lost in Goblin Town.
  // 501049:A:1 printed: When Revealed: Attach to a hero. Counts as a Condition attachment with the text: "Attached hero cannot quest, attack, defend, or ready. Treat attached hero's text box as if it were blank, except for Traits. Response: After the players move between Arnor and Rhovanion, add Lost in Goblin Town to the victory display."
  // records 501049:whenRevealed:1, 501049:constant:1, 501049:response:1; timing whenRevealed, constant, response
  { line: "501049:A:1", name: "When Revealed: Attach to a hero. Counts as a Condition attachment with", todo: "write the row from the printed line (3 records, timing whenRevealed, constant, response)", layout: {}, act: [], expect: [] },

  // 501050 Charter the Dream-chaser.
  // 501050:A:2 printed: Charter the Dream-chaser cannot be chosen as the current quest during the quest phase unless your current region is Harlindon.
  // records 501050:constant:1; timing constant
  { line: "501050:A:2", name: "Charter the Dream-chaser cannot be chosen as the current quest during", todo: "write the row from the printed line (1 record, timing constant)", layout: {}, act: [], expect: [] },
  // 501050:A:3 printed: When Revealed: Place Charter the Dream-chaser to the west of Harlindon.
  // records 501050:whenRevealed:1; timing whenRevealed
  { line: "501050:A:3", name: "When Revealed: Place Charter the Dream-chaser to the west of", todo: "write the row from the printed line (1 record, timing whenRevealed)", layout: {}, act: [], expect: [] },
  // 501050:A:4 printed: Response: After Charter the Dream-chaser is defeated, move your group to any other Coastland region. If you are in stage 1, place 1 resource token on that region. Otherwise, place 4 progress tokens on a location on that region.
  // records 501050:response:1; timing response
  { line: "501050:A:4", name: "Response: After Charter the Dream-chaser is defeated, move your group", todo: "write the row from the printed line (1 record, timing response)", layout: {}, act: [], expect: [] },

  // 501051 Mordor.
  // 501051:A:2 printed: Mordor is not a map region, and cannot be chosen as the current quest during the quest phase unless your current region is Gondor.
  // records 501051:constant:1; timing constant
  { line: "501051:A:2", name: "Mordor is not a map region, and cannot be chosen as the current quest", todo: "write the row from the printed line (1 record, timing constant)", layout: {}, act: [], expect: [] },
  // 501051:A:3 printed: Black Speech card effects cannot be canceled.
  // records 501051:constant:2; timing constant
  { line: "501051:A:3", name: "Black Speech card effects cannot be canceled.", todo: "write the row from the printed line (1 record, timing constant)", layout: {}, act: [], expect: [] },
  // 501051:A:4 printed: When Revealed: Place Mordor to the east of Gondor.
  // records 501051:whenRevealed:1; timing whenRevealed
  { line: "501051:A:4", name: "When Revealed: Place Mordor to the east of Gondor.", todo: "write the row from the printed line (1 record, timing whenRevealed)", layout: {}, act: [], expect: [] },
  // 501051:A:5 printed: Forced: At the end of the round, raise each player's threat by 1.
  // records 501051:forced:1; timing forced
  { line: "501051:A:5", name: "Forced: At the end of the round, raise each player's threat by 1.", todo: "write the row from the printed line (1 record, timing forced)", layout: {}, act: [], expect: [] },

  // 501052 Rhûn.
  // 501052:A:2 printed: Rhûn is not a map region, and cannot be chosen as the current quest during the quest phase unless your current region is Rohan.
  // records 501052:constant:1; timing constant
  { line: "501052:A:2", name: "Rhûn is not a map region, and cannot be chosen as the current quest", todo: "write the row from the printed line (1 record, timing constant)", layout: {}, act: [], expect: [] },
  // 501052:A:3 printed: When Revealed: Place Rhûn to the east of Rohan.
  // records 501052:whenRevealed:1; timing whenRevealed
  { line: "501052:A:3", name: "When Revealed: Place Rhûn to the east of Rohan.", todo: "write the row from the printed line (1 record, timing whenRevealed)", layout: {}, act: [], expect: [] },
  // 501052:A:4 printed: Forced: At the end of the round, discard the top card of the encounter deck. If that card is a non-unique enemy, reveal it.
  // records 501052:forced:1; timing forced
  { line: "501052:A:4", name: "Forced: At the end of the round, discard the top card of the encounter", todo: "write the row from the printed line (1 record, timing forced)", layout: {}, act: [], expect: [] },
];

if (ROWS.length > 0) cardSpecs("the-nine-are-abroad", ROWS);
else describe("the-nine-are-abroad card specs", () => it.todo("a row for each record whose behaviour needs a game moment"));
