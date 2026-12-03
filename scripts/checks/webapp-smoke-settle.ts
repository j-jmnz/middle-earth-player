// What the web app smoke does after it switches the network off (webapp-smoke.ts, docs/architecture.md, Web app, Check). WebKit serves the Cache API from the network process, which Playwright's offline switch
// acts on, so the first requests after the switch can meet a failing read. The worker waits through that window (`RETRY_DELAYS_MS`, webapp/sw/fetch-handler.ts), so a kept shell file (the manifest, never the
// file a check tests) must be answered from its cache at once. The smoke asks for it once, and a request the worker rejects, or answers with anything but a 200 and a body, fails the check that went offline:
// it is a fault of the worker or of `respondWith`, and the message names the check, the attempt, the time and the error. With `--diagnose-worker` it adds the worker's own steps (the match, the body read,
// `respondWith`). The report line says how long the answer took. The assertions of the check run after this, once.
import type { BrowserContext, Page } from "playwright";

import { MANIFEST_FILE } from "../webapp/site.ts";
import { listen, stepsSeen, summarize, type Attempt } from "./webapp-smoke-diagnose.ts";

/** The query a settle request carries: the check that went offline reports its failure, so the page's own request failure is not reported a second time (webapp-smoke.ts, `requestfailed`). */
export const SETTLE_PARAM = "settle";
/** The longest the one settle request may take before the smoke gives up on it. */
export const SETTLE_LIMIT_MS = 5000;

/** What a check that goes offline reads of the run. */
export type SettleRun = { page: Page; context: BrowserContext; base: string; log: { notice: (message: string) => void }; diagnose: boolean };

/** How the wait went: the attempts in the order they were made. */
export type SettleReport = { ms: number; attempts: Attempt[]; answered: boolean };

/** Whether an attempt is the worker's answer from its cache: a 200 with a body. */
export const answers = (attempt: Attempt): boolean => attempt.ok && attempt.status === 200 && (attempt.bytes ?? 0) > 0;

/** One line for a check's detail: how long the answer took and how many attempts failed. Pure. */
export function formatSettle(report: SettleReport): string {
  const failed = report.attempts.filter((attempt) => !answers(attempt)).length;
  const slowest = Math.max(0, ...report.attempts.map((attempt) => attempt.ms));
  return `settled in ${report.ms} ms, ${failed} of ${report.attempts.length} attempts failed, slowest ${slowest} ms`;
}

/** The message of a settle attempt that was rejected or answered wrongly: the check, the attempt number, the time, the error. Pure. */
export function settleFailure(what: string, attempt: Attempt, file: string): string {
  const how = attempt.ok ? `answered ${attempt.status} with ${attempt.bytes} bytes` : `was rejected: ${attempt.error}`;
  return `${what}: the worker's answer for ${file} from its cache, with the network off, ${how} (settle attempt ${attempt.i + 1}, after ${attempt.ms} ms). A kept shell file must answer at once: this is a fault of the worker or of respondWith.`;
}

// Runs in the page: the one fetch, ended after `limit` ms.
async function askInPage(args: { url: string; limit: number }): Promise<Attempt> {
  const start = Date.now();
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), args.limit);
  try {
    const response = await fetch(args.url, { signal: stop.signal });
    const bytes = (await response.arrayBuffer()).byteLength;
    return { i: 0, start, ms: Date.now() - start, ok: true, status: response.status, bytes };
  } catch (error) {
    const found = error as { name?: string; message?: string };
    return { i: 0, start, ms: Date.now() - start, ok: false, error: `${found.name ?? "Error"}: ${(found.message ?? String(error)).slice(0, 80)}` };
  } finally {
    clearTimeout(timer);
  }
}

/** Asks the worker for a kept shell file with the network already off. Returns the report line; throws, with the worker's steps when diagnosing, when the request is rejected or answered wrongly. */
export async function settleOffline(run: SettleRun, what: string): Promise<string> {
  const { page, base, log } = run;
  const file = `/${MANIFEST_FILE}`;
  if (run.diagnose) await listen(page);
  const begun = Date.now();
  const attempt = await page.evaluate(askInPage, { url: `${base}${file}?${SETTLE_PARAM}=1`, limit: SETTLE_LIMIT_MS });
  const report: SettleReport = { ms: Date.now() - begun, attempts: [attempt], answered: answers(attempt) };
  const line = `${what}: ${formatSettle(report)}`;
  log.notice(`settle ${line}`);
  if (report.answered) return line;
  const steps = run.diagnose ? summarize([{ label: `settle (${what})`, offlineAt: begun, attempts: [attempt] }], await stepsSeen(page)) : [];
  for (const traced of steps) log.notice(`diagnose: ${traced}`);
  throw new Error([settleFailure(what, attempt, file), ...steps.map((traced) => `  ${traced}`)].join("\n"));
}

/** Switches the network off and asks the worker for a kept file (the report line). Every check that asserts at once on a worker answer goes offline through this. */
export async function goOffline(run: SettleRun, what: string): Promise<string> {
  await run.context.setOffline(true);
  return settleOffline(run, what);
}
