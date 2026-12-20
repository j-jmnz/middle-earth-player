// Rules: rr.then, rr.lasting-effects, rr.forced, rr.response, rr.shadow-effects, rr.cancel, rr.travel, rr.explored, rr.engaged, rr.first-player, rr.ownership-and-control, alep.the-hobbit-quest-structure, alep.the-hobbit-stages, alep.the-hobbit-boons-area, alep.the-hobbit-resolution-effects, alep.the-hobbit-letter-b (data/rules/entries.json); docs/scenarios/alep-standalone-scenarios/alep-the-hobbit.md (Readings).
import { describe, it } from "vitest";

import { announce, answer, attack, cardSpecs, count, damageOn, defend, endPhase, exhausted, flag, handCount, progressOn, quest, resolve, respond, resourcesOn, reveal, stat, threat, won, zone, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for The Hobbit (alep-standalone-scenarios part 4): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards).
// `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests). The lines that need the boons area, the tokens of the scenario or a whole round are tested in stages.test.ts, boons.test.ts and lines.test.ts.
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
  // 503005:B:2 printed: Resolution: If there is at least 1 resource on Smaug the Wealthy, earn Thror's Golden Cup. If there are at least 4 resources on Smaug the Wealthy, also earn The Arkenstone. Remove Smaug the Wealthy from the game and advance to the next stage.
  { line: "503005:B:2", name: "Resolution: 4 resources on Smaug earn both treasures, Smaug leaves the game and the quest advances", layout: { stage: "503005", staging: [{ code: "503057", resources: 4 }], setAside: ["503019", "503020"] }, act: resolve("503005", "resolution"), expect: [zone("503019", "boonsArea"), zone("503020", "boonsArea"), zone("503057", "removed"), zone("503006", "questStage")] },
  // 503006:B:1 printed: Skip the quest and travel phase. Bolg is immune to player card effects and cannot leave the staging area (except by being destroyed).
  { line: "503006:B:1", name: "the quest and travel phases are skipped and Bolg is immune to player card effects and cannot leave the staging area", layout: { stage: "503006", staging: ["503068"] }, act: [], expect: [flag("table", "skipQuestPhase"), flag("table", "skipTravel"), flag("503068", "immuneToPlayerCards"), flag("503068", "cannotLeaveStaging")] },
  // 503006:B:2 printed: Forced: At the end of the round, each player must either raise their threat by 5, or discard a hero they control.
  { line: "503006:B:2", name: "Forced: at the end of the round the player raises their threat by 5", layout: { stage: "503006", threat: [30, 30] }, act: [announce("endOfRound", undefined, { seat: null }), answer("threat")], expect: threat(35) },
  { line: "503006:B:2", name: "Forced: at the end of the round the player may discard a hero instead", layout: { stage: "503006", threat: [30, 30] }, act: [announce("endOfRound", undefined, { seat: null }), answer("hero")], expect: zone("dh1", "discard") },
  // 503006:B:3 printed: When Bolg is destroyed, the players win the game. If B is 10 or more, each player earns the right to be able to put Master Burglar in play during the setup of future scenarios.
  { line: "503006:B:3", name: "when Bolg is destroyed in the staging area the players win the game", layout: { stage: "503006", staging: [{ code: "503068", damage: 6 }] }, act: announce("enemyDestroyed", "503068"), expect: won },
];

if (ROWS.length > 0) cardSpecs("alep-the-hobbit", ROWS);
else describe("alep-the-hobbit card specs", () => it.todo("a row for each record whose behaviour needs a game moment"));
