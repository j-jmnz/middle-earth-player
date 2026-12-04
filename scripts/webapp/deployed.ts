// Whether a deployed site serves the build that was just deployed (`pnpm webapp deploy`, docs/releasing.md, Web app). Wrangler returns once the new version is live, but Cloudflare's
// edge can still answer the home page from the old version for a while, and the old page names hashed scripts the new version no longer holds: a browser then gets 404 pages for them.
// So the deploy waits until the site's home page names the export's own scripts and each of them loads, before the smoke (or a player) relies on it. Pure but for `fetch`, so a test drives it.

/** The scripts of the app's own origin a page names (`<script src="/_expo/static/...">`), in page order. */
export function pageScripts(html: string): string[] {
  return [...html.matchAll(/<script\b[^>]*\bsrc="(\/_expo\/static\/[^"]+)"/g)].map((match) => match[1] as string);
}

export type Fetch = (url: string) => Promise<{ status: number; headers: { get(name: string): string | null }; text(): Promise<string> }>;

/** What the site answers now: null when it serves the build, else why not, in one line. */
export async function servedBuild(base: string, scripts: readonly string[], fetch: Fetch): Promise<string | null> {
  const home = await fetch(new URL("/", base).href);
  if (home.status !== 200) return `/ answered ${home.status}`;
  const served = pageScripts(await home.text());
  if (served.join("\n") !== scripts.join("\n")) return `/ names other scripts (${served.find((script) => !scripts.includes(script)) ?? "fewer"}): the old version still answers`;
  for (const script of scripts) {
    const response = await fetch(new URL(script, base).href);
    const type = response.headers.get("content-type") ?? "";
    if (response.status !== 200 || !type.includes("javascript")) return `${script} answered ${response.status} ${type}`;
  }
  return null;
}

export type Wait = { timeoutMs: number; everyMs: number; sleep(ms: number): Promise<void>; now(): number };

/** Asks the site until it serves the build; throws with the last reason when `timeoutMs` passes. Returns the number of tries. */
export async function waitForBuild(base: string, scripts: readonly string[], fetch: Fetch, wait: Wait): Promise<number> {
  if (scripts.length === 0) throw new Error("the export's index.html names no script: build the web app first (pnpm webapp build)");
  const until = wait.now() + wait.timeoutMs;
  for (let tries = 1; ; tries++) {
    const why = await servedBuild(base, scripts, fetch).catch((error: unknown) => (error instanceof Error ? error.message : String(error)));
    if (why === null) return tries;
    if (wait.now() + wait.everyMs > until) throw new Error(`${base} did not serve the deployed build within ${Math.round(wait.timeoutMs / 1000)} s: ${why}`);
    await wait.sleep(wait.everyMs);
  }
}
