// Rules: mec108.orc-deck, rr.setup, rr.guarded, rr.reveal, rr.cancel, rr.effects, rr.first-player, rr.defending-player, rr.engagement-check, rr.optional-engagement, faq.enemy-attacks-outside-combat, faq.lasting-effects (data/rules/entries.json).
import { describe, it } from "vitest";

import { announce, answer, attack, cardSpecs, damageOn, defend, exhausted, flag, lost, resourcesOn, reveal, stagingThreat, stat, window, zone, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for The Weather Hills Nightmare deck (903811 to 903818): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards).
// `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests). What a row cannot say is a test in nightmare-lines.test.ts titled with the line id.
// The stand-in heroes have 2 Willpower, 2 Attack, 2 Defense and 6 hit points; every seat starts at threat 28.
const NIGHTMARE = "903811";
const VILLAGER = "903812";
const AMBUSHER = "903813";
const RAIDER = "903814";
const VALLEY = "903815";
const TOWER = "903816";
const TRACKS = "903817";
const TRACK_THE_ORCS = "903818";
const HUNT = "09071";
const ANGMAR_ORC = "09043";

const ROWS: readonly Row[] = [
  { line: "903811:A:3", name: "If a Captive Villager leaves play, the players lose the game", layout: { nightmare: NIGHTMARE, staging: [VILLAGER] }, act: announce("leftPlay", VILLAGER), expect: lost },

  { line: "903812:A:1", name: "Forced: after it enters play the top card of the Orc deck is revealed and attached to it, guarding it", layout: { staging: [], deck: [VILLAGER, "f0"], piles: { angmarOrcDeck: [ANGMAR_ORC] } }, act: reveal(VILLAGER), expect: [zone(ANGMAR_ORC, "staging"), zone(VILLAGER, "staging")] },

  { line: "903813:A:1", name: "Rearguard Ambusher cannot be optionally engaged", layout: { staging: [AMBUSHER] }, act: [], expect: flag(AMBUSHER, "cannotBeOptionallyEngaged") },
  { line: "903813:A:2", name: "Forced: after it engages you each damaged character you control is exhausted, a hero or an ally, and an undamaged one is not", layout: { engaged: [{ code: AMBUSHER, seat: 0 }], play: [{ code: "ally", seat: 0, damage: 1 }, { code: "filler", seat: 0 }] }, act: announce("engaged", AMBUSHER), expect: [exhausted("ally"), exhausted("dh1", false)] },

  { line: "903814:A:1", name: "Forced: after a character of the engaged player is healed the Raider attacks that player now", layout: { engaged: [{ code: RAIDER, seat: 0 }], deck: ["f0", "f0"] }, act: announce("healed", "dh1"), expect: window("defense") },
  { line: "903814:A:2", name: "Shadow: the attacker gets +2 Defense until the end of the phase", layout: {}, act: [attack("f3", { shadow: RAIDER }), defend("dh1")], expect: stat("f3", "defense", 3) },

  { line: "903815:A:1", name: "No progress can be placed on it in the staging area", layout: { staging: [VALLEY] }, act: [], expect: stat(VALLEY, "noProgressPlaced", 1) },

  { line: "903816:A:1", name: "Forced: in the staging area, when an Orc enemy is revealed each player deals 1 damage to a character he controls", layout: { staging: [TOWER], deck: [AMBUSHER, "f0"] }, act: reveal(AMBUSHER), expect: damageOn("dh1", 1) },
  { line: "903816:A:2", name: "While it is the active location each enemy gets +3 Defense", layout: { active: TOWER, staging: ["f3"] }, act: [], expect: stat("f3", "defense", 4) },

  { line: "903817:A:1", name: "When Revealed: the first player removes 1 resource token from the Mission objective", layout: { staging: [{ code: HUNT, resources: 2 }], deck: ["f0"] }, act: [reveal(TRACKS), answer("token")], expect: resourcesOn(HUNT, 1) },
  { line: "903817:A:1", name: "When Revealed: or adds 8 to the total Threat in the staging area this phase", layout: { staging: [{ code: HUNT, resources: 2 }], deck: ["f0"] }, act: [reveal(TRACKS), answer("threat")], expect: [resourcesOn(HUNT, 2), stagingThreat(8)] },
  { line: "903817:A:2", name: "Shadow: the defending player removes 1 token from the Mission objective", layout: { staging: [{ code: HUNT, resources: 2 }] }, act: [attack("f3", { shadow: TRACKS, undefended: true }), answer("token")], expect: resourcesOn(HUNT, 1) },
  { line: "903817:A:2", name: "Shadow: or the attacking enemy gets +3 Attack", layout: { staging: [{ code: HUNT, resources: 2 }] }, act: [attack("f3", { shadow: TRACKS, undefended: true }), answer("attack")], expect: [resourcesOn(HUNT, 2), damageOn("dh1", 4)] },

  { line: "903818:A:1", name: "Each enemy gets +10 engagement cost and cannot be optionally engaged", layout: { staging: [TRACK_THE_ORCS, ANGMAR_ORC] }, act: [], expect: [stat(ANGMAR_ORC, "engagementCost", 35), flag(ANGMAR_ORC, "cannotBeOptionallyEngaged")] },
  { line: "903818:A:2", name: "When Revealed: the top card of the Orc deck is revealed for the first player", layout: { deck: ["f0"], piles: { angmarOrcDeck: [ANGMAR_ORC, "f3"] } }, act: reveal(TRACK_THE_ORCS), expect: [zone(ANGMAR_ORC, "staging"), zone("f3", "angmarOrcDeck")] },
];

if (ROWS.length > 0) cardSpecs("the-weather-hills", ROWS);
else describe("the-weather-hills Nightmare card specs", () => it.todo("a row for each record whose behaviour needs a game moment"));
