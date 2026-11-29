// Rules: vom.racing-x-tests, vom.racing-x-tests-example (data/rules/entries.json); ledger lines 22075:B:2 to 22080:B:2 (docs/scenarios/vengeance-of-mordor/challenge-of-the-wainriders.md, Table).
// The racing test of Challenge of the Wainriders as the log and the outcome sheet say it: who exhausts which character, the stat that is X, the cards discarded and the marks counted against the results needed. Pure.
import type { EngineStep } from "../../../../rules/core/intents.ts";

import { plural } from "../../list.ts";

const STAT_NAME = { willpower: "Willpower", attack: "Attack", defense: "Defense" } as const;
const RESULT_NAME = { straight: "STRAIGHT", turn: "TURN" } as const;

type RaceTest = Extract<EngineStep, { kind: "raceTest" }>;

/** The stat's name as the racing test words it. */
export const raceStatName = (stat: RaceTest["stat"]): string => STAT_NAME[stat];

/** The group title of the test: "Racing Attack test passed". */
export const raceTestTitle = (stat: RaceTest["stat"], success: boolean): string => `Racing ${STAT_NAME[stat]} test ${success ? "passed" : "failed"}`;

/** The racing test as the log says it: "Player 1 exhausts Aragorn (Willpower 4 = X): 2 of 4 discarded cards show TURN or WILD, 2 needed: passed". `player` is the seat's name, null for a solo game ("You exhaust ..."). With no ready character the test fails at once. */
export function raceTestLine(step: RaceTest, nameOf: (id: string) => string, player: string | null): string {
  if (!step.characterId) return "No ready character to exhaust: the racing test fails";
  const who = player == null ? "You exhaust" : `${player} exhausts`;
  const shown = step.discardedIds.length === 1 ? "shows" : "show";
  return `${who} ${nameOf(step.characterId)} (${STAT_NAME[step.stat]} ${step.x} = X): ${step.marked} of ${plural(step.discardedIds.length, "discarded card")} ${shown} ${RESULT_NAME[step.result]} or WILD, ${step.needed} needed: ${step.success ? "passed" : "failed"}`;
}
