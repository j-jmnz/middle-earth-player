// Rules: alep.the-mirror-of-galadriel-earning-a-boon, alep.the-mirror-of-galadriel-mirror-log (data/rules/entries.json). The Mirror log of The Mirror of Galadriel as the briefing keeps it (docs/architecture.md, Persistence):
// the boon codes a player has earned, one code for each copy, for each Villain objective, one log for each player. The app cannot see a game played elsewhere, so the player edits the log; a finished game of the app adds its own boons.
import { BOON_COPIES } from "../../rules/families/alep-standalone/mirror/earn.ts";
import { MIRROR_SCENARIO } from "../../rules/families/alep-standalone/mirror/types.ts";

import type { MirrorResult, StandaloneGame } from "../standalone.ts";

/** The scenario whose briefing keeps a Mirror log (defined with the family, rules/families/alep-standalone/mirror/types.ts). */
export { MIRROR_SCENARIO };

/** The Villain objectives of the box, Sauron's (Set 1) and Gandalf's (Set 2): each has a log of its own. */
export const MIRROR_VILLAINS: readonly string[] = ["505043", "506072"];

/** The Villain each objective stands for, by objective code (the names the briefing's chips print). */
export const MIRROR_VILLAIN_NAMES: Readonly<Record<string, string>> = { "505043": "Sauron", "506072": "Gandalf" };

/** The boons a log may hold, with the copies the box prints of each. */
export const MIRROR_BOONS: readonly (readonly [string, number])[] = Object.entries(BOON_COPIES);

/** One seat's Mirror logs, by Villain objective code. */
export type MirrorLogs = Readonly<Record<string, readonly string[]>>;

/** The log a seat stores, as a spreadable field: a copy without the Villains whose log holds no boon, and no field when none holds one (a seat that clears its log stores none). */
export function storedMirrorLog(log: MirrorLogs | undefined): { mirrorLog?: Record<string, string[]> } {
  const kept = Object.entries(log ?? {}).filter(([, boons]) => boons.length > 0).map(([villain, boons]): [string, string[]] => [villain, [...boons]]);
  return kept.length > 0 ? { mirrorLog: Object.fromEntries(kept) } : {};
}

const copiesOf = (code: string): number => BOON_COPIES[code] ?? 0;

/** The log of a Villain with one copy of the boon more (`delta` 1, never past the printed copies) or less (`delta` -1). A log left with no boon is dropped. */
export function stepMirrorLog(logs: MirrorLogs, villain: string, code: string, delta: -1 | 1): MirrorLogs {
  const held = logs[villain] ?? [];
  const count = held.filter((one) => one === code).length;
  if (delta > 0 && count >= copiesOf(code)) return logs;
  if (delta < 0 && count === 0) return logs;
  // The boons keep their print order, so the same log is the same value.
  const next = MIRROR_BOONS.flatMap(([boon]) => Array.from({ length: boon === code ? count + delta : held.filter((one) => one === boon).length }, () => boon));
  const { [villain]: _old, ...rest } = logs;
  return next.length > 0 ? { ...rest, [villain]: next } : rest;
}

/** How many copies of the boon the log of the Villain holds. */
export const mirrorCount = (logs: MirrorLogs, villain: string, code: string): number => (logs[villain] ?? []).filter((one) => one === code).length;

/**
 * The boons the briefing lists for a Villain, in print order: every boon while the player adds, else those the log holds and those the player touched (a row that reaches 0 or rises from 0 stays where it is,
 * so a second tap lands on the same boon).
 */
export function shownBoons(logs: MirrorLogs, villain: string, adding: boolean, touched: ReadonlySet<string>): readonly (readonly [string, number])[] {
  return MIRROR_BOONS.filter(([code]) => adding || touched.has(code) || mirrorCount(logs, villain, code) > 0);
}

/** The logs of the Villain the player has earned in all, for the line under a Villain's name. */
export const mirrorTotal = (logs: MirrorLogs, villain: string): number => logs[villain]?.length ?? 0;

/**
 * The logs the briefing starts from: for each seat and each Villain, the log the newest finished game of the scenario ended with (`results`, newest first). A finished game started from the log
 * the briefing dealt, so its log holds the boons the player had and those it earned. A game that ended against another Villain tells nothing of this one.
 */
export function prefillMirrorLogs(results: readonly (MirrorResult | null | undefined)[], seats: number): MirrorLogs[] {
  return Array.from({ length: seats }, (_, seat) => {
    const logs: Record<string, readonly string[]> = {};
    for (const result of results) {
      const log = result?.log[seat];
      if (result && log && log.length > 0 && logs[result.villain] == null) logs[result.villain] = [...log];
    }
    return logs;
  });
}

/**
 * The seats with the log of the game's Villain as the game left it (`result`, standaloneResultOf): the boons dealt and those earned, which stay in the log of a lost game
 * too. A Restart deals these (screens/session/restart-game.ts) and Play again offers them. The other Villain's log stays, and so does every seat of a game that earned
 * and dealt no boon (no `result`).
 */
export function seatsWithMirrorLog<S extends { mirrorLog?: MirrorLogs | undefined }>(seats: readonly S[], result: MirrorResult | null | undefined): readonly S[] {
  if (!result) return seats;
  return seats.map((seat, at) => {
    const log = result.log[at];
    return log ? { ...seat, ...storedMirrorLog({ ...seat.mirrorLog, [result.villain]: log }) } : seat;
  });
}

/** The seats Play again offers: the finished game's, each with the Mirror log as that game left it (`result.mirror`), not as it was dealt. */
export function playAgainSeats(previous: Pick<StandaloneGame, "loadout" | "result"> | null): readonly { mirrorLog?: MirrorLogs | undefined }[] | null {
  return previous?.loadout ? seatsWithMirrorLog<{ mirrorLog?: MirrorLogs | undefined }>(previous.loadout.seats, previous.result?.mirror) : null;
}

type FinishedGame = { id: string; scenarioId: string; result: { mirror?: MirrorResult } | null };
type FinishedRun = { refId: string; scenarioId: string; startedAt: number | null; endedAt: number | null; setup: { own?: 0 | 1; mirror?: MirrorResult } | null };

/**
 * The Mirror logs of the finished games of the scenario, the newest first: those of the offline games (`games`, newest first as the list gives them) and of the online games (`runs`: the run's `setup.mirror`, of which the own seat's log is the player's, placed as seat 0 for the briefing).
 * The time of a game is its run's end (`refId` is the game's id); a game with no run sorts last, in list order.
 */
export function mirrorResultsOf(games: readonly FinishedGame[], runs: readonly FinishedRun[]): MirrorResult[] {
  const timeOf = (run: FinishedRun | undefined): number => run?.endedAt ?? run?.startedAt ?? 0;
  const found: { at: number; mirror: MirrorResult }[] = [];
  for (const game of games) if (game.scenarioId === MIRROR_SCENARIO && game.result?.mirror) found.push({ at: timeOf(runs.find((run) => run.refId === game.id)), mirror: game.result.mirror });
  for (const run of runs) {
    const mirror = run.setup?.mirror;
    const own = run.setup?.own;
    if (run.scenarioId === MIRROR_SCENARIO && mirror && own !== undefined) found.push({ at: timeOf(run), mirror: { villain: mirror.villain, log: [mirror.log[own] ?? []] } });
  }
  return found.sort((a, b) => b.at - a.at).map((one) => one.mirror);
}
