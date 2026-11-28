// Rules: vom.racing-x-tests, vom.the-circuit, vom.race-keyword (data/rules/entries.json); ledger lines 22075:B:2 to 22080:B:2, 22064:A:1, 22064:A:2, 22065:A:1, 22065:A:2 (docs/scenarios/vengeance-of-mordor/challenge-of-the-wainriders.md, Table).
// The words of Challenge of the Wainriders' table and log: the racing test line, the damage dial and the circuit mark. Pure.
import type { EngineStep } from "../../../rules/core/intents.ts";

import { plural } from "../../words/list.ts";

const STAT_NAME = { willpower: "Willpower", attack: "Attack", defense: "Defense" } as const;
const RESULT_NAME = { straight: "STRAIGHT", turn: "TURN" } as const;

type RaceTest = Extract<EngineStep, { kind: "raceTest" }>;

/** The racing test as the log says it: the character, the stat that is X, the cards discarded, the marks counted against the results needed, and whether it passed. */
export function raceTestLine(step: RaceTest, nameOf: (id: string) => string): string {
  const who = step.characterId ? `${nameOf(step.characterId)} exhausts: ${STAT_NAME[step.stat]} ${step.x}` : `No ready character to exhaust: ${STAT_NAME[step.stat]} 0`;
  const marks = `${step.marked} of ${plural(step.discardedIds.length, "card")} show ${RESULT_NAME[step.result]} or WILD`;
  return `${who}. ${marks}, ${step.needed} needed: ${step.success ? "passed" : "failed"}`;
}
