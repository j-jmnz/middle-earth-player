// Rules: rr.reveal, rr.staging, rr.defending-player, rr.keywords, rr.resource-match (data/rules/entries.json). The lines that need a played Setup, a stage 3, a Prowl, a shadow or a payment are the tests of the files beside this one (setup.test.ts, prowl.test.ts, stage-three.test.ts, shadows.test.ts, payments.test.ts, places.test.ts).
import { describe, it } from "vitest";

import { cardSpecs, deckCount, resolve, stat, zone, type Row } from "../../../../test/harness/card-spec.ts";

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

  // 902301 The Drúadan Forest Nightmare.
  // 902301:A:2 printed: Heroes do not collect resources during the resource phase.
  // records 902301:constant:1, 902301:constant:2; timing constant
  { line: "902301:A:2", name: "Heroes do not collect resources during the resource phase.", todo: "write the row from the printed line (2 records, timing constant)", layout: {}, act: [], expect: [] },
  // 902301:A:3 printed: Setup: Add resources to each hero's resource pool until each hero has 5 resources. Search the encounter deck for 1 copy of Garden of Poisons and add it to the staging area. Shuffle the encounter deck.
  // records 902301:setup:1; timing setup
  { line: "902301:A:3", name: "Setup: Add resources to each hero's resource pool until each hero has", todo: "write the row from the printed line (1 record, timing setup)", layout: {}, act: [], expect: [] },
  // 902301:A:4 printed: Forced: After stage 2B is revealed, each hero with fewer than 3 resources gains resources until it has 3.
  // records 902301:forced:1; timing forced
  { line: "902301:A:4", name: "Forced: After stage 2B is revealed, each hero with fewer than 3", todo: "write the row from the printed line (1 record, timing forced)", layout: {}, act: [], expect: [] },

  // 902302 Drû-buri-Drû.
  // 902302:A:1 printed: Drû-buri-Drû cannot take more than 1 damage each round.
  // records 902302:constant:1; timing constant
  { line: "902302:A:1", name: "Drû-buri-Drû cannot take more than 1 damage each round.", todo: "write the row from the printed line (1 record, timing constant)", layout: {}, act: [], expect: [] },
  // 902302:A:2 printed: While Drû-buri-Drû is in play, other Wose enemies get +1 Attack and +1 Defense.
  // records 902302:constant:2; timing constant
  { line: "902302:A:2", name: "While Drû-buri-Drû is in play, other Wose enemies get +1 Attack and +1", todo: "write the row from the printed line (1 record, timing constant)", layout: {}, act: [], expect: [] },
  // 902302:A:3 printed: Unless Drû-buri-Drû is in the victory display, the players cannot win the game.
  // records 902302:constant:3; timing constant
  { line: "902302:A:3", name: "Unless Drû-buri-Drû is in the victory display, the players cannot win", todo: "write the row from the printed line (1 record, timing constant)", layout: {}, act: [], expect: [] },

  // 902303 Drúadan Warrior.
  // 902303:A:1 printed: Prowl 2.
  // records 902303:forced:1; timing forced
  { line: "902303:A:1", name: "Prowl 2.", todo: "write the row from the printed line (1 record, timing forced)", layout: {}, act: [], expect: [] },
  // 902303:A:2 printed: Each hero with no resources in its resource pool cannot be declared as an attacker or defender against Drúadan Warrior.
  // records 902303:constant:1; timing constant
  { line: "902303:A:2", name: "Each hero with no resources in its resource pool cannot be declared as", todo: "write the row from the printed line (1 record, timing constant)", layout: {}, act: [], expect: [] },

  // 902304 Drúadan Stalker.
  // 902304:A:2 printed: As an additional cost to optionally engage Drúadan Stalker, you must spend 2 resources.
  // records 902304:constant:1, 902304:forced:1; timing constant, forced
  { line: "902304:A:2", name: "As an additional cost to optionally engage Drúadan Stalker, you must", todo: "write the row from the printed line (2 records, timing constant, forced)", layout: {}, act: [], expect: [] },
  // 902304:A:3 printed: Shadow: Attacking enemy gets +X Attack. X is that enemy's prowl value.
  // records 902304:shadow:1; timing shadow
  { line: "902304:A:3", name: "Shadow: Attacking enemy gets +X Attack. X is that enemy's prowl value.", todo: "write the row from the printed line (1 record, timing shadow)", layout: {}, act: [], expect: [] },

  // 902305 Devil's Mirk.
  // 902305:A:2 printed: While Devil's Mirk is in the staging area, characters cannot be healed.
  // records 902305:constant:1; timing constant
  { line: "902305:A:2", name: "While Devil's Mirk is in the staging area, characters cannot be", todo: "write the row from the printed line (1 record, timing constant)", layout: {}, act: [], expect: [] },
  // 902305:A:3 printed: While Devil's Mirk is the active location, each Wose enemy gets +2 Defense.
  // records 902305:constant:2; timing constant
  { line: "902305:A:3", name: "While Devil's Mirk is the active location, each Wose enemy gets +2", todo: "write the row from the printed line (1 record, timing constant)", layout: {}, act: [], expect: [] },

  // 902306 Eilenach.
  // 902306:A:1 printed: Players cannot travel to Eilenach unless there is at least 1 resource in each hero's resource pool.
  // records 902306:constant:1; timing constant
  { line: "902306:A:1", name: "Players cannot travel to Eilenach unless there is at least 1 resource", todo: "write the row from the printed line (1 record, timing constant)", layout: {}, act: [], expect: [] },
  // 902306:A:2 printed: Shadow: If the defending character has no resources, deal it 1 damage.
  // records 902306:shadow:1; timing shadow
  { line: "902306:A:2", name: "Shadow: If the defending character has no resources, deal it 1 damage.", todo: "write the row from the printed line (1 record, timing shadow)", layout: {}, act: [], expect: [] },

  // 902307 Stonewain Valley.
  // 902307:A:1 printed: While Stonewain Valley is in the staging area, resources discarded or spent by the first player for any reason are placed on Stonewain Valley.
  // records 902307:forced:1, 902307:forced:2; timing forced
  { line: "902307:A:1", name: "While Stonewain Valley is in the staging area, resources discarded or", todo: "write the row from the printed line (2 records, timing forced)", layout: {}, act: [], expect: [] },
  // 902307:A:2 printed: Stonewain Valley gets +1 Threat for each resource on it.
  // records 902307:constant:1; timing constant
  { line: "902307:A:2", name: "Stonewain Valley gets +1 Threat for each resource on it.", todo: "write the row from the printed line (1 record, timing constant)", layout: {}, act: [], expect: [] },

  // 902308 Drums of the Wild Men.
  // 902308:A:1 printed: When Revealed: Each player must trigger the prowl keyword on each enemy engaged with him, as if that enemy had just been revealed from the encounter deck. Then, return each engaged Wose enemy to the staging area. If no enemies are returned to the staging area by this effect, Drums of the Wild Men gains surge.
  // records 902308:whenRevealed:1; timing whenRevealed
  { line: "902308:A:1", name: "When Revealed: Each player must trigger the prowl keyword on each", todo: "write the row from the printed line (1 record, timing whenRevealed)", layout: {}, act: [], expect: [] },

  // 902309 Poison-darts.
  // 902309:A:2 printed: When Revealed: Attach to the enemy in play with the highest engagement cost. (Counts as a Weapon attachment with the text: 'Attached enemy gets +2 Attack and gains archery 2.')
  // records 902309:whenRevealed:1, 902309:constant:1; timing whenRevealed, constant
  { line: "902309:A:2", name: "When Revealed: Attach to the enemy in play with the highest engagement", todo: "write the row from the printed line (2 records, timing whenRevealed, constant)", layout: {}, act: [], expect: [] },
];

if (ROWS.length > 0) cardSpecs("the-druadan-forest", ROWS);
else describe("the-druadan-forest card specs", () => it.todo("a row for each record whose behaviour needs a game moment"));
