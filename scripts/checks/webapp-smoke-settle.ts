// What the web app smoke waits for after it switches the network off (webapp-smoke.ts, docs/architecture.md, Web app, Check). In WebKit the Cache API is served by the network process, which Playwright's offline
// switch acts on, and for a moment after the switch the worker's read of a kept file (or its `respondWith`) has failed that worked half a second later. A check that asserted on a worker answer in that moment failed
// about one run in four. So the smoke waits for a real signal first: the worker answers a kept shell file (the manifest, never the file a check tests) from its cache. This is not a retry of an assertion: the
// assertion runs once, after the signal. The report says how long it took and how many attempts failed, so each run shows whether the window exists. With `--diagnose-worker` each failed attempt is printed with the
// worker's own steps for it (the match, the body read, `respondWith`).
import type { BrowserContext, Page } from "playwright";

import { MANIFEST_FILE } from "../webapp/site.ts";
import { listen, stepsSeen, summarize, type Attempt } from "./webapp-smoke-diagnose.ts";

/** The query a settle request carries: a failed one is no failure of the page (webapp-smoke.ts, `requestfailed`). */
export const SETTLE_PARAM = "settle";
export const SETTLE_GAP_MS = 100;
export const SETTLE_LIMIT_MS = 5000;

/** What a check that goes offline reads of the run. */
export type SettleRun = { page: Page; context: BrowserContext; base: string; log: { notice: (message: string) => void }; diagnose: boolean };

/** How the wait went: the attempts in the order they were made (the last is the one that answered, when the wait succeeded). */
export type SettleReport = { ms: number; attempts: Attempt[]; answered: boolean };

/** Whether an attempt is the worker's answer from its cache: a 200 with a body. */
export const answers = (attempt: Attempt): boolean => attempt.ok && attempt.status === 200 && (attempt.bytes ?? 0) > 0;

/** One line for a check's detail: how long the wait took and how many attempts failed (and the slowest answer, since the worker may have waited for its own reads). Pure. */
export function formatSettle(report: SettleReport): string {
  const failed = report.attempts.filter((attempt) => !attempt.ok || !answers(attempt)).length;
  const slowest = Math.max(0, ...report.attempts.map((attempt) => attempt.ms));
  return `settled in ${report.ms} ms, ${failed} of ${report.attempts.length} attempts failed, slowest ${slowest} ms`;
}

/** The message of a wait that never got its answer. Pure. */
export function settleFailure(report: SettleReport, file: string): string {
  const errors = [...new Set(report.attempts.map((attempt) => attempt.error ?? `status ${attempt.status}, ${attempt.bytes} bytes`))].join(" | ");
  return `the worker did not answer ${file} from its cache within ${SETTLE_LIMIT_MS / 1000} s after the network went off: ${report.attempts.length} attempts, all failed (${errors})`;
}

// Runs in the page: fetches the file every `gap` ms until it answers or `limit` ms have passed.
async function pollInPage(args: { url: string; gap: number; limit: number }): Promise<Attempt[]> {
  const out: Attempt[] = [];
  const begun = Date.now();
  for (let i = 0; ; i += 1) {
    const start = Date.now();
    try {
      const response = await fetch(args.url);
      const bytes = (await response.arrayBuffer()).byteLength;
      out.push({ i, start, ms: Date.now() - start, ok: true, status: response.status, bytes });
      if (response.status === 200 && bytes > 0) return out;
    } catch (error) {
      const found = error as { name?: string; message?: string };
      out.push({ i, start, ms: Date.now() - start, ok: false, error: `${found.name ?? "Error"}: ${(found.message ?? String(error)).slice(0, 80)}` });
    }
    if (Date.now() - begun >= args.limit) return out;
    await new Promise((resolve) => setTimeout(resolve, args.gap));
  }
}

/** Waits until the worker answers a kept shell file, with the network already off. Returns the report line; throws with its own message when the worker never answers. */
export async function settleOffline(run: SettleRun, what: string): Promise<string> {
  const { page, base, log } = run;
  const file = `/${MANIFEST_FILE}`;
  if (run.diagnose) await listen(page);
  const begun = Date.now();
  const attempts = await page.evaluate(pollInPage, { url: `${base}${file}?${SETTLE_PARAM}=1`, gap: SETTLE_GAP_MS, limit: SETTLE_LIMIT_MS });
  const last = attempts[attempts.length - 1];
  const report: SettleReport = { ms: Date.now() - begun, attempts, answered: last !== undefined && answers(last) };
  const line = `${what}: ${formatSettle(report)}`;
  log.notice(`settle ${line}`);
  if (run.diagnose && attempts.some((attempt) => !answers(attempt))) {
    for (const traced of summarize([{ label: `settle (${what})`, offlineAt: begun, attempts: attempts.filter((attempt) => !answers(attempt)) }], await stepsSeen(page))) log.notice(`diagnose: ${traced}`);
  }
  if (!report.answered) throw new Error(`${settleFailure(report, file)}\n  ${line}`);
  return line;
}

/** Switches the network off and waits for the worker to answer from its cache (the report line). Every check that asserts at once on a worker answer goes offline through this. */
export async function goOffline(run: SettleRun, what: string): Promise<string> {
  await run.context.setOffline(true);
  return settleOffline(run, what);
}
