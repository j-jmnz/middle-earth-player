// What the web app smoke prints when a check waits for a screen that never comes: what the page shows instead (docs/architecture.md, Web app, Check). The facts are read from outside the app, by the
// smoke alone, so nothing in the app's own code serves it: the screens by test id, what the browser check reads (src/ui/web/browser-check.ts), the storage calls the saves use
// (src/screens/data/web/snapshot-store.ts: `getDirectory`, then a sync access handle in a worker), the page's errors and the start of its text. The formatting is pure and tested.
import type { Page } from "playwright";

/** The screens the smoke knows, by test id, in the order they are reported. */
export const KNOWN_SCREENS = ["campaign-list", "browser-cannot-run", "browser-in-app", "other-tab", "database-error", "install-not-now", "android-stay", "pictures-ask-play", "update-ribbon", "table"] as const;

/** One storage probe: it worked, or the name and message of what it threw (or that it did not answer). */
export type Probe = { ok: true } | { ok: false; error: string };

/** What `readPage` reads of a page. */
export type PageFacts = {
  url: string;
  isolated: boolean | null;
  secure: boolean | null;
  /** `typeof` of each global the browser check reads, plus the two calls the saves need. */
  types: Record<string, string>;
  directory: Probe;
  syncHandle: Probe;
  /** The test ids of the known screens that are in the page. */
  screens: string[];
  /** The text of the cannot-run screen's "Missing here" line and of the database error's reason, when they are there. */
  lacks: string | null;
  reason: string | null;
  visible: string;
};

const probe = (value: Probe): string => (value.ok ? "ok" : value.error);

/** A few lines about the page: which screen is up, what the browser check would read, the first problems collected, the start of the text. Short on purpose: it is printed in a CI log. */
export function formatPageFacts(facts: PageFacts, problems: readonly string[], limit = 3): string {
  const types = Object.entries(facts.types).map(([name, type]) => `${name} ${type}`).join(", ");
  const lines = [
    `page at ${facts.url}: screens up: ${facts.screens.length > 0 ? facts.screens.join(", ") : "none of the known ones"}${facts.lacks ? ` ("${facts.lacks}")` : ""}${facts.reason ? ` (reason "${facts.reason}")` : ""}`,
    `crossOriginIsolated ${facts.isolated}, isSecureContext ${facts.secure}; typeof ${types}`,
    `storage.getDirectory(): ${probe(facts.directory)}; sync access handle in a worker: ${probe(facts.syncHandle)}`,
    `${problems.length === 0 ? "no page error or failed request seen" : `${problems.length} problem${problems.length === 1 ? "" : "s"} seen, first ${Math.min(limit, problems.length)}: ${problems.slice(0, limit).join(" | ")}`}`,
    `visible text: "${facts.visible.replace(/\s+/g, " ").trim().slice(0, 300)}"`,
  ];
  return lines.join("\n  ");
}

const PROBE_MS = 5000;

// Runs in the page: serialised by Playwright, so it names nothing outside itself.
async function readInPage(args: { screens: readonly string[]; probeMs: number }): Promise<PageFacts> {
  const settle = async (work: () => Promise<unknown>): Promise<{ ok: true } | { ok: false; error: string }> => {
    try {
      await Promise.race([work(), new Promise((_, no) => setTimeout(() => no(new Error("no answer in time")), args.probeMs))]);
      return { ok: true };
    } catch (error) {
      const named = error as { name?: string; message?: string };
      return { ok: false, error: `${named.name ?? "Error"}: ${(named.message ?? "").slice(0, 100)}` };
    }
  };
  const directory = await settle(async () => {
    if (typeof navigator.storage?.getDirectory !== "function") throw new Error("not a function");
    await navigator.storage.getDirectory();
  });
  // What the snapshot writer does (snapshot-store.ts), on a file of its own that is removed again.
  const syncHandle = await settle(
    () =>
      new Promise<void>((resolve, reject) => {
        const source = `self.onmessage = async () => { try { const root = await navigator.storage.getDirectory(); const file = await root.getFileHandle("smoke-probe", { create: true }); const handle = await file.createSyncAccessHandle(); await handle.write(new Uint8Array([1]), { at: 0 }); await handle.flush(); await handle.close(); await root.removeEntry("smoke-probe"); self.postMessage("ok"); } catch (error) { self.postMessage(String(error && error.name ? error.name + ": " + error.message : error)); } };`;
        const worker = new Worker(URL.createObjectURL(new Blob([source], { type: "text/javascript" })));
        worker.onmessage = (event) => {
          worker.terminate();
          if (event.data === "ok") resolve();
          else reject(new Error(String(event.data)));
        };
        worker.onerror = (event) => {
          worker.terminate();
          reject(new Error(event.message || "the worker failed to start"));
        };
        worker.postMessage(0);
      }),
  );
  const text = (id: string): string | null => {
    const found = document.querySelector(`[data-testid="${id}"]`);
    return found ? (found.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 200) : null;
  };
  const globals: Record<string, unknown> = { SharedArrayBuffer: typeof SharedArrayBuffer, Worker: typeof Worker, WebAssembly: typeof WebAssembly, "navigator.locks": typeof navigator.locks, "navigator.serviceWorker": typeof navigator.serviceWorker };
  return {
    url: location.href,
    isolated: typeof crossOriginIsolated === "boolean" ? crossOriginIsolated : null,
    secure: typeof isSecureContext === "boolean" ? isSecureContext : null,
    types: Object.fromEntries(Object.entries(globals).map(([name, type]) => [name, String(type)])),
    directory,
    syncHandle,
    screens: args.screens.filter((id) => document.querySelector(`[data-testid="${id}"]`) !== null),
    lacks: text("browser-lacks"),
    reason: text("database-error-reason"),
    visible: document.body?.innerText ?? "",
  };
}

// The problems each page raised, kept by the smoke's `watch` (webapp-smoke.ts) for this report: every page error, console error and failed request, in order.
const problemsOf = new WeakMap<Page, string[]>();

/** Starts keeping what a page raises, for `explainPage`. */
export function keepProblems(page: Page): void {
  const list: string[] = [];
  problemsOf.set(page, list);
  const note = (what: string) => {
    if (list.length < 20) list.push(what.slice(0, 200));
  };
  page.on("pageerror", (error) => note(`page error: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") note(`console: ${message.text()}`);
  });
  page.on("requestfailed", (request) => note(`${request.url().replace(/^https?:\/\/[^/]+/, "")} failed: ${request.failure()?.errorText ?? "?"}`));
}

/** The marker that tells a message already carries the page's facts. */
export const EXPLAINED = "page at ";

/** What the page shows now, as `formatPageFacts` prints it; one line saying so when the page cannot be read (closed, or navigating). */
export async function explainPage(page: Page): Promise<string> {
  try {
    const facts = await page.evaluate(readInPage, { screens: KNOWN_SCREENS, probeMs: PROBE_MS });
    return formatPageFacts(facts, problemsOf.get(page) ?? []);
  } catch (error) {
    return `the page could not be read: ${error instanceof Error ? error.message.split("\n")[0] : String(error)}`;
  }
}

/** The error with what the page shows added when it is a Playwright timeout that does not carry that yet; any other error comes back as it is. */
export async function withPageFacts(error: unknown, page: Page | undefined): Promise<unknown> {
  if (!page || !(error instanceof Error) || error.name !== "TimeoutError" || error.message.includes(`\n  ${EXPLAINED}`)) return error;
  return new Error(`${error.message}\n  ${await explainPage(page)}`, { cause: error });
}

/** Runs `work`; when it fails waiting (a Playwright timeout), the error carries what the page shows. */
export async function explainingTimeout<T>(page: Page, work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    throw await withPageFacts(error, page);
  }
}
