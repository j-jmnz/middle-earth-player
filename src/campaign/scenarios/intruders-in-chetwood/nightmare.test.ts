// Rules: mec108.side-quests, mec108.side-quests-in-play, rr.forced, rr.shadow-effects, rr.search, rr.reveal, rr.travel, rr.first-player, rr.effects, rr.then, rr.destroy, faq.victory-display, faq.enemy-attacks-outside-combat (data/rules/entries.json).
import { describe, it } from "vitest";

import { announce, answer, attack, cardSpecs, damageOn, defend, flag, handCount, progressOn, quest, resourcesOn, reveal, stat, threat, travel, window, zone, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for the Intruders in Chetwood Nightmare deck (903702 to 903710): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards).
// `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests). What a row cannot say is a test in nightmare-lines.test.ts titled with the line id.
// The stand-in heroes have 2 Willpower, 2 Attack, 2 Defense and 6 hit points; every seat starts at threat 28.
const IARION_RESCUE = "09024";
const ORC_AMBUSH = "09046";
const ORC_REARGUARD = "09023";
const ORC_WAR_PARTY = "09017";
const LOST_IN_THE_WILDERNESS = "09051";
const SHADOW_THE_WAR_PARTY = "903709";
const PROTECT_THE_BREELANDERS = "903710";
const STAGE = "09068";

const ROWS: readonly Row[] = [
  { line: "903702:A:1", name: "Forced: at the end of the round Rescue Iârion is found in the victory display and revealed into the staging area", layout: { staging: ["903702"], deck: ["f0"], victory: [IARION_RESCUE] }, act: announce("endOfRound"), expect: zone(IARION_RESCUE, "staging") },
  { line: "903702:A:2", name: "Shadow: 1 damage to the defending character", layout: {}, act: [attack("f3", { shadow: "903702" }), defend("dh1")], expect: damageOn("dh1", 1) },

  { line: "903703:A:1", name: "Forced: after the Soldier attacks and destroys an ally, Orc Ambush is found in the victory display and revealed", layout: { play: ["ally"], victory: [ORC_AMBUSH], deck: ["f0"] }, act: [attack("903703"), defend("ally")], expect: zone(ORC_AMBUSH, "staging") },
  { line: "903703:A:2", name: "Shadow: the attacker gets +2 Attack", layout: {}, act: [attack("f3", { shadow: "903703" }), defend("dh1")], expect: damageOn("dh1", 1) },

  { line: "903704:A:1", name: "Forced: after progress is placed on the active Northern Chetwood without exploring it, Lost in the Wilderness is revealed from the encounter deck", layout: { phase: "Quest", active: "903704", deck: ["f0", "f0"], discard: [LOST_IN_THE_WILDERNESS] }, act: quest("success"), expect: [progressOn("903704", 4), zone(LOST_IN_THE_WILDERNESS, "staging")] },
  { line: "903704:A:2", name: "Shadow: the defending player discards 1 card at random from his hand for each point of damage dealt", layout: { hand: ["filler", "filler"] }, act: attack("f3", { shadow: "903704", undefended: true }), expect: handCount(1) },

  { line: "903705:A:1", name: "Forced: at the end of the round, in the staging area, Shadow the War Party is found in the victory display and revealed", layout: { staging: ["903705"], victory: [SHADOW_THE_WAR_PARTY], deck: ["f0"] }, act: announce("endOfRound"), expect: zone(SHADOW_THE_WAR_PARTY, "staging") },
  { line: "903705:A:2", name: "Shadow: the attacker returns to the staging area after the attack", layout: {}, act: attack("f3", { shadow: "903705", undefended: true }), expect: zone("f3", "staging") },

  { line: "903706:A:1", name: "Travel: Protect the Bree-landers is found in the victory display and revealed", layout: { phase: "Travel", staging: ["903706"], victory: [PROTECT_THE_BREELANDERS], deck: ["f0"] }, act: travel("903706"), expect: [zone("903706", "activeLocation"), zone(PROTECT_THE_BREELANDERS, "staging")] },
  { line: "903706:A:2", name: "Shadow: the attacker gets +1 Attack and a character it destroys raises the player's threat by 3", layout: { play: [{ code: "ally", seat: 0, damage: 1 }] }, act: [attack("f3", { shadow: "903706" }), defend("ally")], expect: [zone("ally", "discard"), threat(31)] },

  { line: "903707:A:1", name: "When Revealed: each enemy returns to the staging area and the first player has Orc Rearguard found and revealed", layout: { engaged: [{ code: "f3", seat: 0 }], deck: [ORC_REARGUARD, "f0"] }, act: [reveal("903707"), answer("search")], expect: [zone("f3", "staging"), zone(ORC_REARGUARD, "staging")] },
  { line: "903707:A:1", name: "When Revealed: or each player deals 4 damage to a character he controls", layout: { engaged: [{ code: "f3", seat: 0 }], deck: [ORC_REARGUARD, "f0"] }, act: [reveal("903707"), answer("damage"), answer("dh1")], expect: [damageOn("dh1", 4), zone("f3", "staging")] },
  { line: "903707:A:1", name: "When Revealed: with no Rearguard to find only the damage is offered", layout: { engaged: [{ code: "f3", seat: 0 }], deck: ["f0"] }, act: [reveal("903707"), answer("dh1")], expect: damageOn("dh1", 4) },

  { line: "903708:A:1", name: "When Revealed: an Orc War Party is found and added to the staging area, then all progress comes off the main quest card", layout: { stage: STAGE, progress: 5, deck: [ORC_WAR_PARTY, "f0"] }, act: [reveal("903708"), answer("remove")], expect: [zone(ORC_WAR_PARTY, "staging"), progressOn(STAGE, 0)] },
  { line: "903708:A:1", name: "When Revealed: or each Orc War Party in the staging area attacks the player with the highest threat", layout: { stage: STAGE, progress: 5, deck: [ORC_WAR_PARTY, "f0"] }, act: [reveal("903708"), answer("attack")], expect: [window("defense"), progressOn(STAGE, 5)] },

  { line: "903709:A:1", name: "Each Orc War Party cannot be engaged, cannot be dealt damage and gets +2 Threat", layout: { staging: [SHADOW_THE_WAR_PARTY, ORC_WAR_PARTY] }, act: [], expect: [flag(ORC_WAR_PARTY, "cannotBeEngaged"), flag(ORC_WAR_PARTY, "cannotTakeDamage"), stat(ORC_WAR_PARTY, "threat", 5)] },
  { line: "903709:A:2", name: "When Revealed: each engaged Orc War Party returns to the staging area", layout: { engaged: [{ code: ORC_WAR_PARTY, seat: 0 }], deck: ["f0"] }, act: reveal(SHADOW_THE_WAR_PARTY), expect: zone(ORC_WAR_PARTY, "staging") },

  { line: "903710:A:2", name: "Forced: at the end of the quest phase, with no progress placed, 1 resource goes on it and each player raises his threat by the resources on it (the failed quest raised it by 2 first)", layout: { phase: "Quest", staging: [PROTECT_THE_BREELANDERS, "f3", "f3"] }, act: quest("fail"), expect: [resourcesOn(PROTECT_THE_BREELANDERS, 1), threat(31)] },
  { line: "903710:A:2", name: "Forced: with 2 resources on it already the raise is 3 (after the failed quest's 2)", layout: { phase: "Quest", staging: [{ code: PROTECT_THE_BREELANDERS, resources: 2 }, "f3", "f3"] }, act: quest("fail"), expect: [resourcesOn(PROTECT_THE_BREELANDERS, 3), threat(33)] },
];

if (ROWS.length > 0) cardSpecs("intruders-in-chetwood", ROWS);
else describe("intruders-in-chetwood Nightmare card specs", () => it.todo("a row for each record whose behaviour needs a game moment"));
