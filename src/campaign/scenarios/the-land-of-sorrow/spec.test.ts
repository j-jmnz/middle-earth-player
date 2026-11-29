// Rules: rr.guarded, rr.objective-cards, rr.immune, rr.engaged, rr.forced, rr.travel, rr.surge, rr.damage, rr.victory (data/rules/entries.json).
import { describe, it } from "vitest";

import { announce, answer, attack, attachedTo, notLost, notWon, offers, cardSpecs, classFlag, damageOn, defend, lost, exhausted, flag, handCount, quest, resolve, respond, reveal, stat, threat, travel, window, zone, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for The Land of Sorrow (vengeance-of-mordor part 8): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards).
// `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests).
const S1 = "22135";
const ULWARTH = "22118";
const LORGAN = "22119";
const BORLACH = "22120";
const BARRACKS = "22121";
const QUARTERS = "22122";
const STOREHOUSE = "22123";
const EDRAHIL = "22124";
const ARADOR = "22125";
const FARIN = "22126";
const GUARD = "22127";
const SLAVER = "22128";
const FIELDS = "22129";
const WATCH = "22130";
const WHIP = "22131";
const CRUELTY = "22132";
const BROKEN = "22133";
const S2 = "22136";
// A Camp as the Setup leaves it: attached to its Captive as the guard, with its Warden faceup under it.
const CAMP = (camp: string, captive: string, warden: string) => ({ staging: [camp, captive], attached: [{ code: camp, to: captive, guard: true as const }], under: [{ code: warden, to: camp, up: true as const }], modified: [{ code: captive, from: camp, stats: [["campCaptive", 1]] as const }] });

const ROWS: readonly Row[] = [
  { line: "22118:A:2", name: "Only the engaged player can declare attackers or defenders against Ulwarth", layout: { stage: S1, staging: [ULWARTH] }, act: [], expect: [flag(ULWARTH, "attackOnlyByEngaged"), flag(ULWARTH, "defendOnlyByEngaged")] },
  { line: "22118:A:3", name: "No ally can attack Ulwarth", layout: { stage: S1, staging: [ULWARTH] }, act: [], expect: flag(ULWARTH, "alliesCannotAttack") },
  { line: "22119:A:2", name: "Only the engaged player can declare attackers or defenders against Lorgan", layout: { stage: S1, staging: [LORGAN] }, act: [], expect: [flag(LORGAN, "attackOnlyByEngaged"), flag(LORGAN, "defendOnlyByEngaged")] },
  { line: "22120:A:2", name: "Only the engaged player can declare attackers or defenders against Borlach", layout: { stage: S1, staging: [BORLACH] }, act: [], expect: [flag(BORLACH, "attackOnlyByEngaged"), flag(BORLACH, "defendOnlyByEngaged")] },

  { line: "22119:A:3", name: "Forced: after Lorgan attacks, each player raises threat by 1", layout: { stage: S1, engaged: [LORGAN], threat: [30, 30] }, act: attack(LORGAN, { undefended: true }), expect: threat(31) },
  { line: "22119:A:3", name: "Forced: 2 in all when the attack destroyed a character", layout: { stage: S1, engaged: [LORGAN], play: ["ally"], threat: [30, 30] }, act: [attack(LORGAN), defend("ally")], expect: threat(32) },

  { line: "22121:A:1", name: "Forced: after The Barracks becomes active, the Warden under it enters the staging area and cannot take damage this round", layout: { stage: S1, ...CAMP(BARRACKS, EDRAHIL, ULWARTH) }, act: announce("becameActive", BARRACKS), expect: [zone(ULWARTH, "staging"), flag(ULWARTH, "cannotTakeDamage")] },
  { line: "22122:A:1", name: "Forced: after Slave Quarters becomes active, the Warden under it engages the first player and attacks", layout: { stage: S1, ...CAMP(QUARTERS, ARADOR, LORGAN) }, act: announce("becameActive", QUARTERS), expect: [zone(LORGAN, "engaged"), window("defense")] },
  { line: "22123:A:1", name: "Forced: after The Storehouse becomes active, the Warden under it enters the staging area with +3 Attack and -30 engagement cost", layout: { stage: S1, ...CAMP(STOREHOUSE, FARIN, BORLACH) }, act: announce("becameActive", STOREHOUSE), expect: [zone(BORLACH, "staging"), stat(BORLACH, "attack", 9), stat(BORLACH, "engagementCost", 3)] },

  { line: "22133:A:1", name: "When Revealed: with no damaged character it gains surge and doomed 1", layout: { stage: S1, deck: ["f0", "f3"], threat: [30, 30] }, act: reveal(BROKEN), expect: [zone("f0", "staging"), threat(31)] },
  { line: "22133:A:1", name: "When Revealed: a damaged character that is exhausted already is not exhausted by it, so it gains surge", layout: { stage: S1, play: [{ code: "ally", damage: 1 }], exhaustedCards: ["ally"], deck: ["f0"] }, act: reveal(BROKEN), expect: zone("f0", "staging") },

  { line: "22135:B:1", name: "Each Camp is immune to player card effects", layout: { stage: S1, staging: [BARRACKS] }, act: [], expect: flag(BARRACKS, "immuneToPlayerCards") },
  { line: "22135:B:1", name: "The players cannot travel to a Camp while a Warden is in play", layout: { stage: S1, phase: "Travel", staging: [BARRACKS, ULWARTH] }, act: [], expect: offers("Travel", undefined, false) },
  { line: "22135:B:2", name: "Forced: at the end of the round each player raises threat by 1 for each Camp in the staging area", layout: { stage: S1, staging: [BARRACKS, QUARTERS], threat: [30, 30] }, act: announce("endOfRound"), expect: threat(32) },

  { line: "22121:A:2", name: "Forced: when The Barracks is explored, the first player gains control of the Captive", layout: { stage: S1, ...CAMP(BARRACKS, EDRAHIL, ULWARTH), staging: [EDRAHIL], active: BARRACKS }, act: announce("activeExplored", BARRACKS), expect: zone(EDRAHIL, "play") },
  { line: "22124:A:2", name: "Response: after Edrahil quests successfully, a player draws 1 card", layout: { stage: S1, play: [EDRAHIL], deckOf: ["ally", "ally"], committed: [EDRAHIL] }, act: [quest("success"), respond(EDRAHIL)], expect: handCount(1) },
  { line: "22127:A:2", name: "When Revealed: with Watch Tower in the staging area (Archery 1) the first player assigns 1 damage; the Guard's own Archery 2 is not counted", layout: { stage: S1, staging: [WATCH], play: ["ally"] }, act: [reveal(GUARD), answer("ally")], expect: [damageOn("ally", 1), damageOn("dh1", 0)] },
  { line: "22127:A:3", name: "Shadow: the defending character cannot ready this round", layout: { stage: S1, engaged: ["f3"], play: ["ally"] }, act: [attack("f3", { shadow: GUARD }), defend("ally")], expect: flag("ally", "cannotReady") },
  { line: "22128:A:1", name: "Nurn Slaver gains surge while the Camps in the staging area are fewer than the players", layout: { stage: S1, staging: [SLAVER] }, act: [], expect: flag(SLAVER, "gainsSurge") },
  { line: "22128:A:2", name: "Shadow: +1 Attack for each Camp in the victory display", layout: { stage: S1, engaged: ["f3"], victory: [BARRACKS, QUARTERS] }, act: attack("f3", { shadow: SLAVER, undefended: true }), expect: damageOn("dh1", 3) },
  { line: "22129:A:1", name: "No character is healed while Working Fields is in the staging area", layout: { stage: S1, staging: [FIELDS], play: ["ally"] }, act: [], expect: classFlag("ally", "cannotBeHealed") },
  { line: "22129:A:2", name: "Travel: each player deals 1 damage to a character he controls", layout: { stage: S1, phase: "Travel", staging: [FIELDS] }, act: [travel(FIELDS), answer("dh1")], expect: damageOn("dh1", 1) },
  { line: "22130:A:1", name: "In the staging area Watch Tower gains Archery 1 with no Captive controlled", layout: { stage: S1, staging: [WATCH] }, act: [], expect: stat(WATCH, "archery", 1) },
  { line: "22130:A:2", name: "X is 1 more than the Captives the players control", layout: { stage: S1, staging: [WATCH], play: [EDRAHIL, ARADOR] }, act: [], expect: stat(WATCH, "archery", 3) },
  { line: "22130:A:3", name: "Travel: the first player reveals the top card of the encounter deck", layout: { stage: S1, phase: "Travel", staging: [WATCH], deck: ["f0", "f3"] }, act: travel(WATCH), expect: zone("f0", "staging") },
  { line: "22131:A:2", name: "Forced: when the enemy it is attached to attacks, the defending player deals 1 damage to an exhausted character he controls", layout: { stage: S1, engaged: ["f3"], attached: [{ code: WHIP, to: "f3", encounter: true }], exhaustedCards: ["dh2"] }, act: attack("f3", { undefended: true }), expect: damageOn("dh2", 1) },
  { line: "22131:A:3", name: "When Revealed: attach to the Easterling enemy with the lowest engagement cost", layout: { stage: S1, staging: [GUARD, SLAVER] }, act: reveal(WHIP), expect: attachedTo(WHIP, SLAVER) },
  { line: "22132:A:1", name: "When Revealed: each player deals 1 damage to a character, then chooses 1 damage to each damaged character", layout: { stage: S1, play: ["ally"] }, act: [reveal(CRUELTY), answer("dh1"), answer("damage")], expect: damageOn("dh1", 2) },
  { line: "22132:A:1", name: "When Revealed: or raises threat by 1 for each damaged character he controls", layout: { stage: S1, play: ["ally"], threat: [30, 30] }, act: [reveal(CRUELTY), answer("dh1"), answer("threat")], expect: [damageOn("dh1", 1), threat(31)] },
  { line: "22132:A:2", name: "Shadow: the attacking enemy gets +2 Defense until the end of the phase", layout: { stage: S1, engaged: ["f3"] }, act: attack("f3", { shadow: CRUELTY, undefended: true }), expect: stat("f3", "defense", 3) },
  { line: "22133:A:1", name: "When Revealed: each damaged character is exhausted", layout: { stage: S1, play: [{ code: "ally", damage: 1 }] }, act: reveal(BROKEN), expect: exhausted("ally") },
  { line: "22133:A:2", name: "Shadow: a Warden attacker makes an additional attack", layout: { stage: S1, engaged: [ULWARTH] }, act: attack(ULWARTH, { shadow: BROKEN, undefended: true }), expect: damageOn("dh1", 8) },
  { line: "22123:A:2", name: "Forced: the Captive is gained before the leftover progress goes to the quest, so the third Captive advances a full stage 1B at once", layout: { stage: S1, progress: 13, play: [EDRAHIL, ARADOR], ...CAMP(STOREHOUSE, FARIN, BORLACH), staging: [FARIN], active: { code: STOREHOUSE, progress: 3 } }, act: quest("success"), expect: [zone(FARIN, "play"), zone("22136", "questStage")] },
  { line: "22120:A:3", name: "Forced: after Borlach destroys a character, the excess damage is assigned among the characters the defending player controls", layout: { stage: S1, engaged: [BORLACH], play: ["ally"] }, act: [attack(BORLACH), defend("ally"), answer("dh1"), answer("dh1"), answer("dh1")], expect: damageOn("dh1", 3) },
  { line: "22128:A:1", name: "Nurn Slaver gains surge when revealed with no Camp in the staging area, and the next card is revealed after it is placed", layout: { stage: S1, deck: ["f0", "f3"] }, act: reveal(SLAVER), expect: [zone(SLAVER, "staging"), zone("f0", "staging")] },
  { line: "22121:A:2", name: "Forced: the freed Captive is ready, and the game is not lost when it comes into play", layout: { stage: S1, ...CAMP(BARRACKS, EDRAHIL, ULWARTH), staging: [EDRAHIL], active: BARRACKS }, act: announce("activeExplored", BARRACKS), expect: [zone(EDRAHIL, "play"), exhausted(EDRAHIL, false), notLost] },
  { line: "22122:A:2", name: "Forced: when Slave Quarters is explored, the first player gains control of Arador, ready, and the game is not lost", layout: { stage: S1, ...CAMP(QUARTERS, ARADOR, LORGAN), staging: [ARADOR], active: QUARTERS }, act: announce("activeExplored", QUARTERS), expect: [zone(ARADOR, "play"), exhausted(ARADOR, false), notLost] },
  { line: "22135:B:3", name: "The stage is not defeated with two Captives controlled and the third still guarded by its Camp", layout: { stage: S1, progress: 40, phase: "Quest", play: [EDRAHIL, ARADOR], ...CAMP(STOREHOUSE, FARIN, BORLACH) }, act: quest("success"), expect: [zone(S1, "questStage"), notWon] },
  { line: "22130:A:2", name: "A Captive still guarded by a Camp, which no player controls, is not counted", layout: { stage: S1, play: [EDRAHIL], ...CAMP(QUARTERS, ARADOR, LORGAN), staging: [WATCH, QUARTERS, ARADOR] }, act: [], expect: stat(WATCH, "archery", 2) },
  { line: "22125:A:3", name: "If Arador leaves play the players lose the game: a damage that destroys him", layout: { stage: S1, play: [{ code: ARADOR, damage: 4 }] }, act: [reveal(CRUELTY), answer(ARADOR)], expect: lost },
  { line: "22126:A:3", name: "If Farin leaves play the players lose the game: a damage that destroys him", layout: { stage: S1, play: [{ code: FARIN, damage: 3 }] }, act: [reveal(CRUELTY), answer(FARIN)], expect: lost },
  { line: "22136:A:1", name: "When Revealed: each Warden in the victory display returns to the staging area, and each other player discards until an enemy and adds it to the staging area", layout: { stage: S2, seats: 2, victory: [ULWARTH], deck: ["place", "f3"] }, act: resolve(S2, "whenRevealed"), expect: [zone(ULWARTH, "staging"), zone("f3", "staging"), zone("place", "encounterDiscard")] },
  { line: "22136:B:1", name: "The stage gets +10 quest points per player", layout: { stage: S2, seats: 2 }, act: [], expect: stat(S2, "questPoints", 30) },
  { line: "22136:B:2", name: "Forced: after a player commits characters, a player not engaged with a Warden reveals an encounter card", layout: { stage: S2, phase: "Quest", play: ["ally"], committed: ["ally"], deck: ["f0", "f3"] }, act: announce("stagingStepBegins"), expect: zone("f0", "staging") },
  { line: "22136:B:2", name: "Forced: only the player who is not engaged with a Warden reveals an encounter card", layout: { stage: S2, seats: 2, phase: "Quest", committed: ["dh1", "dh3"], engaged: [{ code: ULWARTH, seat: 0 }], deck: ["f0", "f3"] }, act: announce("stagingStepBegins"), expect: [zone("f0", "staging"), zone("f3", "encounterDeck")] },
  { line: "22136:B:3", name: "The stage is not defeated while a Warden is in play", layout: { stage: S2, progress: 40, phase: "Quest", staging: [ULWARTH] }, act: quest("success"), expect: [zone(S2, "questStage"), notWon] },
];

if (ROWS.length > 0) cardSpecs("the-land-of-sorrow", ROWS);
else describe("the-land-of-sorrow card specs", () => it.todo("a row for each record whose behaviour needs a game moment"));
