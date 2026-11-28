// Rules: rr.cannot, rr.travel, rr.staging-area, rr.quest-cards-quest-deck (data/rules/entries.json).
import { cardSpecs, flag, stat, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for Under the Ash Mountains (vengeance-of-mordor part 7): one row for each record whose behaviour needs only a table (a line id, the table by zone, one action, what must hold afterwards).
// `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests).
// What a row cannot express (a deck that is discarded or held, an attack that goes on, a cap over a round, the Setup, the end of the round) is a test titled with its line id in lines.test.ts and stages.test.ts. A layout's current stage is on its B side.
const ROWS: readonly Row[] = [
  { line: "22092:A:1", name: "The players must travel while the side quest is in the staging area", layout: { staging: ["22092"] }, act: [], expect: flag("table", "mustTravel") },
  { line: "22093:A:2", name: "With an enemy in the staging area it cannot be chosen as the current quest", layout: { staging: ["22093", "f3"] }, act: [], expect: flag("22093", "cannotBeCurrentQuest") },
  { line: "22099:A:1", name: "X is 1 more than the quest cards in play: 2 with the main quest alone", layout: { staging: ["22099"] }, act: [], expect: stat("22099", "threat", 2) },
  { line: "22100:A:1", name: "X is 1 more than the quest cards in play: 3 with a side quest too", layout: { staging: ["22100", "22092"] }, act: [], expect: stat("22100", "threat", 3) },
  { line: "22102:A:1", name: "In the staging area encounter card effects cannot be canceled", layout: { staging: ["22102"] }, act: [], expect: flag("table", "encounterUncancelable") },
  { line: "22106:B:1", name: "Events cannot shuffle a discard pile into a deck", layout: { stage: "22106" }, act: [], expect: flag("table", "noEventShuffle") },
  { line: "22107:B:1", name: "Events cannot shuffle a discard pile into a deck", layout: { stage: "22107" }, act: [], expect: flag("table", "noEventShuffle") },
];

cardSpecs("under-the-ash-mountains", ROWS);
