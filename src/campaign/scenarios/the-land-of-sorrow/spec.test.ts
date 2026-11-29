// Rules: rr.guarded, rr.objective-cards, rr.immune, rr.engaged, rr.forced, rr.travel, rr.surge, rr.damage, rr.victory (data/rules/entries.json).
import { describe, it } from "vitest";

import { announce, answer, attack, cardSpecs, damageOn, defend, flag, reveal, stat, threat, window, zone, type Row } from "../../../../test/harness/card-spec.ts";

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

  { line: "22121:A:2", name: "Forced: when The Barracks is explored, the first player gains control of the Captive", layout: { stage: S1, ...CAMP(BARRACKS, EDRAHIL, ULWARTH), staging: [EDRAHIL], active: BARRACKS }, act: announce("activeExplored", BARRACKS), expect: zone(EDRAHIL, "play") },
];

if (ROWS.length > 0) cardSpecs("the-land-of-sorrow", ROWS);
else describe("the-land-of-sorrow card specs", () => it.todo("a row for each record whose behaviour needs a game moment"));
