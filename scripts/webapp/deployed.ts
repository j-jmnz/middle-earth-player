// Whether a deployed site serves the build that was just deployed (`pnpm webapp deploy`, docs/releasing.md, Web app). Wrangler returns once the new version is live, but Cloudflare's
// edge can still answer from the old version for a while, and the old version holds none of the new hashed scripts: a browser then gets 404 pages for them. The home page and the
// scripts it names can be served while a script the app loads later (a route's chunk, the card list) still answers 404, so the deploy waits until the home page names the export's
// own scripts and every script of the export loads, before the smoke (or a player) relies on it. One clean answer is not enough: the edge moves to the new version machine by
// machine, so a home page and a script can still come from two versions just after one ask saw only the new one (a release's WebKit smoke got the new page and a 404 for its
// entry script). The wait asks until the site serves the build `inARow` times in a row. Pure but for `fetch`, so a test drives it.

/** The scripts of the app's own origin a page names (`<script src="/_expo/static/...">`), in page order. */
export function pageScripts(html: string): string[] {
  return [...html.matchAll(/<script\b[^>]*\bsrc="(\/_expo\/static\/[^"]+)"/g)].map((match) => match[1] as string);
}

/** Every script of an export, as site paths, from its file paths relative to the export (`_expo/static/js/web/cards-<hash>.js`). */
export function exportScripts(files: readonly string[]): string[] {
  return files.filter((file) => file.startsWith("_expo/static/") && file.endsWith(".js")).map((file) => `/${file}`);
}

export type Fetch = (url: string, init?: { method: "GET" | "HEAD" }) => Promise<{ status: number; headers: { get(name: string): string | null }; text(): Promise<string> }>;

/** How many scripts are asked for at once. */
const AT_ONCE = 8;

// The first script of `scripts` that does not load as a script, with its answer, or null when all of them do. HEAD, so no body is downloaded.
async function firstMissing(base: string, scripts: readonly string[], fetch: Fetch): Promise<string | null> {
  for (let start = 0; start < scripts.length; start += AT_ONCE) {
    const answers = await Promise.all(
      scripts.slice(start, start + AT_ONCE).map(async (script) => {
        const response = await fetch(new URL(script, base).href, { method: "HEAD" });
        const type = response.headers.get("content-type") ?? "";
        return response.status !== 200 || !type.includes("javascript") ? `${script} answered ${response.status} ${type}` : null;
      }),
    );
    const missing = answers.find((answer) => answer !== null);
    if (missing) return missing;
  }
  return null;
}

/** What the site answers now: null when it serves the build, else why not, in one line. `scripts` are the home page's, `all` every script of the export. */
export async function servedBuild(base: string, scripts: readonly string[], all: readonly string[], fetch: Fetch): Promise<string | null> {
  const home = await fetch(new URL("/", base).href);
  if (home.status !== 200) return `/ answered ${home.status}`;
  const served = pageScripts(await home.text());
  if (served.join("\n") !== scripts.join("\n")) return `/ names other scripts (${served.find((script) => !scripts.includes(script)) ?? "fewer"}): the old version still answers`;
  return firstMissing(base, [...new Set([...scripts, ...all])], fetch);
}

/** `inARow`: how many asks in a row must find the build served; a failed ask starts the count again. */
export type Wait = { timeoutMs: number; everyMs: number; inARow: number; sleep(ms: number): Promise<void>; now(): number };

/** Asks the site until it serves the build `wait.inARow` times in a row; throws with the last reason when `timeoutMs` passes. Returns the number of tries. */
export async function waitForBuild(base: string, scripts: readonly string[], all: readonly string[], fetch: Fetch, wait: Wait): Promise<number> {
  if (scripts.length === 0) throw new Error("the export's index.html names no script: build the web app first (pnpm webapp build)");
  const until = wait.now() + wait.timeoutMs;
  let served = 0;
  let why = "";
  for (let tries = 1; ; tries++) {
    const answer = await servedBuild(base, scripts, all, fetch).catch((error: unknown) => (error instanceof Error ? error.message : String(error)));
    if (answer === null) served++;
    else [served, why] = [0, answer];
    if (served >= wait.inARow) return tries;
    if (wait.now() + wait.everyMs > until) {
      const last = answer === null ? `served it ${served} of ${wait.inARow} times in a row; it last failed with ${why}` : answer;
      throw new Error(`${base} did not serve the deployed build within ${Math.round(wait.timeoutMs / 1000)} s: ${last}`);
    }
    await wait.sleep(wait.everyMs);
  }
}
