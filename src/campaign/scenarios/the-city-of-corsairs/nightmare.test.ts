// Rules: TODO name the rule ids the rows exercise (data/rules/entries.json).
import { describe, it } from "vitest";

import { cardSpecs, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for The City of Corsairs: one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards).
// `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests).
const ROWS: readonly Row[] = [
  // 905403 Corsair Loyalist.
  // 905403:A:2 printed: Shadow: If attacking enemy is a Raider, either add 2 resources to attacking enemy, or attacking enemy makes an additional attack after this one.
  // records 905403:shadow:1; timing shadow
  { line: "905403:A:2", name: "Shadow: If attacking enemy is a Raider, either add 2 resources to", todo: "write the row from the printed line (1 record, timing shadow)", layout: {}, act: [], expect: [] },

  // 905405 Umbar Bridge.
  // 905405:A:2 printed: Travel: Reduce the engagement cost of each Corsair enemy to 0 until the end of the round.
  // records 905405:travel:1; timing travel
  { line: "905405:A:2", name: "Travel: Reduce the engagement cost of each Corsair enemy to 0 until", todo: "write the row from the printed line (1 record, timing travel)", layout: {}, act: [], expect: [] },

  // 905406 Inspiring Fury.
  // 905406:A:2 printed: When Revealed: Deal Inspiring Fury to the enemy with the highest Attack, as a shadow card.
  // records 905406:whenRevealed:1; timing whenRevealed
  { line: "905406:A:2", name: "When Revealed: Deal Inspiring Fury to the enemy with the highest", todo: "write the row from the printed line (1 record, timing whenRevealed)", layout: {}, act: [], expect: [] },
  // 905406:A:3 printed: Shadow: Shuffle the encounter discard pile into the encounter deck and deal attacking enemy 3 additional shadow cards. During this attack, shadow effects cannot be canceled.
  // records 905406:shadow:1; timing shadow
  { line: "905406:A:3", name: "Shadow: Shuffle the encounter discard pile into the encounter deck and", todo: "write the row from the printed line (1 record, timing shadow)", layout: {}, act: [], expect: [] },

  // 905408 Umbar Patrol.
  // 905408:A:1 printed: Forced: At the end of the encounter phase, if Umbar Patrol is in the staging area, add 2 resources to the Raider enemy with the most resources on it.
  // records 905408:forced:1; timing forced
  { line: "905408:A:1", name: "Forced: At the end of the encounter phase, if Umbar Patrol is in the", todo: "write the row from the printed line (1 record, timing forced)", layout: {}, act: [], expect: [] },
  // 905408:A:2 printed: Shadow: Add 1 resource to each Raider enemy engaged with you.
  // records 905408:shadow:1; timing shadow
  { line: "905408:A:2", name: "Shadow: Add 1 resource to each Raider enemy engaged with you.", todo: "write the row from the printed line (1 record, timing shadow)", layout: {}, act: [], expect: [] },

  // 905409 Raise the Alarm!.
  // 905409:A:1 printed: When Revealed: Discard cards from the top of the encounter deck until a Raider enemy is discarded. Add that enemy to the staging area and place 3 resources on it.
  // records 905409:whenRevealed:1; timing whenRevealed
  { line: "905409:A:1", name: "When Revealed: Discard cards from the top of the encounter deck until", todo: "write the row from the printed line (1 record, timing whenRevealed)", layout: {}, act: [], expect: [] },
  // 905409:A:2 printed: Shadow: If attacking enemy is a Raider, after this attack ends, add 1 resource to attacking enemy for each damage dealt by this attack.
  // records 905409:shadow:1; timing shadow
  { line: "905409:A:2", name: "Shadow: If attacking enemy is a Raider, after this attack ends, add 1", todo: "write the row from the printed line (1 record, timing shadow)", layout: {}, act: [], expect: [] },

  // 905410 Slave Trade.
  // 905410:A:1 printed: When Revealed: Each player deals 2 damage to an ally he or she controls. For each ally destroyed by this effect, place resources on a Raider enemy in play equal to that ally's resource cost.
  // records 905410:whenRevealed:1; timing whenRevealed
  { line: "905410:A:1", name: "When Revealed: Each player deals 2 damage to an ally he or she", todo: "write the row from the printed line (1 record, timing whenRevealed)", layout: {}, act: [], expect: [] },
  // 905410:A:2 printed: Shadow: Discard an attachment you control. If attacking enemy is a Raider, add resources to it equal to that attachment's printed cost.
  // records 905410:shadow:1; timing shadow
  { line: "905410:A:2", name: "Shadow: Discard an attachment you control. If attacking enemy is a", todo: "write the row from the printed line (1 record, timing shadow)", layout: {}, act: [], expect: [] },
];

if (ROWS.length > 0) cardSpecs("the-city-of-corsairs", ROWS);
else describe("the-city-of-corsairs card specs", () => it.todo("a row for each record whose behaviour needs a game moment"));
