// Rules: rr.reveal, rr.staging, rr.defending-player, rr.keywords, rr.resource-match (data/rules/entries.json). The lines that need a played Setup, a stage 3, a Prowl, a shadow or a payment are the tests of the files beside this one (setup.test.ts, prowl.test.ts, stage-three.test.ts, shadows.test.ts, payments.test.ts, places.test.ts).
import { describe, it } from "vitest";

import { attachedTo, attack, cardSpecs, classFlag, damageOn, deckCount, reveal, resolve, resourcesOn, stat, zone, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for The Drúadan Forest (against-the-shadow part 5): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards).
// `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests). The stand-in heroes have 2 Willpower, 2 Attack, 2 Defense and 6 hit points;
// `f0` and `f3` are enemies of Attack 1 and Defense 1 (Threat 0 and 3).
const PURSUIT = "06042";
const DRUMMER = "06046";
const THIEF = "06049";

const ROWS: readonly Row[] = [
  { line: "06042:B:1", name: "When Revealed: 1 card from the encounter deck is revealed and added to the staging area for a single player", layout: { stage: PURSUIT, deck: ["f3", "f0", "f0"] }, act: resolve(PURSUIT, "whenRevealed"), expect: [zone("f3", "staging"), deckCount(2)] },
  { line: "06042:B:1", name: "When Revealed: 2 cards, one for each player, for two players", layout: { seats: 2, stage: PURSUIT, deck: ["f3", "f0", "f0"] }, act: resolve(PURSUIT, "whenRevealed"), expect: [zone("f3", "staging"), deckCount(1)] },


  { line: "06046:A:1", name: "Each Wose enemy in the staging area gets +2 Threat, the Drummer itself included, and an enemy that is no Wose does not", layout: { staging: [DRUMMER, THIEF, "f3"] }, act: [], expect: [stat(DRUMMER, "threat", 2), stat(THIEF, "threat", 4), stat("f3", "threat", 3)] },
  { line: "06046:A:1", name: "Two Drummers add up: a Wose in the staging area gets +4 Threat", layout: { staging: [DRUMMER, DRUMMER, THIEF] }, act: [], expect: stat(THIEF, "threat", 6) },

  // The Nightmare deck (902301 to 902309); the lines that need a played Setup, a payment, a Prowl or a count over rounds are in nightmare.test.ts.
  { line: "902301:A:3", name: "Setup: each hero is topped up to 5 resources, Garden of Poisons is found in the encounter deck and added to the staging area", layout: { nightmare: "902301", deck: ["f0", "06051", "f0"] }, act: resolve("902301", "setup"), expect: [resourcesOn("dh1", 5), resourcesOn("dh2", 5), zone("06051", "staging")] },

  { line: "902302:A:2", name: "Each other Wose enemy gets +1 Attack and +1 Defense, the Drû-buri-Drû itself does not", layout: { staging: ["902302", THIEF, "f3"] }, act: [], expect: [stat(THIEF, "attack", 3), stat(THIEF, "defense", 2), stat("902302", "attack", 5), stat("f3", "attack", 1)] },

  { line: "902304:A:3", name: "Shadow: the attacker gets +X Attack, X its Prowl value (the Warrior's Prowl 2)", layout: { heroResources: 1 }, act: attack("902303", { shadow: "902304" }), expect: [damageOn("dh1", 5)] },
  { line: "902307:A:2", name: "Stonewain Valley gets +1 Threat for each resource on it", layout: { staging: [{ code: "902307", resources: 2 }] }, act: [], expect: [stat("902307", "threat", 3)] },
  { line: "902305:A:2", name: "While Devil's Mirk is in the staging area characters cannot be healed", layout: { staging: ["902305"] }, act: [], expect: [classFlag("dh1", "cannotBeHealed")] },
  { line: "902305:A:3", name: "While Devil's Mirk is the active location each Wose enemy gets +2 Defense", layout: { active: "902305", staging: [THIEF, "f3"] }, act: [], expect: [stat(THIEF, "defense", 3), stat("f3", "defense", 1)] },

  { line: "902306:A:2", name: "Shadow: a defending hero with no resources takes 1 damage", layout: {}, act: attack("f3", { shadow: "902306" }), expect: [damageOn("dh1", 1)] },

  { line: "902309:A:2", name: "When Revealed: Poison-darts attach to the enemy in play and give it +2 Attack", layout: { staging: ["f3"], deck: ["f0", "f0"] }, act: [reveal("902309")], expect: [attachedTo("902309", "f3"), stat("f3", "attack", 3)] },
];

if (ROWS.length > 0) cardSpecs("the-druadan-forest", ROWS);
else describe("the-druadan-forest card specs", () => it.todo("a row for each record whose behaviour needs a game moment"));
