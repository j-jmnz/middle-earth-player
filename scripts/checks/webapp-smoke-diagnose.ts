// The web app smoke's diagnosis of a kept file's offline answer (`--diagnose-worker`; docs/architecture.md, Web app, Check). With the diagnostic worker installed (scripts/webapp/diagnostic-worker.ts) the page
// fetches kept files with the network off, 30 times 100 ms apart, in several ways (a plain fetch, `cache: "reload"`, a `Request`, a range) for a colour profile, a picture and a music loop, and in two windows: at
// once after the network goes off (three times) and three seconds later. Each failure is printed with the worker's own steps for it. It asserts nothing: it reports what each step did. The summary is pure and tested.
import type { Page } from "playwright";

import { FILES_CACHE } from "../../src/ui/web/offline-cache.ts";
import type { TraceStep } from "../webapp/diagnostic-worker-channel.ts";
import { TRACE_CHANNEL } from "../webapp/diagnostic-worker-channel.ts";

export type Mode = "plain" | "reload" | "request" | "range";
export type Attempt = { i: number; start: number; ms: number; ok: boolean; status?: number; bytes?: number; error?: string };
/** One battery of fetches: what it fetched and how, when the network went off before it, and each attempt. */
export type Battery = { label: string; offlineAt: number; attempts: Attempt[] };

const MAX_TRACED = 14;

/** The kind of a step's outcome: a status or a size is "ok"; "hit", "miss", "threw", "rejected", "answered" keep their word. */
function kindOf(outcome: string): string {
  const word = outcome.split(" ")[0] ?? "";
  return /^\d/.test(word) ? "ok" : word;
}

/** The steps that fall inside an attempt: from just before it began to a moment after it ended. */
export function stepsOf(attempt: Attempt, steps: readonly TraceStep[]): TraceStep[] {
  return steps.filter((step) => step.at >= attempt.start - 5 && step.at <= attempt.start + attempt.ms + 300);
}

const file = (url: string) => url.split("/").pop() ?? url;

/** The report: a line for each battery (failures, and when they came after the network went off), the worker's steps for the first failures, and a count of every kind of step. */
export function summarize(batteries: readonly Battery[], steps: readonly TraceStep[]): string[] {
  const lines: string[] = [];
  const traced: string[] = [];
  for (const battery of batteries) {
    const failed = battery.attempts.filter((attempt) => !attempt.ok);
    const wrong = battery.attempts.filter((attempt) => attempt.ok && attempt.status !== undefined && ![200, 206].includes(attempt.status));
    const when = failed.map((attempt) => `+${attempt.start - battery.offlineAt}ms (${attempt.ms}ms)`).slice(0, 8).join(", ");
    const errors = [...new Set(failed.map((attempt) => attempt.error))].join(" | ");
    lines.push(`${battery.label}: ${failed.length} of ${battery.attempts.length} failed${failed.length > 0 ? ` at ${when}: ${errors}` : ""}${wrong.length > 0 ? `; ${wrong.length} answered a status that is not 200 or 206` : ""}`);
    for (const attempt of failed) {
      if (traced.length >= MAX_TRACED) break;
      const own = stepsOf(attempt, steps);
      traced.push(`  ${battery.label} at +${attempt.start - battery.offlineAt}ms: ${own.length === 0 ? "the worker reported no step" : own.map((step) => `${step.at - attempt.start}ms ${step.op} ${file(step.url)} ${step.outcome} (${step.ms}ms)`).join("; ")}`);
    }
  }
  if (traced.length > 0) lines.push("the worker's steps for failures:", ...traced);
  const tally = new Map<string, number>();
  for (const step of steps) tally.set(`${step.op} ${kindOf(step.outcome)}`, (tally.get(`${step.op} ${kindOf(step.outcome)}`) ?? 0) + 1);
  lines.push(`worker steps seen: ${[...tally].sort().map(([name, count]) => `${name} ${count}`).join(", ") || "none"}; worker instances: ${[...new Set(steps.map((step) => step.instance))].join(", ") || "none"}`);
  return lines;
}

// Runs in the page: one battery of fetches, `gap` ms apart.
async function batteryInPage(args: { url: string; mode: Mode; count: number; gap: number }): Promise<Attempt[]> {
  const out: Attempt[] = [];
  for (let i = 0; i < args.count; i += 1) {
    const start = Date.now();
    try {
      const response =
        args.mode === "request" ? await fetch(new Request(args.url)) : await fetch(args.url, args.mode === "reload" ? { cache: "reload" } : args.mode === "range" ? { headers: { range: "bytes=0-9" } } : undefined);
      const bytes = (await response.arrayBuffer()).byteLength;
      out.push({ i, start, ms: Date.now() - start, ok: true, status: response.status, bytes });
    } catch (error) {
      const found = error as { name?: string; message?: string };
      out.push({ i, start, ms: Date.now() - start, ok: false, error: `${found.name ?? "Error"}: ${(found.message ?? String(error)).slice(0, 80)}` });
    }
    await new Promise((resolve) => setTimeout(resolve, args.gap));
  }
  return out;
}

type Mine = { __diagSteps?: TraceStep[]; __diagChannel?: BroadcastChannel };

export const listen = (page: Page): Promise<void> =>
  page.evaluate((name) => {
    const mine = window as unknown as Mine;
    mine.__diagChannel?.close();
    mine.__diagSteps = [];
    const channel = new BroadcastChannel(name);
    channel.onmessage = (event: MessageEvent<TraceStep>) => void mine.__diagSteps?.push(event.data);
    mine.__diagChannel = channel;
  }, TRACE_CHANNEL);

export const stepsSeen = (page: Page): Promise<TraceStep[]> => page.evaluate(() => (window as unknown as Mine).__diagSteps ?? []);

// Fetches a file online and waits until the cache holds all its bytes (the worker keeps it in the background after answering).
async function keep(page: Page, url: string): Promise<number> {
  const size = await page.evaluate(async (path) => (await (await fetch(path)).arrayBuffer()).byteLength, url);
  await page.waitForFunction(
    async ([name, path, bytes]) => {
      try {
        const hit = await (await caches.open(name as string)).match(path as string);
        return hit !== undefined && (await hit.blob()).size === bytes;
      } catch {
        return false;
      }
    },
    [FILES_CACHE, url, size],
    { timeout: 20_000 },
  );
  return size;
}

/** What the check reads of the run. */
export type DiagnoseRun = { page: Page; setOffline: (offline: boolean) => Promise<void>; files: readonly string[]; log: { notice: (message: string) => void } };

const BATTERY = { count: 30, gap: 100 };

/** Picks a colour profile, a picture and a music loop from the large files the build lists, whichever the export has. */
export function pickFiles(files: readonly string[]): { label: string; url: string }[] {
  const pick = (label: string, found: string | undefined) => (found === undefined ? [] : [{ label, url: `/${found}` }]);
  return [
    ...pick("icc", files.find((entry) => entry.endsWith(".icc"))),
    ...pick("picture", files.find((entry) => entry.startsWith("assets/assets/scans/"))),
    ...pick("music", files.find((entry) => entry.startsWith("assets/assets/music/"))),
  ];
}

/** Files the cache does not hold yet, to be fetched for the first time: a few pictures, a few of pdf.js's small files and a few loops (never a booklet or a WebAssembly file). */
export function freshOnes(files: readonly string[], held: ReadonlySet<string>): string[] {
  const fresh = files.filter((entry) => !held.has(`/${entry}`));
  const take = (match: (entry: string) => boolean, count: number) => fresh.filter(match).slice(0, count);
  return [
    ...take((entry) => entry.startsWith("assets/assets/scans/"), 8),
    ...take((entry) => entry.startsWith("pdfjs/") && !entry.endsWith(".wasm"), 6),
    ...take((entry) => entry.startsWith("assets/assets/music/"), 3),
  ].map((entry) => `/${entry}`);
}

// The check's own sequence on files the device has never kept: fetch online, wait until the cache holds every byte, switch the network off, then the whole file, a range, the whole file again at once and
// again 500 ms later. Alternate files wait 2 s before the network goes off. A first offline fetch that fails here, and the worker's steps for it, is the failure the large-file check showed.
async function fresh(page: Page, setOffline: (offline: boolean) => Promise<void>, files: readonly string[], batteries: Battery[], log: { notice: (message: string) => void }): Promise<void> {
  const held = new Set(await page.evaluate(async (name) => (await (await caches.open(name)).keys()).map((request) => new URL(request.url).pathname), FILES_CACHE));
  for (const [at, url] of freshOnes(files, held).entries()) {
    try {
      await keep(page, url);
    } catch (error) {
      log.notice(`diagnose: ${url} was not kept in 20 s: ${error instanceof Error ? error.message.split("\n")[0] : String(error)}`);
      continue;
    }
    const wait = at % 2 === 1;
    if (wait) await page.waitForTimeout(2000);
    await setOffline(true);
    const offlineAt = Date.now();
    const onLine = await page.evaluate(() => navigator.onLine);
    const attempts: Attempt[] = [];
    for (const [mode, pause] of [["plain", 0], ["range", 0], ["plain", 0], ["plain", 500]] as const) {
      if (pause > 0) await page.waitForTimeout(pause);
      attempts.push(...(await page.evaluate(batteryInPage, { url, mode, count: 1, gap: 0 })));
    }
    batteries.push({ label: `fresh ${url.split("/").pop()?.slice(0, 24)} ${wait ? "after 2 s" : "at once"} (onLine ${onLine}; whole, range, whole, whole after 500 ms)`, offlineAt, attempts });
    await setOffline(false);
    await page.waitForTimeout(300);
  }
}

/** Runs the batteries and prints the report. It never throws for what it finds: it is a diagnosis. */
export async function diagnose(run: DiagnoseRun): Promise<string> {
  const { page, setOffline, log } = run;
  const picked = pickFiles(run.files);
  const icc = picked.find((entry) => entry.label === "icc");
  if (!icc) return "the export lists no colour profile to diagnose";
  await listen(page);
  for (const entry of picked) {
    try {
      await keep(page, entry.url);
    } catch (error) {
      log.notice(`diagnose: ${entry.label} ${entry.url} was not kept in 20 s: ${error instanceof Error ? error.message.split("\n")[0] : String(error)}`);
    }
  }
  const batteries: Battery[] = [];
  await fresh(page, setOffline, run.files, batteries, log);
  const runBattery = async (label: string, url: string, mode: Mode, offlineAt: number): Promise<void> => {
    batteries.push({ label, offlineAt, attempts: await page.evaluate(batteryInPage, { url, mode, ...BATTERY }) });
  };
  // At once after the network goes off, three times: do the failures cluster in the first moments?
  for (const cycle of [1, 2, 3]) {
    await setOffline(true);
    await runBattery(`icc plain, offline cycle ${cycle}, from the first moment`, icc.url, "plain", Date.now());
    await setOffline(false);
    await page.waitForTimeout(700);
  }
  // Then three seconds into one offline period: every kind of file and fetch.
  await setOffline(true);
  const offlineAt = Date.now();
  await page.waitForTimeout(3000);
  for (const entry of picked) {
    for (const mode of (entry.label === "icc" ? ["plain", "reload", "request", "range"] : ["plain", "range"]) as Mode[]) await runBattery(`${entry.label} ${mode}, after 3 s offline`, entry.url, mode, offlineAt);
  }
  await runBattery("icc plain, after the others", icc.url, "plain", offlineAt);
  await setOffline(false);
  await page.waitForTimeout(500);
  const lines = summarize(batteries, await stepsSeen(page));
  for (const line of lines) log.notice(`diagnose: ${line}`);
  return `${batteries.length} batteries of ${BATTERY.count} fetches, ${batteries.reduce((sum, battery) => sum + battery.attempts.filter((attempt) => !attempt.ok).length, 0)} failed`;
}
