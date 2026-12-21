// Rules: rr.then, rr.lasting-effects, rr.forced, rr.response, rr.shadow-effects, rr.cancel, rr.travel, rr.explored, rr.engaged, rr.first-player, rr.ownership-and-control, alep.the-hobbit-quest-structure, alep.the-hobbit-stages, alep.the-hobbit-boons-area, alep.the-hobbit-resolution-effects, alep.the-hobbit-letter-b (data/rules/entries.json); docs/scenarios/alep-standalone-scenarios/alep-the-hobbit.md (Readings).
import { describe, it } from "vitest";

import { announce, answer, attack, cardSpecs, committed, count, damageOn, defend, deckCount, exhausted, flag, handCount, progressOn, quest, resolve, respond, resourcesOn, reveal, stat, threat, won, zone, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for The Hobbit (alep-standalone-scenarios part 4): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards).
// `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests). The lines that need the boons area, the tokens of the scenario or a whole round are tested in stages.test.ts, boons.test.ts and lines.test.ts.
const SIX_BOONS = ["503008", "503009", "503010", "503012", "503013", "503014"] as const;
const ROWS: readonly Row[] = [
  // 503001:B:1 printed: When Revealed: The first player may add Without a Hat to the staging area. If they do so, earn Lucky Number (see rules).
  { line: "503001:B:1", name: "When Revealed: Without a Hat joins the staging area and Lucky Number is earned", layout: { stage: "503001", setAside: ["503021", "503008"] }, act: [resolve("503001", "whenRevealed"), answer("hat")], expect: [zone("503021", "staging"), zone("503008", "boonsArea")] },
  // 503002:B:1 printed: Resolution: If there is at least 6 Per Player progress on this stage, earn No Bag Went Over Me. If Tom, Bert, and William is in the victory display, earn Sting.
  { line: "503002:B:1", name: "Resolution: 6 progress earns No Bag Went Over Me and Tom, Bert, and William in the victory display earns Sting", layout: { stage: "503002", progress: 6, victory: ["503027"], setAside: ["503009", "503010"] }, act: resolve("503002", "resolution"), expect: [zone("503009", "boonsArea"), zone("503010", "boonsArea")] },
  // 503003:B:2 printed: Resolution: If there is fewer than X progress on this stage, each player must choose: for each character you control, either discard it from play or discard the top 3 cards of your deck. X is twice the number of characters in play.
  { line: "503003:B:2", name: "Resolution: with too little progress a character is discarded or its player discards the top 3 cards", layout: { stage: "503003", progress: 3 }, act: [resolve("503003", "resolution"), answer("discard"), answer("mill")], expect: [zone("dh1", "discard"), zone("dh2", "heroes")] },
  // 503003:B:3 printed: Resolution: Add all Goblin and Warg enemies in play to the Stage 6 pile. The first player may add Two by Two to the staging area to earn Friend of Bears.
  { line: "503003:B:3", name: "Resolution: the Goblin and Warg enemies go to the Stage 6 pile and Two by Two is added to earn Friend of Bears", layout: { stage: "503003", progress: 10, staging: ["503043", "503046", "503027"], setAside: ["503022", "503014"] }, act: [resolve("503003", "resolution"), answer("bears")], expect: [zone("503043", "stage6Pile"), zone("503046", "stage6Pile"), zone("503027", "staging"), zone("503022", "staging"), zone("503014", "boonsArea")] },
  // 503004:A:2 printed: When Revealed: Each player places 1 poison token on 3 different non-Baggins characters they control (you may use progress tokens as poison tokens). Each player searches the encounter deck for 1 copy of Old Fat Spider and engages it. Shuffle the encounter deck. Discard cards from the encounter deck until a location is discarded and add it to the staging area.
  { line: "503004:A:2", name: "When Revealed: the characters take poison, Old Fat Spider is engaged and a location joins the staging area", layout: { stage: "503004", deck: ["f0", "503050", "f0", "503029"] }, act: resolve("503004", "whenRevealed"), expect: [stat("dh1", "hitPoints", 5), stat("dh2", "hitPoints", 5), zone("503050", "engaged"), zone("503029", "staging")] },
  // 503004:B:2 printed: Forced: After a character defends against or attacks a Spider enemy, place 1 poison token on that character.
  { line: "503004:B:2", name: "Forced: a character that defends against a Spider takes a poison token", layout: { stage: "503004", staging: ["503051"] }, act: announce("declaredDefender", "dh1", { seat: 0, other: "503051" }), expect: stat("dh1", "hitPoints", 5) },
  { line: "503004:B:2", name: "Forced: a character that attacks a Spider takes a poison token", layout: { stage: "503004", staging: ["503051"] }, act: announce("declaredAttacker", "dh1", { seat: 0, other: "503051" }), expect: stat("dh1", "hitPoints", 5) },
  // 503007:A:2 printed: Action: Spend 1 Baggins resource. Then, each player may draw 1 card.
  { line: "503007:A:2", name: "Action: each player may draw 1 card", layout: { heroes: ["503007"], deckOf: ["filler"] }, act: [resolve("503007", "action"), answer("draw")], expect: handCount(1) },
  // 503009:A:1 printed: Action: Add No Bag Went Over Me to the victory display to reduce each player's threat by 3.
  { line: "503009:A:1", name: "Action: each player's threat falls by 3", layout: { threat: [30, 30] }, act: resolve("503009", "action"), expect: threat(27) },
  // 503010:A:1 printed: Action: Add Sting to the victory display. Each player may choose an enemy in play and deal 2 damage to it.
  { line: "503010:A:1", name: "Action: each player may deal 2 damage to an enemy in play", layout: { staging: ["503044"] }, act: [resolve("503010", "action"), answer("damage")], expect: damageOn("503044", 2) },
  // 503011:A:1 printed: Bilbo's Magic Ring enters play with 1 Per Player resources on it.
  { line: "503011:A:1", name: "it enters play with 1 resource for each player", layout: { seats: 2, staging: ["503011"] }, act: announce("enteredPlay", undefined, { seat: 0, subject: "503011" }), expect: resourcesOn("503011", 2) },
  // 503012:A:1 printed: Action: Add He that Walks Unseen to the victory display to choose a non-unique enemy engaged with a player. That enemy cannot attack that player this phase. If there are 3 or more players, choose up to 2 non-unique enemies instead (they can be engaged with different players).
  { line: "503012:A:1", name: "Action: a non-unique enemy engaged with any player cannot attack that player this phase", layout: { seats: 2, engaged: [{ code: "503043", seat: 1 }] }, act: resolve("503012", "action"), expect: flag("503043", "cannotAttack") },
  // 503013:A:1 printed: Action: If the main quest is The Battle of the Five Armies, add Guest of Eagles to the victory display to reveal the set-aside Great Eagles. Shuffle the encounter deck.
  { line: "503013:A:1", name: "Action: with the Battle of the Five Armies as the main quest the set-aside Great Eagles is revealed", layout: { stage: "503006", setAside: ["503063"] }, act: resolve("503013", "action"), expect: zone("503063", "staging") },
  // 503014:A:1 printed: Action: If the main quest is The Battle of the Five Armies, add Friend of Bears to the victory display to reveal the set-aside Beorn or Giant-sized Wrath. If there are 3 or more players, you may reveal both.
  { line: "503014:A:1", name: "Action: the set-aside Beorn is revealed", layout: { stage: "503006", setAside: ["503061", "503062"] }, act: [resolve("503014", "action"), answer("503061")], expect: [zone("503061", "play"), zone("503062", "setAside")] },
  // 503015:A:1 printed: Action: Add The Stinging Fly to the victory display. Each player may ready a character they control.
  { line: "503015:A:1", name: "Action: each player may ready a character they control", layout: { exhaustedCards: ["dh1"] }, act: [resolve("503015", "action"), answer("ready")], expect: exhausted("dh1", false) },
  // 503018:A:1 printed: Action: If the main quest is The Battle of the Five Armies, add Barrel-rider to the victory display to reveal the set-aside Men of the Lake.
  { line: "503018:A:1", name: "Action: the set-aside Men of the Lake is revealed", layout: { stage: "503006", setAside: ["503058"] }, act: resolve("503018", "action"), expect: zone("503058", "play") },
  // 503019:A:1 printed: Action: Add Thror's Golden Cup to the victory display. Each player adds 2 resources to the pool of a hero they control.
  { line: "503019:A:1", name: "Action: each player adds 2 resources to the pool of a hero", layout: { heroes: [] }, act: resolve("503019", "action"), expect: resourcesOn("dh1", 2) },
  // 503020:A:1 printed: Action: If the main quest is The Battle of the Five Armies, add The Arkenstone to the victory display to reveal the set-aside Dwarves of Dáin or Elves of Mirkwood. If there are 3 or more players, you may reveal both.
  { line: "503020:A:1", name: "Action: the set-aside Dwarves of Dáin is revealed", layout: { stage: "503006", setAside: ["503060", "503059"] }, act: [resolve("503020", "action"), answer("503060")], expect: [zone("503060", "play"), zone("503059", "setAside")] },
  // 503026:A:2 printed: Resolution: If Tom, Bert, and William is in play, deal 1 damage to each character in play.
  { line: "503026:A:2", name: "Resolution: with Tom, Bert, and William in play each character takes 1 damage", layout: { staging: ["503027"] }, act: resolve("503026", "resolution"), expect: [damageOn("dh1", 1), damageOn("dh2", 1)] },
  // 503027:A:1 printed: X is 5 plus 4 Per Player. Cannot have attachments and cannot leave the staging area (except by being destroyed). Considered to be engaged with each player.
  { line: "503027:A:1", name: "its hit points are 5 plus 4 for each player and it stays in the staging area, engaged with each player", layout: { staging: ["503027"], seats: 2 }, act: [], expect: [stat("503027", "hitPoints", 13), flag("503027", "cannotHaveAttachments"), flag("503027", "cannotLeaveStaging"), flag("503027", "engagedWithAll"), flag("503027", "attackableByAny")] },
  // 503027:A:2 printed: Excess damage dealt by Tom, Bert, and William must be dealt to other characters you control.
  { line: "503027:A:2", name: "its excess damage goes to other characters", layout: { staging: ["503027"] }, act: [], expect: flag("503027", "excessToDamage") },
  // 503028:A:2 printed: Forced: After Muck Adder damages a character, deal 2 additional damage to that character.
  { line: "503028:A:2", name: "Forced: after it damages a character that character takes 2 more damage", layout: { engaged: ["503028"] }, act: [attack("503028"), defend("dh2")], expect: damageOn("dh2", 3) },
  // 503029:A:1 printed: While Hoarwell River is in the staging area, each enemy gets +1 Attack.
  { line: "503029:A:1", name: "each enemy gets +1 Attack while it is in the staging area", layout: { staging: ["503029", "503043"] }, act: [], expect: stat("503043", "attack", 4) },
  // 503029:A:2 printed: Travel: The first player must exhaust a hero they control.
  { line: "503029:A:2", name: "Travel: the first player exhausts a hero", layout: { staging: ["503029"], phase: "Travel" }, act: resolve("503029", "travel"), expect: exhausted("dh1") },
  // 503029:A:3 printed: Resolution: If Hoarwell River is in the staging area, raise each player's threat by 2.
  { line: "503029:A:3", name: "Resolution: each player's threat rises by 2", layout: { staging: ["503029"], threat: [30, 30] }, act: resolve("503029", "resolution"), expect: threat(32) },
  // 503030:A:1 printed: Response: When Lone-lands is explored, add 1 resource to Bilbo Baggins' pool.
  { line: "503030:A:1", name: "Response: when it is explored Bilbo gains 1 resource", layout: { heroes: ["503007"], active: "503030", deck: ["f0"] }, act: [quest("success"), respond("503030")], expect: resourcesOn("503007", 1) },
  // 503030:A:2 printed: Resolution: If Lone-lands is in the staging area, discard 1 resource from Bilbo Baggins' pool.
  { line: "503030:A:2", name: "Resolution: Bilbo loses 1 resource", layout: { heroes: [{ code: "503007", seat: 0, resources: 2 }], staging: ["503030"] }, act: resolve("503030", "resolution"), expect: resourcesOn("503007", 1) },
  // 503031:A:2 printed: When Revealed: The first player must choose: either increase your threat by 4, or distribute 4 damage among characters you control.
  { line: "503031:A:2", name: "When Revealed: the first player raises their threat by 4", layout: { threat: [30, 30] }, act: [resolve("503031", "whenRevealed"), answer("threat")], expect: threat(34) },
  { line: "503031:A:2", name: "When Revealed: the first player may distribute 4 damage instead", layout: { threat: [30, 30] }, act: [resolve("503031", "whenRevealed"), answer("damage")], expect: damageOn("dh1", 4) },
  // 503031:A:3 printed: Shadow: Raise your threat by 1.
  { line: "503031:A:3", name: "Shadow: the player raises their threat by 1", layout: { threat: [30, 30], engaged: ["f0"] }, act: attack("f0", { shadow: "503031" }), expect: threat(31) },
  // 503032:A:1 printed: When Revealed: Each player that controls 2 or more allies must discard one of them from play. If no characters are discarded in this way, reveal an encounter card.
  { line: "503032:A:1", name: "When Revealed: a player with 2 allies discards one", layout: { play: ["ally", "ally"] }, act: resolve("503032", "whenRevealed"), expect: [count("ally", "discard", 1), count("ally", "play", 1)] },
  // 503032:A:2 printed: Shadow: Discard an attachment you control.
  { line: "503032:A:2", name: "Shadow: the player discards an attachment", layout: { attached: [{ code: "attachment", to: "dh1" }], engaged: ["f0"] }, act: attack("f0", { shadow: "503032" }), expect: zone("attachment", "discard") },
  // 503042:A:1 printed: Immune to player card effects. X is 4 Per Player.
  { line: "503042:A:1", name: "its quest points are 4 for each player", layout: { staging: ["503042"], seats: 2 }, act: [], expect: stat("503042", "questPoints", 8) },
  // 503042:A:2 printed: Response: When Treetops is explored, earn Guest of Eagles.
  { line: "503042:A:2", name: "Response: when it is explored Guest of Eagles is earned", layout: { active: "503042", setAside: ["503013"], deck: ["f0"] }, act: [quest("success"), respond("503042")], expect: zone("503013", "boonsArea") },
  // 503043:A:1 printed: Forced: After Battle Warg engages you, either remove 2 progress from the main quest, or it makes an immediate attack. If B is 4 or more, do both.
  { line: "503043:A:1", name: "Forced: after it engages the player removes 2 progress from the main quest", layout: { stage: "503003", progress: 3, engaged: ["503043"] }, act: [announce("engaged", "503043"), answer("progress")], expect: progressOn("503003", 1) },
  // 503043:A:2 printed: Shadow: Deal 1 damage to the defending character.
  { line: "503043:A:2", name: "Shadow: the defending character takes 1 damage", layout: { engaged: ["f0"] }, act: attack("f0", { shadow: "503043" }), expect: damageOn("dh1", 1) },
  // 503044:A:1 printed: Forced: If Mountain Warg is dealt a shadow card with no effect, either return it to the staging area after it attacks, or it gets +B Attack for that attack.
  { line: "503044:A:1", name: "Forced: with a blank shadow card it gets +B Attack for that attack", layout: { engaged: ["503044"], piles: { boonsArea: ["503008", "503009"] } }, act: [attack("503044", { shadow: "treachery" }), answer("attack")], expect: damageOn("dh1", 4) },
  { line: "503044:A:1", name: "Forced: with a blank shadow card it may return to the staging area after it attacks", layout: { engaged: ["503044"] }, act: [attack("503044", { shadow: "treachery" }), answer("staging")], expect: zone("503044", "staging") },
  // 503045:A:1 printed: If there is an active location, Angry Warg gets +1 Attack.
  { line: "503045:A:1", name: "with an active location it gets +1 Attack", layout: { staging: ["503045"], active: "place" }, act: [], expect: stat("503045", "attack", 4) },
  // 503046:A:1 printed: When Revealed: The first player must either exhaust a character they control, or remove 1 progress from the main quest.
  { line: "503046:A:1", name: "When Revealed: the first player exhausts a character", layout: { stage: "503003" }, act: resolve("503046", "whenRevealed"), expect: exhausted("dh1") },
  { line: "503046:A:1", name: "When Revealed: the first player may remove 1 progress from the main quest", layout: { stage: "503003", progress: 3 }, act: [resolve("503046", "whenRevealed"), answer("progress")], expect: progressOn("503003", 2) },
  // 503046:A:2 printed: Shadow: Exhaust a character you control.
  { line: "503046:A:2", name: "Shadow: the player exhausts a character", layout: {}, act: resolve("503046", "shadow"), expect: exhausted("dh1") },
  // 503047:A:1 printed: Action: The first player may exhaust Bilbo's Magic Ring and spend 1 Baggins resource to give Lower Gate Sentries's –2 Threat and –2 Attack until the end of the round.
  { line: "503047:A:1", name: "Action: the Ring in the boons area exhausts and a Baggins resource is spent for -2 Threat and -2 Attack", layout: { engaged: ["503047"], piles: { boonsArea: ["503011"] }, heroes: [{ code: "503007", seat: 0, resources: 1 }], phase: "Planning" }, act: respond("503047"), expect: [exhausted("503011"), stat("503047", "attack", 4), resourcesOn("503007", 0)] },
  // 503048:A:1 printed: Forced: At the beginning of the combat phase, Swarming Goblins makes an immediate attack. If B is 4 or more, it makes a second immediate attack after the first one.
  { line: "503048:A:1", name: "Forced: at the beginning of the combat phase it makes an immediate attack", layout: { engaged: ["503048"], deck: ["f0", "f0", "f0"], phase: "Combat" }, act: announce("beginningOfPhase", undefined, { seat: null, phase: "Combat" }), expect: deckCount(2) },
  // 503048:A:2 printed: Shadow: Engage Swarming Goblins and deal it a shadow card.
  { line: "503048:A:2", name: "Shadow: it engages the player", layout: { engaged: ["f0"], deck: ["503048", "f0", "f0", "f0"] }, act: attack("f0", { shadow: "503048" }), expect: zone("503048", "engaged") },
  // 503050:A:1 printed: If He that Walks Unseen is in play, Old Fat Spider gets +2 Attack.
  { line: "503050:A:1", name: "with He that Walks Unseen in play it gets +2 Attack", layout: { staging: ["503050"], piles: { boonsArea: ["503012"] } }, act: [], expect: stat("503050", "attack", 5) },
  // 503051:A:1 printed: When Revealed: The first player chooses a questing character and places 1 poison token on it. If B is 6 or more, the first player distributes 2 additional poison tokens among any characters in play.
  { line: "503051:A:1", name: "When Revealed: a questing character takes a poison token", layout: { committed: ["dh1"] }, act: resolve("503051", "whenRevealed"), expect: stat("dh1", "hitPoints", 5) },
  // 503051:A:2 printed: Shadow: Place 1 poison token on the defending character.
  { line: "503051:A:2", name: "Shadow: the defending character takes a poison token", layout: { engaged: ["f0"] }, act: attack("f0", { shadow: "503051" }), expect: stat("dh1", "hitPoints", 5) },
  // 503053:A:1 printed: While Dark Dense Cobwebs is in the staging area, players cannot exhaust attachments.
  { line: "503053:A:1", name: "in the staging area players cannot exhaust attachments", layout: { staging: ["503053"], attached: [{ code: "attachment", to: "dh1" }] }, act: [], expect: flag("attachment", "cannotExhaust") },
  // 503053:A:2 printed: While Dark Dense Cobwebs is in the staging area and B is 6 or more, treat the text box of each player card attachment in play as blank (except for Traits).
  { line: "503053:A:2", name: "with B at 6 the text of each player attachment is blank", layout: { staging: ["503053"], attached: [{ code: "attachment", to: "dh1" }], piles: { boonsArea: SIX_BOONS } }, act: [], expect: flag("attachment", "blankText") },
  // 503053:A:3 printed: Resolution: Each player discards an attachment they control.
  { line: "503053:A:3", name: "Resolution: each player discards an attachment", layout: { staging: ["503053"], attached: [{ code: "attachment", to: "dh1" }] }, act: resolve("503053", "resolution"), expect: zone("attachment", "discard") },
  // 503054:A:1 printed: While Enchanted Stream is in the staging area, players cannot draw cards from player card effects.
  { line: "503054:A:1", name: "in the staging area players cannot draw from player card effects", layout: { staging: ["503054"] }, act: [], expect: flag("table", "cannotDrawByPlayerCard") },
  // 503054:A:2 printed: While Enchanted Stream is in the staging area and B is 6 or more, players skip the draw cards step during the resource phase.
  { line: "503054:A:2", name: "with B at 6 the players skip the draw cards step", layout: { staging: ["503054"], piles: { boonsArea: SIX_BOONS } }, act: [], expect: flag("table", "skipDraw") },
  // 503054:A:3 printed: Resolution: Each player discards a random card from their hand.
  { line: "503054:A:3", name: "Resolution: each player discards a random card from their hand", layout: { staging: ["503054"], hand: ["filler"] }, act: resolve("503054", "resolution"), expect: handCount(0) },
  // 503055:A:1 printed: When Revealed: Each player counts the number of cards in their hand, shuffles their hand into their deck, and draws that many cards minus 1. If this is the first time Merrymaking Elves has been revealed this phase, shuffle it into the encounter deck and reveal an encounter card.
  { line: "503055:A:1", name: "When Revealed: the hand is shuffled into the deck and one card fewer is drawn", layout: { hand: ["filler", "filler", "filler"], deckOf: ["filler", "filler", "filler", "filler"], deck: ["f0", "f0"] }, act: reveal("503055"), expect: handCount(1) },
  // 503056:A:1 printed: When Revealed: The first player chooses a hero. Remove that hero from the quest and place 1 poison token on it. If no hero was removed from the quest this way, this card gains surge.
  { line: "503056:A:1", name: "When Revealed: the chosen hero leaves the quest and takes a poison token", layout: { committed: ["dh1"] }, act: [resolve("503056", "whenRevealed"), answer("dh1")], expect: [committed("dh1", false), stat("dh1", "hitPoints", 5)] },
  // 503058:A:3 printed: When Revealed: The first player chooses a player to take control of Men of the Lake.
  { line: "503058:A:3", name: "When Revealed: a player takes control of Men of the Lake", layout: { staging: ["503058"] }, act: resolve("503058", "whenRevealed"), expect: zone("503058", "play") },
  // 503059:A:3 printed: When Revealed: The first player chooses a player to take control of Elves of Mirkwood. Reduce that player's threat by 2.
  { line: "503059:A:3", name: "When Revealed: a player takes control of Elves of Mirkwood and lowers their threat by 2", layout: { staging: ["503059"], threat: [30, 30] }, act: resolve("503059", "whenRevealed"), expect: [zone("503059", "play"), threat(28)] },
  // 503060:A:3 printed: When Revealed: The first player chooses a player to take control of Dwarves of Dáin. That player adds 1 resource to the pool of a hero they control.
  { line: "503060:A:3", name: "When Revealed: a player takes control of Dwarves of Dáin and adds 1 resource to a hero", layout: { staging: ["503060"] }, act: resolve("503060", "whenRevealed"), expect: [zone("503060", "play"), resourcesOn("dh1", 1)] },
  // 503061:A:3 printed: When Revealed: The first player chooses a player to take control of Beorn.
  { line: "503061:A:3", name: "When Revealed: a player takes control of Beorn", layout: { staging: ["503061"] }, act: resolve("503061", "whenRevealed"), expect: zone("503061", "play") },
  // 503062:A:1 printed: Action: Remove Giant-sized Wrath from the game to ready a character. Until the end of the round, that character gets +1 Attack for each damage token on it. Any player may trigger this effect.
  { line: "503062:A:1", name: "Action: any character readies and gets +1 Attack for each damage token on it", layout: { staging: ["503062"], heroes: [{ code: "503007", seat: 0, damage: 1 }], exhaustedCards: ["503007"] }, act: [resolve("503062", "action"), answer("503007")], expect: [exhausted("503007", false), stat("503007", "attack", 2), zone("503062", "removed")] },
  // 503063:A:1 printed: Response: After Great Eagles enters play, deal 2 damage to each Army enemy. The first player chooses a player to take control of Great Eagles.
  { line: "503063:A:1", name: "Response: each Army enemy takes 2 damage and a player takes control of Great Eagles", layout: { staging: ["503063", "503064"] }, act: resolve("503063", "response"), expect: [damageOn("503064", 2), zone("503063", "play")] },
  // 503064:A:1 printed: Forced: After Goblins from the Mountains attacks, discard a random card from your hand. If B is 10 or more, discard a second random card from your hand.
  { line: "503064:A:1", name: "Forced: after it attacks the player discards a random card", layout: { engaged: ["503064"], hand: ["filler", "filler"] }, act: attack("503064"), expect: handCount(1) },
  // 503064:A:2 printed: Shadow: Exhaust a character you control.
  { line: "503064:A:2", name: "Shadow: the player exhausts a character", layout: {}, act: resolve("503064", "shadow"), expect: exhausted("dh1") },
  // 503065:A:1 printed: Forced: After Wild Wolves attacks, raise your threat by 2. If B is 10 or more, raise your threat by 4 instead.
  { line: "503065:A:1", name: "Forced: after it attacks the player raises their threat by 2", layout: { engaged: ["503065"], threat: [30, 30] }, act: attack("503065"), expect: threat(32) },
  // 503065:A:2 printed: Shadow: Discard an attachment you control.
  { line: "503065:A:2", name: "Shadow: the player discards an attachment", layout: { attached: [{ code: "attachment", to: "dh1" }], engaged: ["f0"] }, act: attack("f0", { shadow: "503065" }), expect: zone("attachment", "discard") },
  // 503067:A:1 printed: Shadow: Either raise your threat by 2, or each enemy engaged with you gets +1 Attack until the end of the phase.
  { line: "503067:A:1", name: "Shadow: the player raises their threat by 2", layout: { engaged: ["f0"], threat: [30, 30] }, act: [attack("f0", { shadow: "503067" }), answer("threat")], expect: threat(32) },
  // 503068:A:1 printed: X is 6 Per Player.
  { line: "503068:A:1", name: "its hit points are 6 for each player", layout: { staging: ["503068"], seats: 2 }, act: [], expect: stat("503068", "hitPoints", 12) },
  // 503068:A:2 printed: While there is at least 1 Army enemy in play, Bolg gains indestructible.
  { line: "503068:A:2", name: "with an Army enemy in play Bolg is indestructible", layout: { staging: ["503068", "503064"] }, act: [], expect: flag("503068", "indestructible") },
  // 503005:B:2 printed: Resolution: If there is at least 1 resource on Smaug the Wealthy, earn Thror's Golden Cup. If there are at least 4 resources on Smaug the Wealthy, also earn The Arkenstone. Remove Smaug the Wealthy from the game and advance to the next stage.
  { line: "503005:B:2", name: "Resolution: 4 resources on Smaug earn both treasures, Smaug leaves the game and the quest advances", layout: { stage: "503005", staging: [{ code: "503057", resources: 4 }], setAside: ["503019", "503020"] }, act: resolve("503005", "resolution"), expect: [zone("503019", "boonsArea"), zone("503020", "boonsArea"), zone("503057", "removed"), zone("503006", "questStage")] },
  // 503006:B:1 printed: Skip the quest and travel phase. Bolg is immune to player card effects and cannot leave the staging area (except by being destroyed).
  { line: "503006:B:1", name: "the quest and travel phases are skipped and Bolg is immune to player card effects and cannot leave the staging area", layout: { stage: "503006", staging: ["503068"] }, act: [], expect: [flag("table", "skipQuestPhase"), flag("table", "skipTravel"), flag("503068", "immuneToPlayerCards"), flag("503068", "cannotLeaveStaging")] },
  // 503006:B:2 printed: Forced: At the end of the round, each player must either raise their threat by 5, or discard a hero they control.
  { line: "503006:B:2", name: "Forced: at the end of the round the player raises their threat by 5", layout: { stage: "503006", threat: [30, 30] }, act: [announce("endOfRound", undefined, { seat: null }), answer("threat")], expect: threat(35) },
  { line: "503006:B:2", name: "Forced: at the end of the round the player may discard a hero instead", layout: { stage: "503006", threat: [30, 30] }, act: [announce("endOfRound", undefined, { seat: null }), answer("hero")], expect: zone("dh1", "discard") },
  // 503006:B:3 printed: When Bolg is destroyed, the players win the game. If B is 10 or more, each player earns the right to be able to put Master Burglar in play during the setup of future scenarios.
  { line: "503006:B:3", name: "when Bolg is destroyed in the staging area the players win the game", layout: { stage: "503006", staging: [{ code: "503068", damage: 6 }] }, act: announce("enemyDestroyed", "503068"), expect: won },
  // 503002:A:1 printed: When Revealed: Distribute the 4 set aside copies of Longing for Home as equally as possible among the players. Shuffle the distributed copies in their respective player's deck.
  { line: "503002:A:1", name: "When Revealed: the 4 set-aside Longing for Home copies are shuffled into the player's deck", layout: { stage: "503002", setAside: ["503023", "503023", "503023", "503023"] }, act: resolve("503002", "whenRevealed"), expect: count("503023", "deck", 4) },
  // 503003:A:1 printed: When Revealed: Earn Bilbo's Magic Ring. Add Riddles in the Dark to the staging area. Shuffle the 7 Riddle cards together to create a Riddle Deck. Do not flip this card over.
  { line: "503003:A:1", name: "When Revealed: Bilbo's Magic Ring is earned and Riddles in the Dark joins the staging area", layout: { stage: "503003", setAside: ["503011", "503041"] }, act: resolve("503003", "whenRevealed"), expect: [zone("503011", "boonsArea"), zone("503041", "staging")] },
  // 503004:B:3 printed: Resolution: Replace each poison token on a character with a damage token. If there is at least 8 Per Player progress on this stage, earn The Web-cutter. If there are fewer than 1 Per Player enemies in play, earn The Stinging Fly.
  { line: "503004:B:3", name: "Resolution: with 8 progress and no enemy The Web-cutter and The Stinging Fly are earned", layout: { stage: "503004", progress: 8, setAside: ["503016", "503015"] }, act: resolve("503004", "resolution"), expect: [zone("503016", "boonsArea"), zone("503015", "boonsArea")] },
  // 503006:A:1 printed: When Revealed: Discard all resource tokens ... Add to the staging area Bolg and any Stage 3 enemies that were added to the Stage 6 pile.
  { line: "503006:A:1", name: "When Revealed: Bolg joins the staging area from the Stage 6 pile", layout: { stage: "503006", piles: { stage6Pile: ["503068"] } }, act: resolve("503006", "whenRevealed"), expect: zone("503068", "staging") },
  // 503007:A:1 printed: Cannot gain resources from player card effects. The first player gains control of Bilbo Baggins and can trigger Action and Response effects on cards in the boons area.
  { line: "503007:A:1", name: "Bilbo gains no resources from player card effects", layout: { heroes: ["503007"] }, act: [], expect: stat("503007", "noPlayerCardResources", 1) },
  // 503058:A:2 printed: Other Dale and Esgaroth characters get +1 Attack and +1 Defense.
  { line: "503058:A:2", name: "Other Esgaroth characters get +1 Attack and +1 Defense", layout: { play: ["503058", "503058"] }, act: [], expect: [stat("503058", "attack", 3), stat("503058", "defense", 3)] },
  // 503059:A:2 printed: Other Silvan characters get +1 Attack and +1 Defense.
  { line: "503059:A:2", name: "Other Silvan characters get +1 Attack and +1 Defense", layout: { play: ["503059", "503059"] }, act: [], expect: [stat("503059", "attack", 4), stat("503059", "defense", 2)] },
  // 503060:A:2 printed: Other Dwarf characters get +1 Attack and +1 Defense.
  { line: "503060:A:2", name: "Other Dwarf characters get +1 Attack and +1 Defense", layout: { play: ["503060", "503060"] }, act: [], expect: [stat("503060", "attack", 2), stat("503060", "defense", 4)] },
  // 503049:A:3 printed: Resolution: Each player raises their threat by 2 for each enemy they are engaged with.
  { line: "503049:A:3", name: "Resolution: each player raises their threat by 2 for each enemy engaged", layout: { engaged: ["503043", "503044"], threat: [30, 30] }, act: resolve("503049", "resolution"), expect: threat(34) },
  // 503068:A:4 printed: Forced: After Bolg attacks you, distribute B damage among characters you control.
  { line: "503068:A:4", name: "Forced: after Bolg attacks, B damage is distributed among the characters", layout: { engaged: ["503068"], piles: { boonsArea: ["503008", "503009"] } }, act: [attack("503068"), answer("dh1")], expect: damageOn("dh1", 6) },
  // 503071:A:1 printed: Limit 1 per deck. Attach to Bilbo Baggins. He gets +2 Willpower and –1 threat cost.
  { line: "503071:A:1", name: "Bilbo gets +2 Willpower", layout: { heroes: [{ code: "503007", seat: 0 }], attached: [{ code: "503071", to: "503007" }] }, act: [], expect: stat("503007", "willpower", 3) },
];

if (ROWS.length > 0) cardSpecs("alep-the-hobbit", ROWS);
else describe("alep-the-hobbit card specs", () => it.todo("a row for each record whose behaviour needs a game moment"));
