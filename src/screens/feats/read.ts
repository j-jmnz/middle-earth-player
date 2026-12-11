// What the Feats screen and the end-of-game group read from the stores: the feats earned (rows of user.db `feats`), the games that earned them, and how far each feat ahead is. Progress is derived by the judge
// over the runs and the campaign logs and never stored. The judgement is cached on what it depends on (the runs, each with the content of its facts and setup, the logs' parts the judge reads and
// the card data's version), one entry: a read that finds the same device returns the same judgement, and a new run, an Undo, a restore or a log change gives a new key. Read on focus, never in a render.
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { FEATS, type Feat } from "../../campaign/feats/catalogue";
import { judge, type CampaignSave, type Judgement, type PrintedLists, type Progress } from "../../campaign/feats/judge";
import type { HeroReader } from "../../campaign/feats/run-checks";
import type { RunRecord } from "../../campaign/runs";
import { CATALOG_VERSION } from "../../catalog/version";
import { heroOfCatalog, judgeSaves, listFeats, listPrinted, printedLists, type PendingRun } from "../data/feat-store";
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
  // The printed achievements the device holds (earned or ticked, in any save), by id, and the scenarios the player has reached: one with a run on the device or won in a campaign log.
  printedDone: ReadonlySet<string>;
  // When each of them was written (the tick's time, or the game's that earned it).
  printedAt: ReadonlyMap<string, number>;
  reached: ReadonlySet<string>;
};

export const NO_FEATS: FeatsData = { order: [], earned: new Map(), progress: new Map(), runs: new Map(), printedDone: new Set(), printedAt: new Map(), reached: new Set() };

type Entry = { key: string; judgement: Judgement };
let last: Entry | null = null;

// A short fingerprint of a stored JSON column (FNV-1a over its text, with the length): a run's facts or setup that changed gives another one, so a replayed game with the same run id never reads an old judgement.
function fingerprint(value: unknown): string {
  if (value == null) return "-";
  const text = JSON.stringify(value);
  let hash = 0x811c9dc5;
  for (let at = 0; at < text.length; at++) hash = Math.imul(hash ^ text.charCodeAt(at), 0x01000193);
  return `${(hash >>> 0).toString(36)}.${text.length}`;
}

/** What a judgement depends on, as one string: the runs (their id, result and the content of the facts and setup a feat reads), the parts of each log the judge reads, the printed achievements held and the card data's version. */
export function judgementKey(runs: readonly RunRecord[], saves: readonly CampaignSave[], printed?: PrintedLists): string {
  const runPart = runs.map((run) => `${run.id}${run.result}${fingerprint(run.play)}${fingerprint(run.setup)}`).join(",");
  const savePart = saves.map((save) => `${save.saveId}:${save.log.completed.join("+")}:${JSON.stringify(save.log.fallenHeroesBySeat)}`).join(";");
  const printedPart = printed ? [...printed.earned].sort().join(",") : "";
  return `${CATALOG_VERSION}|${runPart}|${savePart}|${printedPart}`;
}

/** The judge's reading of the device, from the cache while nothing it depends on has changed. */
export function judgeDevice(runs: readonly RunRecord[], saves: readonly CampaignSave[], hero: HeroReader, printed?: PrintedLists): Judgement {
  const key = judgementKey(runs, saves, printed);
  if (last?.key === key) return last.judgement;
  const judgement = judge(FEATS, { runs, saves, hero, ...(printed ? { printed } : {}) });
  last = { key, judgement };
  return judgement;
}

/** Drops the cached judgement (a test starts clean). */
export function forgetJudgement(): void {
  last = null;
}

/** What the Feats screen shows, read from the two databases. */
export function readFeats<TCat, TRun>(catalog: BaseSQLiteDatabase<"sync", TCat>, user: UserDb<TRun>): FeatsData {
  // The runs first: reading them writes the runs and the feats still queued, so the rows read after are the earned ones.
  const runs = listRuns(user);
  const rows = listFeats(user);
  const saves = knownSaves(user);
  const printed = printedLists(user);
  const printedRows = listPrinted(user);
  const judgement = judgeDevice(runs, judgeSaves(saves), heroOfCatalog(catalog, runs.flatMap((run) => run.heroes.flat())), printed);
  return {
    order: rows.map((row) => row.id),
    earned: new Map(rows.map((row) => [row.id, { earnedAt: row.earnedAt, runId: row.runId }])),
    progress: judgement.progress,
    runs: new Map(runs.map((run) => [run.id, run])),
    printedDone: new Set(printedRows.map((row) => row.id)),
    printedAt: new Map(printedRows.map((row) => [row.id, row.earnedAt])),
    reached: new Set([...runs.map((run) => run.scenarioId), ...saves.flatMap((save) => save.log.completed)]),
  };
}

export type Moved = { feat: Feat; progress: Progress };

/**
 * The counted feats the game of `runId` moved and has not earned: the judge's progress with the run and without it. The run is in the database (a loss) or is the one the screen will write (`pending`, a win's);
 * a run that is neither moved nothing. It reads the databases, so a screen calls it from an effect when the game's facts have landed.
 */
export function readMoved<TCat, TRun>(catalog: BaseSQLiteDatabase<"sync", TCat>, user: UserDb<TRun>, runId: string, pending: PendingRun | null): Moved[] {
  const written = listRuns(user);
  const withRun = written.some((run) => run.id === runId) || pending == null ? written : [...written, pending.run];
  if (!withRun.some((run) => run.id === runId)) return [];
  const saves = judgeSaves(knownSaves(user), pending);
  const hero = heroOfCatalog(catalog, withRun.flatMap((run) => run.heroes.flat()));
  const printed = printedLists(user);
  const after = judgeDevice(withRun, saves, hero, printed);
  const before = judge(FEATS, { runs: withRun.filter((run) => run.id !== runId), saves, hero, printed });
  return FEATS.flatMap((feat) => {
    const now = after.progress.get(feat.id);
    const was = before.progress.get(feat.id);
    return isCounted(now) && was != null && now.have > was.have && now.have < now.need ? [{ feat, progress: now }] : [];
  });
}
