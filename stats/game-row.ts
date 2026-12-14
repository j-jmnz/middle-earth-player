// The game row of one finished run (docs/plans/anonymous-statistics.md, What a game row holds), built from the run's own fields. The account server builds the rows of an online save with it (accounts/save-games.ts,
// from the columns it reads) and the app builds the rows of a signed-out player's finished games with it (src/screens/stats/rows.ts, from `user.db`), so the same run gives the same row on either path. The
// input is what a `runs` row holds once its JSON columns are parsed; nothing here reads a database. This file imports no Worker module and nothing from src/: `src/` may import it.
import { DIFFICULTIES, ENEMY_NAMES, FEAT_IDS, MODE_CARDS } from "./ids.generated.ts";
import { dayOf } from "./period.ts";
import { lossCauseOf } from "./loss-cause.ts";
import { MAX_ENEMY_COUNT, MAX_ENEMY_KINDS, MAX_HEROES_DESTROYED, MAX_MINUTES, MINUTES_STEP } from "./limits.ts";

const PRINTED_PREFIX = "printed:";
const MINUTE = 60_000;
/** A report key: 32 lowercase hex characters (src/screens/data/report-key.ts). */
const REPORT_KEY = /^[0-9a-f]{32}$/;

const isCount = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 0;
const isList = (value: unknown): value is unknown[] => Array.isArray(value);

/** The fields of a `runs` row a game row reads, the JSON ones parsed. Any field may be of the wrong kind: a row is built only when each one reads. */
export interface RunFields {
  id: unknown;
  /** The run's random report key (user.db `runs.report_key`): a save from an older app has none. */
  reportKey: unknown;
  kind: unknown;
  scenarioId: unknown;
  result: unknown;
  lossCause: unknown;
  heroes: unknown;
  rounds: unknown;
  threats: unknown;
  score: unknown;
  endedAt: unknown;
  activeMs: unknown;
  engineVersion: unknown;
  backfilled: boolean;
  setup: unknown;
  play: unknown;
}

/** The feat or printed achievement a `feats` row's id names: a printed achievement's key is `printed:<id>`, with `@<save id>` after it when the achievement belongs to one campaign, and the save id never leaves. */
export function featOf(id: string): string {
  if (!id.startsWith(PRINTED_PREFIX)) return id;
  const rest = id.slice(PRINTED_PREFIX.length);
  const at = rest.indexOf("@");
  return at < 0 ? rest : rest.slice(0, at);
}

/** Adds the feat a `feats` row names (id, run id) to `byRun`: only the ids of the app's own lists (a campaign log's feat, which no game earns, and any other id is left out), once for each run. */
export function addFeat(byRun: Map<string, string[]>, id: unknown, runId: unknown): void {
  if (typeof id !== "string" || typeof runId !== "string") return;
  const feat = featOf(id);
  if (!FEAT_IDS.has(feat)) return;
  const list = byRun.get(runId) ?? [];
  if (!list.includes(feat)) list.push(feat);
  byRun.set(runId, list);
}

/** The feats each run earned, from the `feats` rows (id, run id) in any order. */
export function featsByRun(rows: Iterable<readonly [unknown, unknown]>): Map<string, string[]> {
  const byRun = new Map<string, string[]>();
  for (const [id, runId] of rows) addFeat(byRun, id, runId);
  return byRun;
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

export interface BuiltRow {
  endedAt: number;
  /** The run's random report key, not yet hashed. */
  key: string;
  /** The row without its `run` key: the caller hashes the key (stats/run-hash.ts) and puts the hash first. */
  row: Record<string, unknown>;
}

/** The game row of a run (key not yet hashed), or null for a run that was back-filled, has no `setup` or no report key, or lacks a field a row needs. `feats` are the ids `featsByRun` gave for the run. */
export function buildRow(run: RunFields, feats: readonly string[]): BuiltRow | null {
  const { id, reportKey, kind, scenarioId, result, lossCause, heroes, rounds, threats, score, endedAt, activeMs, engineVersion } = run;
  if (typeof id !== "string" || typeof reportKey !== "string" || !REPORT_KEY.test(reportKey) || run.backfilled) return null;
  const setup = setupOf(run.setup);
  if (!setup) return null;
  if ((kind !== "campaign" && kind !== "standalone") || typeof scenarioId !== "string" || (result !== "won" && result !== "lost")) return null;
  if (!isList(heroes) || !isList(threats) || !isCount(rounds) || typeof endedAt !== "number" || !Number.isFinite(endedAt)) return null;
  const minutes = typeof activeMs === "number" ? Math.round(activeMs / MINUTE / MINUTES_STEP) * MINUTES_STEP : null;
  return {
    key: reportKey,
    endedAt,
    row: {
      scenarioId,
      kind,
      difficulty: setup.difficulty,
      modeCard: setup.modeCard,
      heroes,
      prebuilt: setup.prebuilt,
      result,
      lossCause: typeof lossCause === "string" && lossCause !== "" ? lossCauseOf(lossCause) : null,
      rounds,
      score: typeof score === "number" ? score : null,
      threats,
      minutes: minutes !== null && minutes >= 0 && minutes <= MAX_MINUTES ? minutes : null,
      day: dayOf(endedAt),
      engineVersion: typeof engineVersion === "number" ? engineVersion : null,
      ...playOf(run.play),
      feats: [...feats],
    },
  };
}
