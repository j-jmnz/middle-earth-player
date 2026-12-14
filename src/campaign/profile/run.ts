// The run a profile figure reads: the narrow columns of a run row (docs/plans/anonymous-statistics.md, 1. The profile) and its `setup` and
// `play` JSON read once, so every figure of the fold shares one parse. A column that is null or does not read is null here, and the figures it
// would feed leave the run out. Pure.
import type { RunRecord } from "../runs.ts";
import { readPlayFacts, type PlayFacts } from "../run-facts/play-facts.ts";
import { readRunSetup, type RunSetup } from "../run-facts/run-setup.ts";

/** The columns the fold reads. `setup` and `play` are the stored JSON as it comes out of the table, read by `readRun`. */
export type ProfileRun = Pick<RunRecord, "id" | "scenarioId" | "result" | "seatCount" | "heroes" | "rounds" | "score" | "startedAt" | "endedAt" | "activeMs" | "lossCause" | "threats"> & { setup: unknown; play: unknown };

export type ReadRun = { run: ProfileRun; setup: RunSetup | null; play: PlayFacts | null };

export const readRun = (run: ProfileRun): ReadRun => ({ run, setup: readRunSetup(run.setup ?? null), play: readPlayFacts(run.play ?? null) });

export const finite = (value: number | null | undefined): value is number => typeof value === "number" && Number.isFinite(value);

/** When the game ended (else when it started), or null for a run with no time. */
export const whenOf = (run: Pick<ProfileRun, "startedAt" | "endedAt">): number | null => (finite(run.endedAt) ? run.endedAt : finite(run.startedAt) ? run.startedAt : null);

export type Count = { games: number; wins: number };
export const bump = <K>(map: Map<K, Count>, key: K, won: boolean): void => {
  const count = map.get(key) ?? { games: 0, wins: 0 };
  map.set(key, { games: count.games + 1, wins: count.wins + (won ? 1 : 0) });
};
