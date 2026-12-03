// What the web app smoke reports when a kept large file does not answer offline (webapp-smoke.ts, `largeFile`; docs/architecture.md, Web app, Check). The facts are read from outside the app, in the page:
// the service worker that controls it, what `mep-files` holds for the file (an exact match, a match that ignores the query, the keys that end with the file's name, the stored response's status, type and
// headers) and the outcome of each of the two fetches on its own, so the message says which one the worker's `respondWith` refused. The formatting is pure and tested.
import type { Page } from "playwright";

/** One fetch's outcome: what came back, or the name and message of what it threw. */
export type FetchOutcome = { ok: true; status: number; bytes: number; contentRange: string | null; coep: string | null } | { ok: false; error: string };

/** What the worker has, as the page sees it. */
export type WorkerFacts = { controller: { script: string; state: string } | null; registration: { active: string | null; waiting: string | null; installing: string | null; scope: string } | null };

/** What `mep-files` holds for the file. */
export type CacheFacts = {
  cacheNames: string[];
  exact: boolean;
  ignoreSearch: boolean;
  /** The keys of the cache that end with the file's name. */
  keys: string[];
  /** The stored response (the exact match, else the one that ignores the query), when there is one. */
  stored: { status: number; type: string; redirected: boolean; url: string; headers: [string, string][]; body: string } | null;
};

export type LargeFacts = { url: string; worker: WorkerFacts; cache: CacheFacts; whole: FetchOutcome; range: FetchOutcome };

const outcome = (name: string, value: FetchOutcome): string =>
  value.ok ? `${name} answered ${value.status} with ${value.bytes} bytes${value.contentRange ? `, content-range ${value.contentRange}` : ""}, COEP ${value.coep}` : `${name} was rejected: ${value.error}`;

/** The report: one line each for the worker, the cache, the stored response and the two fetches. Short on purpose: it is printed in a CI log. */
export function formatLargeFacts(facts: LargeFacts): string {
  const { worker, cache } = facts;
  const registration = worker.registration ? `registration scope ${worker.registration.scope}: active ${worker.registration.active}, waiting ${worker.registration.waiting}, installing ${worker.registration.installing}` : "no registration";
  const stored = cache.stored
    ? `stored response: ${cache.stored.status} ${cache.stored.type}${cache.stored.redirected ? " (redirected)" : ""} for ${cache.stored.url}, headers ${cache.stored.headers.map(([name, value]) => `${name}: ${value}`).join("; ")}; body ${cache.stored.body}`
    : "stored response: none";
  return [
    `large file ${facts.url}:`,
    `controller: ${worker.controller ? `${worker.controller.script} (${worker.controller.state})` : "none"}; ${registration}`,
    `caches: [${cache.cacheNames.join(", ")}]; mep-files match exact: ${cache.exact}, ignoreSearch: ${cache.ignoreSearch}; keys ending with the file's name: ${cache.keys.length === 0 ? "none" : cache.keys.join(", ")}`,
    stored,
    `${outcome("the whole fetch", facts.whole)}; ${outcome("the range fetch", facts.range)}`,
  ].join("\n  ");
}

// Runs in the page: serialised by Playwright, so it names nothing outside itself.
async function readInPage(args: { path: string; cacheName: string }): Promise<Omit<LargeFacts, "whole" | "range">> {
  const named = (error: unknown): string => {
    const found = error as { name?: string; message?: string };
    return `${found.name ?? "Error"}: ${(found.message ?? String(error)).slice(0, 120)}`;
  };
  const controller = navigator.serviceWorker.controller;
  const registration = await navigator.serviceWorker.getRegistration().catch(() => undefined);
  const absolute = new URL(args.path, location.href).href;
  const cacheNames = await caches.keys().catch(() => [] as string[]);
  let exact = false;
  let ignoreSearch = false;
  let keys: string[] = [];
  let stored: CacheFacts["stored"] = null;
  try {
    const cache = await caches.open(args.cacheName);
    const first = await cache.match(absolute);
    exact = first !== undefined;
    const loose = await cache.match(absolute, { ignoreSearch: true });
    ignoreSearch = loose !== undefined;
    const name = absolute.split("/").pop() ?? "";
    keys = (await cache.keys()).map((request) => request.url).filter((url) => url.endsWith(name));
    const found = first ?? loose;
    if (found) stored = { status: found.status, type: found.type, redirected: found.redirected, url: found.url, headers: [...found.headers.entries()], body: await found.clone().blob().then((blob) => `${blob.size} bytes read back`, (error: unknown) => `could not be read: ${named(error)}`) };
  } catch (error) {
    keys = [`the cache could not be read: ${named(error)}`];
  }
  return {
    url: absolute,
    worker: {
      controller: controller ? { script: controller.scriptURL, state: controller.state } : null,
      registration: registration ? { active: registration.active?.state ?? null, waiting: registration.waiting?.state ?? null, installing: registration.installing?.state ?? null, scope: registration.scope } : null,
    },
    cache: { cacheNames, exact, ignoreSearch, keys, stored },
  };
}

// Runs in the page too: one fetch, with the error kept apart from the others.
async function fetchInPage(args: { path: string; range: boolean }): Promise<FetchOutcome> {
  try {
    const response = await fetch(args.path, args.range ? { headers: { range: "bytes=0-9" } } : undefined);
    const bytes = (await response.arrayBuffer()).byteLength;
    return { ok: true, status: response.status, bytes, contentRange: response.headers.get("content-range"), coep: response.headers.get("cross-origin-embedder-policy") };
  } catch (error) {
    const found = error as { name?: string; message?: string };
    return { ok: false, error: `${found.name ?? "Error"}: ${(found.message ?? String(error)).slice(0, 120)}` };
  }
}

/** The two fetches of a kept file, each on its own, so a rejection of one does not hide the other. */
export async function fetchBoth(page: Page, path: string): Promise<{ whole: FetchOutcome; range: FetchOutcome }> {
  const whole = await page.evaluate(fetchInPage, { path, range: false });
  const range = await page.evaluate(fetchInPage, { path, range: true });
  return { whole, range };
}

/** The report for a file whose offline answer failed; one line saying so when the page cannot be read. */
export async function explainLargeFile(page: Page, path: string, cacheName: string, fetched: { whole: FetchOutcome; range: FetchOutcome }): Promise<string> {
  try {
    return formatLargeFacts({ ...(await page.evaluate(readInPage, { path, cacheName })), ...fetched });
  } catch (error) {
    return `the page could not be read for the large file's facts: ${error instanceof Error ? error.message.split("\n")[0] : String(error)}`;
  }
}

/** How many whole fetches and how many range fetches of the kept file the check makes (`count` each), and the pause between two (`gap`, ms). */
export const MANY = { count: 30, gap: 50 };

/** What a run of fetches of one kind has to answer: the whole file (200, `size` bytes) or its first ten bytes (206, `bytes 0-9/size`). */
export type Expect = { range: boolean; size: number };

/** The first thing wrong in a run of fetches (a rejection, a wrong status, size or `Content-Range`), as a sentence; null when all were answered right. Pure. */
export function verifyMany(kind: "whole" | "range", outcomes: readonly FetchOutcome[], expect: Expect): string | null {
  for (const [i, outcome] of outcomes.entries()) {
    if (!outcome.ok) return `${kind} fetch ${i + 1} of ${outcomes.length} was rejected: ${outcome.error}`;
    const right = expect.range ? outcome.status === 206 && outcome.bytes === 10 && outcome.contentRange === `bytes 0-9/${expect.size}` : outcome.status === 200 && outcome.bytes === expect.size;
    if (!right) return `${kind} fetch ${i + 1} of ${outcomes.length} answered ${outcome.status} with ${outcome.bytes} bytes${outcome.contentRange ? `, content-range ${outcome.contentRange}` : ""}`;
  }
  return outcomes.length === 0 ? `no ${kind} fetch was made` : null;
}

// Runs in the page (so it names nothing outside itself): `count` fetches one after the other, `gap` ms apart.
async function manyInPage(args: { path: string; range: boolean; count: number; gap: number }): Promise<FetchOutcome[]> {
  const out: FetchOutcome[] = [];
  for (let i = 0; i < args.count; i += 1) {
    try {
      const response = await fetch(args.path, args.range ? { headers: { range: "bytes=0-9" } } : undefined);
      const bytes = (await response.arrayBuffer()).byteLength;
      out.push({ ok: true, status: response.status, bytes, contentRange: response.headers.get("content-range"), coep: response.headers.get("cross-origin-embedder-policy") });
    } catch (error) {
      const found = error as { name?: string; message?: string };
      out.push({ ok: false, error: `${found.name ?? "Error"}: ${(found.message ?? String(error)).slice(0, 120)}` });
    }
    await new Promise((resolve) => setTimeout(resolve, args.gap));
  }
  return out;
}

/** `MANY.count` whole fetches and `MANY.count` range fetches of a kept file; null when every one was answered right, else what was wrong with the first that was not. */
export async function hammer(page: Page, path: string, size: number): Promise<string | null> {
  for (const range of [false, true]) {
    const outcomes = await page.evaluate(manyInPage, { path, range, ...MANY });
    const wrong = verifyMany(range ? "range" : "whole", outcomes, { range, size });
    if (wrong) return wrong;
  }
  return null;
}
