// What the Feats screen and the end-of-game group read from the stores: the feats earned (rows of user.db `feats`), the games that earned them, and how far each feat ahead is. Progress is derived by the judge
// over the runs and the campaign logs and never stored. The judgement is cached on what it depends on (the runs, each with whether its facts and setup are there, the logs' parts the judge reads and
// the card data's version), one entry: a read that finds the same device returns the same judgement, and a new run, an Undo, a restore or a log change gives a new key. Read on focus, never in a render.
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { FEATS, type Feat } from "../../campaign/feats/catalogue";
import { judge, type Judgement, type Progress } from "../../campaign/feats/judge";
import type { HeroReader } from "../../campaign/feats/run-checks";
import type { RunRecord } from "../../campaign/runs";
import { CATALOG_VERSION } from "../../catalog/version";
import { heroOfCatalog, listFeats } from "../data/feat-store";
import { knownSaves, listRuns } from "../data/run-store";
import { isCounted } from "./words";

type UserDb<TRun> = BaseSQLiteDatabase<"sync", TRun>;

export type FeatsData = {
  // The ids earned, in the order earned, and the row of each.
  order: readonly string[];
  earned: ReadonlyMap<string, { earnedAt: number; runId: string | null }>;
  // How far every feat of the catalogue is.
  progress: ReadonlyMap<string, Progress>;
  // The runs by id: the games that earned the feats shown, and the runs the sheet reads.
  runs: ReadonlyMap<string, RunRecord>;
  nightmareWon: boolean;
};

export const NO_FEATS: FeatsData = { order: [], earned: new Map(), progress: new Map(), runs: new Map(), nightmareWon: false };

type Entry = { key: string; judgement: Judgement };
let last: Entry | null = null;

/** What a judgement depends on, as one string: the runs (their id, and whether the facts and the setup a feat reads are there), the parts of each log the judge reads, and the card data's version. */
export function judgementKey(runs: readonly RunRecord[], saves: ReturnType<typeof knownSaves>): string {
  const runPart = runs.map((run) => `${run.id}${run.play ? "p" : "-"}${run.setup ? "s" : "-"}`).join(",");
  const savePart = saves.map((save) => `${save.id}:${save.log.completed.join("+")}:${JSON.stringify(save.log.fallenHeroesBySeat)}`).join(";");
  return `${CATALOG_VERSION}|${runPart}|${savePart}`;
}

/** The judge's reading of the device, from the cache while nothing it depends on has changed. */
export function judgeDevice(runs: readonly RunRecord[], saves: ReturnType<typeof knownSaves>, hero: HeroReader): Judgement {
  const key = judgementKey(runs, saves);
  if (last?.key === key) return last.judgement;
  const judgement = judge(FEATS, { runs, saves: saves.map(({ id, campaignId, log }) => ({ saveId: id, campaignId, log })), hero });
  last = { key, judgement };
  return judgement;
}

/** Drops the cached judgement (a test starts clean). */
export function forgetJudgement(): void {
  last = null;
}

/** What the Feats screen shows, read from the two databases. */
export function readFeats<TCat, TRun>(catalog: BaseSQLiteDatabase<"sync", TCat>, user: UserDb<TRun>): FeatsData {
  const rows = listFeats(user);
  const runs = listRuns(user);
  const judgement = judgeDevice(runs, knownSaves(user), heroOfCatalog(catalog, runs.flatMap((run) => run.heroes.flat())));
  return {
    order: rows.map((row) => row.id),
    earned: new Map(rows.map((row) => [row.id, { earnedAt: row.earnedAt, runId: row.runId }])),
    progress: judgement.progress,
    runs: new Map(runs.map((run) => [run.id, run])),
    nightmareWon: runs.some((run) => run.result === "won" && run.setup?.difficulty === "Nightmare"),
  };
}

export type Moved = { feat: Feat; progress: Progress };

/**
 * The counted feats the game of `runId` moved and has not earned: the judge's progress with the run and without it. The run is in the database (a loss) or is the one the screen will write (`pending`, a win's);
 * a run that is neither moved nothing. It reads the databases, so a screen calls it from an effect when the game's facts have landed.
 */
export function readMoved<TCat, TRun>(catalog: BaseSQLiteDatabase<"sync", TCat>, user: UserDb<TRun>, runId: string, pending: RunRecord | null): Moved[] {
  const written = listRuns(user);
  const withRun = written.some((run) => run.id === runId) || pending == null ? written : [...written, pending];
  if (!withRun.some((run) => run.id === runId)) return [];
  const saves = knownSaves(user);
  const hero = heroOfCatalog(catalog, withRun.flatMap((run) => run.heroes.flat()));
  const after = judgeDevice(withRun, saves, hero);
  const before = judge(FEATS, { runs: withRun.filter((run) => run.id !== runId), saves: saves.map(({ id, campaignId, log }) => ({ saveId: id, campaignId, log })), hero });
  return FEATS.flatMap((feat) => {
    const now = after.progress.get(feat.id);
    const was = before.progress.get(feat.id);
    return isCounted(now) && was != null && now.have > was.have && now.have < now.need ? [{ feat, progress: now }] : [];
  });
}
