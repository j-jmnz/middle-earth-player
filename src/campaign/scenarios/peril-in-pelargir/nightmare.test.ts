// Rules: rr.forced, rr.shadow-effects, rr.engagement-check, rr.optional-engagement, rr.attachment-cards, rr.objective-cards, rr.then, rr.attacks-outside-the-combat-phase, rr.lasting-effects, rr.travel (data/rules/entries.json).
import { describe, it } from "vitest";

import { announce, answer, attack, attachedTo, cardSpecs, damageOn, flag, progressOn, reveal, stat, window, zone, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for the Peril in Pelargir Nightmare deck (901901 to 901909): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards).
// `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests). The stand-in heroes have 2 Willpower, 2 Attack, 2 Defense and 6 hit points;
// every seat starts at threat 28. The Scroll lies on a hero through the layout's `claimed`, and on an enemy through `attached`. What a row cannot say is a test in nightmare-lines.test.ts titled with the line id.
const SCROLL = "05019";
const THUG = "05020";
const BANDIT = "05043";
const ZEALOUS = "05042";
const BRIGAND = "05037";
const ON_HERO = [{ code: SCROLL, by: "dh1" }] as const;
const SETUP = "901901";

const ROWS: readonly Row[] = [
  { line: "901901:A:2", name: "Forced: at the end of the combat phase the Scroll in the staging area goes to the enemy with the highest Defense (Bandit 3 over Thug 1)", layout: { phase: "Combat", nightmare: SETUP, staging: [SCROLL, THUG, BANDIT] }, act: announce("endOfPhase", undefined, { phase: "Combat" }), expect: [attachedTo(SCROLL, BANDIT)] },
  { line: "901901:A:2", name: "Forced: an engaged enemy counts too", layout: { phase: "Combat", nightmare: SETUP, staging: [SCROLL, THUG], engaged: [{ code: BANDIT, seat: 0 }] }, act: announce("endOfPhase", undefined, { phase: "Combat" }), expect: [attachedTo(SCROLL, BANDIT)] },
  { line: "901901:A:4", name: "The refresh progress that makes 3 on the enemy with the Scroll loses the game", layout: { phase: "Refresh", nightmare: SETUP, staging: [{ code: THUG, progress: 2 }], attached: [{ code: SCROLL, to: THUG }] }, act: announce("beginningOfPhase", undefined, { phase: "Refresh" }), expect: [progressOn(THUG, 3), { expect: "lost" }] },
  { line: "901901:A:3", name: "Forced: at the beginning of the refresh phase the enemy with the Scroll gets 1 progress", layout: { phase: "Refresh", nightmare: SETUP, staging: [THUG], attached: [{ code: SCROLL, to: THUG }] }, act: announce("beginningOfPhase", undefined, { phase: "Refresh" }), expect: [progressOn(THUG, 1)] },

  { line: "901902:A:1", name: "While the Scroll is on a hero Cunning Informant gets +3 Attack", layout: { staging: ["901902"], claimed: ON_HERO }, act: [], expect: stat("901902", "attack", 5) },
  { line: "901903:A:1", name: "When Revealed: the Scroll moves from its enemy to Harbor Brute with all the progress", layout: { staging: [{ code: THUG, progress: 2 }], attached: [{ code: SCROLL, to: THUG }], deck: ["f0"] }, act: reveal("901903"), expect: [attachedTo(SCROLL, "901903"), progressOn("901903", 2), progressOn(THUG, 0)] },
  { line: "901904:A:2", name: "Shadow: Pelargir Ringleader's attacker gets +2 Attack", layout: {}, act: attack(BANDIT, { shadow: "901904" }), expect: [damageOn("dh1", 3)] },
  { line: "901904:A:1", name: "Forced: when it engages a player the topmost Brigand of the encounter discard pile returns engaged", layout: { phase: "Encounter", engaged: [{ code: "901904", seat: 0 }], discard: [BRIGAND, THUG, ZEALOUS] }, act: announce("engaged", "901904"), expect: [zone(ZEALOUS, "engaged"), zone(BRIGAND, "encounterDiscard")] },
  { line: "901905:A:1", name: "While Dockside Street is staged the enemies there take no damage", layout: { staging: ["901905", THUG] }, act: [], expect: [flag(THUG, "cannotTakeDamage"), flag(THUG, "cannotBeOptionallyEngaged")] },
  { line: "901906:A:1", name: "While the Scroll is not on a hero Pelargir Alley gets +3 Threat", layout: { staging: ["901906"] }, act: [], expect: stat("901906", "threat", 5) },
  { line: "901906:A:2", name: "Shadow: the Scroll on the defending player's hero goes to the attacking enemy", layout: { claimed: ON_HERO }, act: attack(BRIGAND, { shadow: "901906" }), expect: [attachedTo(SCROLL, BRIGAND)] },
  { line: "901907:A:2", name: "Shadow: Bedlam in the Streets' attacker gets +2 Attack", layout: {}, act: attack(BANDIT, { shadow: "901907" }), expect: [damageOn("dh1", 3)] },
  { line: "901907:A:1", name: "When Revealed: a player engages an enemy of the staging area, and it attacks at once", layout: { staging: [THUG], deck: ["f0"] }, act: reveal("901907"), expect: [zone(THUG, "engaged"), window("defense")] },
  { line: "901907:A:1", name: "When Revealed: a player removes a hero from the quest", layout: { phase: "Quest", committed: ["dh1"], staging: [THUG], deck: ["f0"] }, act: [reveal("901907"), answer("remove")], expect: [{ expect: "committed", code: "dh1", value: false }, zone(THUG, "staging")] },
  { line: "901908:A:2", name: "When Revealed: the Scroll goes to an enemy engaged with its hero's controller, which gets 1 progress", layout: { engaged: [{ code: THUG, seat: 0 }], claimed: ON_HERO, deck: ["f0"] }, act: reveal("901908"), expect: [attachedTo(SCROLL, THUG), progressOn(THUG, 1)] },
  { line: "901909:A:2", name: "When Revealed: the first player chooses 1 progress on the enemy with the Scroll", layout: { staging: [THUG], attached: [{ code: SCROLL, to: THUG }], deck: ["f0"] }, act: [reveal("901909"), answer("progress")], expect: [progressOn(THUG, 1)] },
  { line: "901909:A:2", name: "When Revealed: or each card in the staging area gets +2 Threat until the end of the phase", layout: { staging: [THUG, "901906"], attached: [{ code: SCROLL, to: THUG }], deck: ["f0"] }, act: [reveal("901909"), answer("threat")], expect: [stat(THUG, "threat", 4), stat("901906", "threat", 7), progressOn(THUG, 0)] },
];

if (ROWS.length > 0) cardSpecs("peril-in-pelargir", ROWS);
else describe("peril-in-pelargir nightmare card specs", () => it.todo("a row for each record whose behaviour needs a game moment"));
