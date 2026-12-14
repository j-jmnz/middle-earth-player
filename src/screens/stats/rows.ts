// The game rows of the reports waiting on this device (docs/plans/anonymous-statistics.md, What a game row holds): the run's columns and its feats from user.db go through the shared builder (stats/game-row.ts, which the
// account server uses for an online save too, so a run gives the same row on either path), the run's random report key through the shared hash (stats/run-hash.ts), and the row through the server's own check (stats/report-schema.ts)
// so a row the server would refuse is never sent. A run that gives no row (back-filled, no setup, an id the lists lack) is dropped from the queue; one whose play facts are not worked out yet waits.
import { buildRow, featsByRun, type RunFields } from "../../../stats/game-row.ts";
import { readRow } from "../../../stats/report-schema.ts";
import { runHash, type Sha256 } from "../../../stats/run-hash.ts";
import { REPORT_SETTLE_MS } from "./timing";

type Source = {
  id: string;
  reportKey: string | null;
  kind: string;
  scenarioId: string;
  result: string;
  lossCause: string | null;
  heroes: unknown;
  rounds: number | null;
  threats: unknown;
  score: number | null;
  endedAt: number | null;
  activeMs: number | null;
  engineVersion: number | null;
  backfilled: boolean;
  setup: unknown;
  play: unknown;
};

export type BuiltReports = {
  /** The rows to send, with the run each belongs to. */
  rows: { runId: string; row: Record<string, unknown> }[];
  /** Runs whose report will never be a row. */
  never: string[];
  /** Runs that wait for their play facts. */
  later: string[];
};

/** Whether a run's facts are worked out or it is old enough to go without them. */
const settled = (run: Source, now: number): boolean => run.play != null || run.endedAt == null || now - run.endedAt >= REPORT_SETTLE_MS;

export async function buildReports(ids: readonly string[], runs: readonly Source[], feats: readonly { id: string; runId: string | null }[], now: number, sha256?: Sha256): Promise<BuiltReports> {
  const byId = new Map(runs.map((run) => [run.id, run]));
  const earned = featsByRun(feats.map((feat) => [feat.id, feat.runId] as const));
  const out: BuiltReports = { rows: [], never: [], later: [] };
  for (const id of ids) {
    const run = byId.get(id);
    if (!run) {
      out.never.push(id);
      continue;
    }
    if (!settled(run, now)) {
      out.later.push(id);
      continue;
    }
    const built = buildRow(run satisfies RunFields, earned.get(id) ?? []);
    const row = built ? readRow({ run: await runHash(built.key, sha256), ...built.row }, now) : null;
    if (row) out.rows.push({ runId: id, row });
    else out.never.push(id);
  }
  return out;
}
