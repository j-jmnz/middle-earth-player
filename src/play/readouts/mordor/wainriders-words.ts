// Rules: vom.racing-x-tests, vom.the-circuit, vom.race-keyword (data/rules/entries.json); ledger lines 22075:B:2 to 22080:B:2, 22064:A:1, 22064:A:2, 22065:A:1, 22065:A:2 (docs/scenarios/vengeance-of-mordor/challenge-of-the-wainriders.md, Table).
// The words of Challenge of the Wainriders' table and log: the racing test line, the damage dial and the circuit mark. Pure.
import { listAnd, plural } from "../../words/list.ts";
import { raceStatName } from "../../words/scenarios/mordor/race-test.ts";

/** The seat as the table's words name it: "Player 2", or "you" in a solo game. */
export const seatWho = (seatCount: number, seat: number): string => (seatCount > 1 ? `Player ${seat + 1}` : "you");

/** The stage and the lap of an objective that has gone through `steps` stages (both counted from 1, the lap held at `laps`). */
const stageAndLap = (steps: number, lap: number, laps: number): { stage: number; lapNo: number } => ({ stage: (steps % lap) + 1, lapNo: Math.min(laps, Math.floor(steps / lap) + 1) });

/** "stage 3 of 6, lap 1 of 2" for a stage the objective has gone through `steps` stages to reach. */
export const placeWords = (steps: number, lap: number, laps: number): string => {
  const { stage, lapNo } = stageAndLap(steps, lap, laps);
  return `stage ${stage} of ${lap}, lap ${lapNo} of ${laps}`;
};

/** The Lead dial's word: how far The Challengers are ahead of The Wainriders, in stages (the disc says "+2", "-1" or "Level"). */
export const leadWord = (lead: number): string => (lead === 0 ? "Level" : lead > 0 ? `+${lead}` : `\u2212${-lead}`);

/** The Lead dial's note: where each objective stands and what the lead does: while The Challengers are ahead only Aggressive Racer gains surge (22067:A:2) and Veteran Wainrider gets +2 Threat and cannot leave the staging area (22069:A:1); at the same stage Wainrider Champion is considered engaged (22066:A:3). */
export function leadWords(challengers: number, wainriders: number, lap: number, laps: number, seatCount: number): string {
  const lead = challengers - wainriders;
  const withWho = seatCount > 1 ? "with each player" : "with you";
  const standing =
    lead === 0
      ? `The Challengers and The Wainriders are at the same stage: Wainrider Champion is considered engaged ${withWho}.`
      : lead > 0
        ? `The Challengers are ${plural(lead, "stage")} ahead of The Wainriders: Aggressive Racer gains surge, and Veteran Wainrider gets +2 Threat and cannot leave the staging area.`
        : `The Wainriders are ${plural(-lead, "stage")} ahead of The Challengers.`;
  return `The Challengers are at ${placeWords(challengers, lap, laps)}, with ${challengers} of ${lap * laps} stages done: ${laps} circuits win the game. The Wainriders are at ${placeWords(wainriders, lap, laps)}, with ${wainriders} of ${lap * laps} done: ${laps} circuits lose it. ${standing}`;
}

/** The Lead dial's panel: for each objective, its stage of 6, its lap of 2 and the stages it has done. */
export function leadLists(challengers: number, wainriders: number, lap: number, laps: number): readonly { heading: string; lines: readonly string[] }[] {
  const side = (heading: string, steps: number) => {
    const { stage, lapNo } = stageAndLap(steps, lap, laps);
    return { heading, lines: [`Stage ${stage} of ${lap}`, `Lap ${lapNo} of ${laps}`, `${steps} of ${lap * laps} stages done`] };
  };
  return [side("The Challengers", challengers), side("The Wainriders", wainriders)];
}

/** What the Lead dial's panel says at its foot: the ring's lap line and what the circuits do. */
export const leadFoot = (lap: number, laps: number): string => `The mark on the ring is the end of the first lap, at ${lap} stages done. ${laps} circuits of ${lap} stages win the game for The Challengers and lose it for The Wainriders.`;

export const leadLimitWords = (total: number): string => `${total} stages done win the game`;

/** The Damage dial's note: the damage on The Wainriders' stage against its quest points, and what the excess does. */
export const wainridersDamageWords = (stage: string, damage: number, points: number, last: boolean): string =>
  `${stage} is The Wainriders' stage: ${damage} damage on it, ${points} quest points. At ${points} damage The Wainriders go through it and the excess goes on the next stage.${last ? " This is their last stage: going through it loses the game." : ""}`;

export const wainridersLimitWords = (points: number): string => `${points} damage move The Wainriders on`;

/** The Need dial's note: the racing test of the stage now, the results it needs, where each one comes from (a part of 0 is left out) and how the last one went. */
export function needWords(stat: Parameters<typeof raceStatName>[0], result: string, need: number, base: number, done: number, ledge: number, last: "passed" | "failed" | null): string {
  const lastWords = last ? ` The last racing test this round was ${last}.` : "";
  const parts = [String(base), ...(done > 0 ? [`${done} for the stages done this round`] : []), ...(ledge > 0 ? [`${ledge} for Ravine Ledge in the staging area`] : [])];
  return `The racing ${raceStatName(stat)} test needs ${need} ${result} ${need === 1 ? "result" : "results"}${parts.length > 1 ? `: ${parts[0]}, plus ${parts.slice(1).join(", plus ")}` : ""}. WILD counts as STRAIGHT or TURN.${lastWords}`;
}

/** The seat mark while Wainrider Champion is considered engaged: "P1 · In", solo "Champ In" (the City Guard's form; "Champ · In" is wider than a caption). */
export const championMarkLabel = (seat: number | null): string => (seat == null ? "Champ In" : `P${seat + 1} · In`);

export const championMarkWords = (seatCount: number, seat: number): string => `Wainrider Champion is considered engaged with ${seatWho(seatCount, seat)}: it attacks in the combat phase and may be attacked, and it still adds its Threat to the staging area.`;

/** Wainrider Champion's preview line while it is considered engaged. */
export const championCardWords = (engaged: readonly string[], solo: boolean): string => `Considered engaged with ${listAnd(engaged)} while The Challengers are at The Wainriders' stage. It stays in the staging area, attacks ${solo ? "you" : "them"} in the combat phase and still adds its Threat.`;
