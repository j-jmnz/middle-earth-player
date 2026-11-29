// Rules: rr.cannot, rr.shadow-effects (data/rules/entries.json).
import { cardSpecs, flag, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for The Fortress of Nurn (vengeance-of-mordor part 9): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards).
// `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests).
// Every other line of the scenario (the Setup, the cards under the side quests, the flip of Storm the Castle, the Travel costs, the caps) is a test titled with its line id in lines.test.ts.
const ROWS: readonly Row[] = [{ line: "22159:B:1", name: "Thane Ulchor cannot leave the staging area", layout: { stage: "22159", side: "B", staging: ["22148"] }, act: [], expect: flag("22148", "cannotLeaveStaging") }];

cardSpecs("the-fortress-of-nurn", ROWS);
