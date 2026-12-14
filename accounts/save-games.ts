// The games of an online save (docs/architecture.md, Accounts, The online save; docs/plans/anonymous-statistics.md, What a game row holds). After `PUT /save` has stored the file and answered, the account server
// reads the `runs` table of the same bytes and the ids and run ids of the `feats` table (the earned feats and the printed achievements), builds a game row for each finished game and hands the rows to the
// stats Worker's `Ingest` through the `STATS` service binding. It reads no other table and no other column of those two. The row's key is the SHA-256 of the run's id (stats/run-hash.ts): no account id, session,
// address or time of upload goes with it, and the server keeps nothing of what it read. A run that was back-filled, or has no `setup`, gives no row. The work runs after the answer (`Call.after`), catches every
// failure and logs nothing: an upload is never changed, slowed or failed by it.
import type { Env } from "./env.ts";
import { MAX_STATS_ROWS } from "./limits.ts";
import { Database, type Value } from "./sqlite-read.ts";
import { DIFFICULTIES, ENEMY_NAMES, FEAT_IDS, MODE_CARDS } from "../stats/ids.generated.ts";
import { lossCauseOf } from "../stats/loss-cause.ts";
import { MAX_BATCH, MAX_ENEMY_COUNT, MAX_ENEMY_KINDS, MAX_HEROES_DESTROYED, MAX_MINUTES, MINUTES_STEP } from "../stats/limits.ts";
import { runHash } from "../stats/run-hash.ts";

/** The columns of `runs` that are read, and the only ones. */
export const RUN_COLUMNS = ["id", "kind", "scenario_id", "result", "loss_cause", "heroes", "rounds", "threats", "score", "ended_at", "active_ms", "engine_version", "backfilled", "setup", "play"] as const;
/** The columns of `feats` that are read, and the only ones: a feat's id and the run that earned it. */
export const FEAT_COLUMNS = ["id", "run_id"] as const;

const PRINTED_PREFIX = "printed:";
const MINUTE = 60_000;

const isCount = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 0;
const isList = (value: unknown): value is unknown[] => Array.isArray(value);

function json(value: Value): unknown {
  if (typeof value !== "string") return null;
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return null;
  }
}

/** The feat or printed achievement a `feats` row's id names: a printed achievement's key is `printed:<id>`, with `@<save id>` after it when the achievement belongs to one campaign, and the save id never leaves. */
function featOf(id: string): string {
  if (!id.startsWith(PRINTED_PREFIX)) return id;
  const rest = id.slice(PRINTED_PREFIX.length);
  const at = rest.indexOf("@");
  return at < 0 ? rest : rest.slice(0, at);
}

interface Setup {
  difficulty: string;
  modeCard: string | null;
  prebuilt: (boolean | null)[];
}

function setupOf(value: unknown): Setup | null {
  if (typeof value !== "object" || value === null) return null;
  const { difficulty, modeCard, seats } = value as Record<string, unknown>;
  if (typeof difficulty !== "string" || !(DIFFICULTIES as readonly string[]).includes(difficulty)) return null;
  if (modeCard !== null && !(typeof modeCard === "string" && (MODE_CARDS as readonly string[]).includes(modeCard))) return null;
  if (!isList(seats)) return null;
  const prebuilt: (boolean | null)[] = [];
  for (const seat of seats) {
    const flag = typeof seat === "object" && seat !== null ? (seat as Record<string, unknown>)["prebuilt"] : undefined;
    if (flag !== null && typeof flag !== "boolean") return null;
    prebuilt.push(flag);
  }
  return { difficulty, modeCard, prebuilt };
}

/** The two figures of a run's `play` facts a row keeps: how many heroes the game destroyed, and how many times each enemy did, by printed name from the app's own list. Both are absent for a run with no readable facts. */
function playOf(value: unknown): { heroesDestroyed?: number; enemiesDestroyed?: Record<string, number> } {
  if (typeof value !== "object" || value === null) return {};
  const { version, heroesDestroyed, destroyedAt } = value as Record<string, unknown>;
  if (version !== 1 && version !== 2 && version !== 3) return {};
  if (!isCount(heroesDestroyed)) return {};
  const out: { heroesDestroyed?: number; enemiesDestroyed?: Record<string, number> } = {};
  if (heroesDestroyed <= MAX_HEROES_DESTROYED) out.heroesDestroyed = heroesDestroyed;
  if (typeof destroyedAt === "object" && destroyedAt !== null && !isList(destroyedAt)) {
    const counts: Record<string, number> = {};
    for (const [name, rounds] of Object.entries(destroyedAt)) {
      if (ENEMY_NAMES.has(name) && isList(rounds) && rounds.length > 0) counts[name] = Math.min(rounds.length, MAX_ENEMY_COUNT);
    }
    if (Object.keys(counts).length <= MAX_ENEMY_KINDS) out.enemiesDestroyed = counts;
  }
  return out;
}

interface Built {
  endedAt: number;
  id: string;
  row: Record<string, unknown>;
}

/** The game row of one `runs` row (id not yet hashed), or null for a run that was back-filled, has no `setup`, or lacks a field a row needs. */
function rowOf(values: Value[], feats: ReadonlyMap<string, string[]>): Built | null {
  const [id, kind, scenarioId, result, lossCause, heroes, rounds, threats, score, endedAt, activeMs, engineVersion, backfilled, setupValue, playValue] = values;
  if (typeof id !== "string" || backfilled !== 0) return null;
  const setup = setupOf(json(setupValue ?? null));
  if (!setup) return null;
  if ((kind !== "campaign" && kind !== "standalone") || typeof scenarioId !== "string" || (result !== "won" && result !== "lost")) return null;
  const seats = json(heroes ?? null);
  const ends = json(threats ?? null);
  if (!isList(seats) || !isList(ends) || !isCount(rounds) || typeof endedAt !== "number" || !Number.isFinite(endedAt)) return null;
  const minutes = typeof activeMs === "number" ? Math.round(activeMs / MINUTE / MINUTES_STEP) * MINUTES_STEP : null;
  return {
    id,
    endedAt,
    row: {
      scenarioId,
      kind,
      difficulty: setup.difficulty,
      modeCard: setup.modeCard,
      heroes: seats,
      prebuilt: setup.prebuilt,
      result,
      lossCause: typeof lossCause === "string" && lossCause !== "" ? lossCauseOf(lossCause) : null,
      rounds,
      score: typeof score === "number" ? score : null,
      threats: ends,
      minutes: minutes !== null && minutes >= 0 && minutes <= MAX_MINUTES ? minutes : null,
      day: new Date(endedAt).toISOString().slice(0, 10),
      engineVersion: typeof engineVersion === "number" ? engineVersion : null,
      ...playOf(json(playValue ?? null)),
      feats: feats.get(id) ?? [],
    },
  };
}

/** The feats each run earned: the feat ids of the app's own lists (a campaign log's feat, which no game earns, and any other id is left out), once each. */
function featsOf(database: Database): Map<string, string[]> {
  const byRun = new Map<string, string[]>();
  database.read("feats", FEAT_COLUMNS, ([id, runId]) => {
    if (typeof id !== "string" || typeof runId !== "string") return;
    const feat = featOf(id);
    if (!FEAT_IDS.has(feat)) return;
    const list = byRun.get(runId) ?? [];
    if (!list.includes(feat)) list.push(feat);
    byRun.set(runId, list);
  });
  return byRun;
}

/** The rows of the finished games of a backup file, newest first, at most `MAX_STATS_ROWS`, each keyed by the hash of its run's id. A file with no `runs` table gives none; a file that cannot be read throws. */
export async function gameRows(bytes: Uint8Array): Promise<Record<string, unknown>[]> {
  const database = new Database(bytes);
  const feats = featsOf(database);
  const built: Built[] = [];
  database.read("runs", RUN_COLUMNS, (values) => {
    const one = rowOf(values, feats);
    if (one) built.push(one);
  });
  built.sort((a, b) => b.endedAt - a.endedAt);
  return Promise.all(built.slice(0, MAX_STATS_ROWS).map(async ({ id, row }) => ({ run: await runHash(id), ...row })));
}

/**
 * Hands the games of the file just stored to the stats Worker, `MAX_BATCH` rows a call. Nothing here may reach the upload's answer: with no `STATS` binding nothing is read, and any failure (a file that does not
 * read, a call that throws) ends the work quietly. The cause is not logged: it could name an account's file.
 */
export async function shareGames(env: Env, bytes: Uint8Array): Promise<void> {
  const stats = env.STATS;
  if (!stats) return;
  // A turn of the event loop first, so the answer is sent before the file is read: the read is CPU work, and the microtasks of this call would run before the runtime sends it.
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
  let rows: Record<string, unknown>[];
  try {
    rows = await gameRows(bytes);
  } catch {
    return;
  }
  for (let at = 0; at < rows.length; at += MAX_BATCH) {
    try {
      await stats.ingest(rows.slice(at, at + MAX_BATCH));
    } catch {
      // The next batch is tried: a call that failed leaves the rest of the file's games to this call.
    }
  }
}
