// Rules: vom.racing-x-tests, vom.the-circuit, vom.race-keyword (data/rules/entries.json); ledger lines 22075:B:2 to 22080:B:2, 22064:A:1, 22064:A:2, 22065:A:1, 22065:A:2 (docs/scenarios/vengeance-of-mordor/challenge-of-the-wainriders.md, Table).
// The words of Challenge of the Wainriders' table and log: the racing test line, the damage dial and the circuit mark. Pure.
import type { EngineStep } from "../../../rules/core/intents.ts";

import { listAnd, plural } from "../../words/list.ts";

const STAT_NAME = { willpower: "Willpower", attack: "Attack", defense: "Defense" } as const;
const RESULT_NAME = { straight: "STRAIGHT", turn: "TURN" } as const;

type RaceTest = Extract<EngineStep, { kind: "raceTest" }>;

/** The racing test as the log says it: the character, the stat that is X, the cards discarded, the marks counted against the results needed, and whether it passed. */
export function raceTestLine(step: RaceTest, nameOf: (id: string) => string): string {
  const who = step.characterId ? `${nameOf(step.characterId)} exhausts: ${STAT_NAME[step.stat]} ${step.x}` : `No ready character to exhaust: ${STAT_NAME[step.stat]} 0`;
  const marks = `${step.marked} of ${plural(step.discardedIds.length, "card")} show ${RESULT_NAME[step.result]} or WILD`;
  return `${who}. ${marks}, ${step.needed} needed: ${step.success ? "passed" : "failed"}`;
}

const who = (seatCount: number, seat: number): string => (seatCount > 1 ? `Player ${seat + 1}` : "you");

/** "stage 3 of 6, lap 1 of 2" for a stage the objective has gone through `steps` stages to reach. */
export const placeWords = (steps: number, lap: number, laps: number): string => `stage ${(steps % lap) + 1} of ${lap}, lap ${Math.min(laps, Math.floor(steps / lap) + 1)} of ${laps}`;

/** The Lead dial's word: how far The Challengers are ahead of The Wainriders, in stages (the disc says "+2", "-1" or "Level"). */
export const leadWord = (lead: number): string => (lead === 0 ? "Level" : lead > 0 ? `+${lead}` : `-${-lead}`);

/** The Lead dial's note: where each objective stands and what the lead does (Surge on a staged card while ahead, the Champion engaged at the same stage). */
export function leadWords(challengers: number, wainriders: number, lap: number, laps: number): string {
  const lead = challengers - wainriders;
  const standing = lead === 0 ? "The Challengers and The Wainriders are at the same stage: Wainrider Champion is considered engaged with each player." : lead > 0 ? `The Challengers are ${plural(lead, "stage")} ahead of The Wainriders: encounter cards gain surge.` : `The Wainriders are ${plural(-lead, "stage")} ahead of The Challengers.`;
  return `The Challengers are at ${placeWords(challengers, lap, laps)}, with ${challengers} of ${lap * laps} stages done: ${laps} circuits win the game. The Wainriders are at ${placeWords(wainriders, lap, laps)}, with ${wainriders} of ${lap * laps} done: ${laps} circuits lose it. ${standing}`;
}

export const leadLimitWords = (total: number): string => `${total} stages done win the game`;

/** The Damage dial's note: the damage on The Wainriders' stage against its quest points, and what the excess does. */
export const wainridersDamageWords = (stage: string, damage: number, points: number, last: boolean): string =>
  `${stage} is The Wainriders' stage: ${damage} damage on it, ${points} quest points. At ${points} damage The Wainriders go through it and the excess goes on the next stage.${last ? " This is their last stage: going through it loses the game." : ""}`;

export const wainridersLimitWords = (points: number): string => `${points} damage move The Wainriders on`;

/** The Need dial's note: the racing test of the stage now, the results it needs and how the last one went. */
export function needWords(stat: string, result: string, need: number, done: number, ledge: number, last: "passed" | "failed" | null): string {
  const lastWords = last ? ` The last racing test this round was ${last}.` : "";
  return `The racing ${STAT_NAME[stat as keyof typeof STAT_NAME] ?? stat} test needs ${need} ${result} ${need === 1 ? "result" : "results"}: 1, plus ${done} for the stages done this round, plus ${ledge} for Ravine Ledge in the staging area. WILD counts as either.${lastWords}`;
}

/** The seat mark while Wainrider Champion is considered engaged: "P1 · Champion", solo "Champion". */
export const championMarkLabel = (seat: number | null): string => (seat == null ? "Champion" : `P${seat + 1} · Champion`);

export const championMarkWords = (seatCount: number, seat: number): string => `Wainrider Champion is considered engaged with ${who(seatCount, seat)}: it attacks in the combat phase and may be attacked, and adds no Threat to the staging area.`;

/** Wainrider Champion's preview line while it is considered engaged. */
export const championCardWords = (engaged: readonly string[]): string => `Considered engaged with ${listAnd(engaged)} while The Challengers are at The Wainriders' stage. It stays in the staging area, attacks them in the combat phase and adds no Threat.`;
