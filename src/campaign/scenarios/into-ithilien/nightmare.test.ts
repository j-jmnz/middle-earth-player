// Rules: hon.battle, hon.siege, hon.archery, rr.forced, rr.set-aside, rr.shadow-effects, rr.damage, rr.gains, rr.staging, rr.travel, rr.surge, rr.lasting-effects (data/rules/entries.json).
import { describe, it } from "vitest";

import { answer, attack, cardSpecs, count, damageOn, deckCount, defend, flag, resolve, reveal, stat, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for the Into Ithilien Nightmare deck (902001 to 902009): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards).
// `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests). The stand-in heroes have 2 Willpower, 2 Attack, 2 Defense and 6 hit points;
// every seat starts at threat 28. The stages: 05068 (Battle), 05069 (Siege, Archery X), 05070 (no keyword), 05071 (no keyword, Siege at threat 37). What a row cannot say is a test in nightmare-lines.test.ts titled with the line id.
const SETUP = "902001";
const MUMAK = "902002";
const MARKSMAN = "902003";
const CAPTAIN = "902004";
const COMPANY = "05027";
const SPIDER = "05049";
const CELADOR = "05025";
const GUARDIAN = "05026";
const ROAD = "05028";
const GLADE = "05047";
const BATTLE = "05068";
const SIEGE = "05069";
const HIDDEN_WAY = "05070";

const ROWS: readonly Row[] = [
  { line: "902001:A:2", name: "Setup: both Mûmak Elite are set aside, out of play", layout: { nightmare: SETUP, deck: [MUMAK, "f0", MUMAK] }, act: resolve(SETUP, "setup"), expect: [count(MUMAK, "setAside", 2), count(MUMAK, "encounterDeck", 0)] },
  { line: "902002:A:1", name: "No attachment can be attached to Mûmak Elite", layout: { staging: [MUMAK] }, act: [], expect: [flag(MUMAK, "cannotHaveAttachments")] },
  { line: "902003:A:1", name: "Under Battle Haradrim Marksman gets +2 Threat and gains Archery 2", layout: { stage: BATTLE, staging: [MARKSMAN] }, act: [], expect: [stat(MARKSMAN, "threat", 4), stat(MARKSMAN, "archery", 2)] },
  { line: "902003:A:2", name: "Under Siege Haradrim Marksman gets +2 Attack and allies cannot defend against it", layout: { stage: SIEGE, staging: [MARKSMAN] }, act: [], expect: [stat(MARKSMAN, "attack", 4), flag(MARKSMAN, "alliesCannotDefend")] },
  { line: "902004:A:1", name: "Each Harad enemy in the staging area gains Archery 1, the Captain included", layout: { staging: [CAPTAIN, COMPANY, SPIDER] }, act: [], expect: [stat(COMPANY, "archery", 1), stat(CAPTAIN, "archery", 1), stat(SPIDER, "archery", 0)] },
  { line: "902004:A:2", name: "Each engaged Harad enemy gets +1 Defense", layout: { staging: [CAPTAIN], engaged: [{ code: COMPANY, seat: 0 }, { code: SPIDER, seat: 0 }] }, act: [], expect: [stat(COMPANY, "defense", 2), stat(SPIDER, "defense", 1)] },
  { line: "902004:A:3", name: "Shadow: +1 Attack for a non-Harad attacker (Spider 4 + 1 - 2 Defense = 3 damage)", layout: {}, act: attack(SPIDER, { shadow: CAPTAIN }), expect: [damageOn("dh1", 3)] },
  { line: "902004:A:3", name: "Shadow: +3 Attack for a Harad attacker (Company 3 + 3 - 2 Defense = 4 damage, no keyword on the quest)", layout: { stage: HIDDEN_WAY }, act: attack(COMPANY, { shadow: CAPTAIN }), expect: [damageOn("dh1", 4)] },
  { line: "902005:A:2", name: "Ithilien Overlook in the staging area: the table holds archery damage on one character", layout: { staging: ["902005"] }, act: [], expect: [flag("table", "archeryFocus")] },
  { line: "902006:A:2", name: "Shadow: the damage beyond the defending ally's hit points goes to the Ranger objective the defending player chooses (Guardian: 1 excess; Celador keeps only the 1 damage of his own Forced effect for the ally that left play)", layout: { staging: [CELADOR, GUARDIAN], play: [{ code: "ally", damage: 0 }] }, act: [attack(SPIDER, { shadow: "902006" }), defend("ally"), answer(GUARDIAN)], expect: [damageOn(GUARDIAN, 1), damageOn(CELADOR, 1)] },
  { line: "902006:A:2", name: "Shadow: the other Ranger objective takes it when he chooses that one", layout: { staging: [CELADOR, GUARDIAN], play: [{ code: "ally", damage: 0 }] }, act: [attack(SPIDER, { shadow: "902006" }), defend("ally"), answer(CELADOR)], expect: [damageOn(CELADOR, 2), damageOn(GUARDIAN, 0)] },
  { line: "902006:A:1", name: "While Dense Thickets is staged every Forest location gets +1 Threat, itself included (Glade 3, Trail 4, itself 1)", layout: { staging: ["902006", GLADE, ROAD] }, act: [], expect: [stat(GLADE, "threat", 4), stat(ROAD, "threat", 5), stat("902006", "threat", 2)] },
  { line: "902007:A:1", name: "Under Battle Cormallen Fields gets +2 Threat", layout: { stage: BATTLE, staging: ["902007"] }, act: [], expect: [stat("902007", "threat", 5)] },
  { line: "902008:A:1", name: "When Revealed: the quest gains Archery 2 and the first player assigns the whole archery total one damage at a time (1 each to dh1 and dh2)", layout: { stage: HIDDEN_WAY, deck: ["f0"] }, act: [reveal("902008"), answer("dh1"), answer("dh2")], expect: [damageOn("dh1", 1), damageOn("dh2", 1), stat(HIDDEN_WAY, "archery", 2)] },
  { line: "902009:A:2", name: "When Revealed: under Siege the quest has Battle and not Siege until the end of the round", layout: { stage: SIEGE, deck: ["f0", "f0"] }, act: reveal("902009"), expect: [stat(SIEGE, "battle", 1), stat(SIEGE, "losesSiege", 1), deckCount(2)] },
  { line: "902009:A:2", name: "When Revealed: under Battle the quest has Siege and not Battle", layout: { stage: BATTLE, deck: ["f0", "f0"] }, act: reveal("902009"), expect: [stat(BATTLE, "siege", 1), stat(BATTLE, "losesBattle", 1), deckCount(2)] },
  { line: "902009:A:2", name: "When Revealed: a quest with no keyword makes Savage Fray gain surge (a second card is revealed)", layout: { stage: HIDDEN_WAY, deck: ["f0", "f0"] }, act: reveal("902009"), expect: [deckCount(1)] },
  { line: "902008:A:2", name: "Shadow: +X Attack, X the archery of the attacking enemy (the Marksman gains Archery 2 under Battle: 2 + 2 - 2 Defense = 2 damage)", layout: { stage: BATTLE }, act: attack(MARKSMAN, { shadow: "902008" }), expect: [damageOn("dh1", 2)] },
];

if (ROWS.length > 0) cardSpecs("into-ithilien", ROWS);
else describe("into-ithilien nightmare card specs", () => it.todo("a row for each record whose behaviour needs a game moment"));
