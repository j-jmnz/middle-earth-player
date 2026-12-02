// Rules: rr.optional-engagement, rr.step-5-3 (data/rules/entries.json).
import { describe, it } from "vitest";

import { cardSpecs, flag, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for the Battle of Five Armies Nightmare deck: one row for each record whose behaviour needs one game moment (a line id, the table by zone, one action, what must hold afterwards). The setup card's loss and progress, the attacks, the
// shadow cards, the end-of-round Forced effects and the Travel cost need stages in play together or a fight: nightmare-lines.test.ts, each test titled with its line id. `cardSpecs` runs each row again with the records of its line removed.
const ROWS: readonly Row[] = [
  { line: "906004:A:1", name: "Gundabad Elite cannot be optionally engaged", layout: { stage: "132079", staging: ["906004"] }, act: [], expect: flag("906004", "cannotBeOptionallyEngaged") },
];

if (ROWS.length > 0) cardSpecs("the-battle-of-five-armies", ROWS);
else describe("the-battle-of-five-armies Nightmare card specs", () => it.todo("a row for each record whose behaviour needs a game moment"));
