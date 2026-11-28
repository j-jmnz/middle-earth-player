// Rules: rr.first-player, rr.staging-area (data/rules/entries.json); ledger line 22071:A:1. The other lines of the scenario are tests titled with their line id (lines.test.ts, lines-cards.test.ts).
import { describe, it } from "vitest";

import { cardSpecs, stat, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for Challenge of the Wainriders (vengeance-of-mordor part 6): the rows are the records whose behaviour needs no circuit and no attack, only a table. `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes.
const ROWS: readonly Row[] = [
  // 22071 Crowded Track.
  // 22071:A:1 printed: Crowded Track gets +1 Threat for each character controlled by the first player.
  // The two heroes and the ally of the first player count; the second player's hero and ally do not.
  { line: "22071:A:1", name: "Crowded Track gets +1 Threat for each character controlled by the first player", layout: { seats: 2, staging: ["22071"], play: ["ally", { code: "ally", seat: 1 }] }, act: [], expect: stat("22071", "threat", 3) },
];

if (ROWS.length > 0) cardSpecs("challenge-of-the-wainriders", ROWS);
else describe("challenge-of-the-wainriders card specs", () => it.todo("a row for each record whose behaviour needs a game moment"));
