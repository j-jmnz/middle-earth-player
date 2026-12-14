// `POST /report`: a batch of game rows from a signed-out device that chose to share its games (docs/plans/anonymous-statistics.md, Decisions). `{ rows: [GameRow, ...] }`, at most MAX_BATCH rows. Every row
// passes the check of report-schema.ts and is stored unverified: nothing here proves the device played the game. The answer counts what was stored. Nothing about the request is kept.
import type { Env } from "./env.ts";
import { fail, json, readJson } from "./http.ts";
import { ingestRows } from "./ingest.ts";
import { MAX_BATCH, MAX_REPORT_BYTES } from "./limits.ts";

export async function postReport(env: Env, request: Request, now: number): Promise<Response> {
  const body = await readJson(request, MAX_REPORT_BYTES);
  if (body === "too_large") return fail(413, "too_large", `A report is at most ${MAX_REPORT_BYTES} bytes`);
  const rows = typeof body === "object" && body !== null && !Array.isArray(body) ? (body as Record<string, unknown>)["rows"] : undefined;
  if (!Array.isArray(rows)) return fail(400, "bad_request", "Send { rows: [game row, ...] }");
  if (rows.length > MAX_BATCH) return fail(413, "too_large", `A report holds at most ${MAX_BATCH} rows`);
  const outcome = await ingestRows(env, rows, false, now);
  // A batch with nothing valid is a bad request, so the app does not queue a row again that will never pass.
  if (rows.length > 0 && outcome.rejected === rows.length) return fail(400, "bad_request", "No row passed the check");
  return json(outcome);
}
