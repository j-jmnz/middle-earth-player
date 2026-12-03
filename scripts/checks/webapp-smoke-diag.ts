// TEMPORARY: what the web app smoke asks of WebKit beside its checks, to find why a page with an Android Chrome user agent stayed blank. Not a check: it never fails.
import type { Page } from "playwright";

import type { Run } from "./webapp-smoke-browsers.ts";

const ANDROID_CHROME = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36";
const PHONE = { width: 390, height: 844 };
const READY = '[data-testid="campaign-list"], [data-testid="android-stay"], [data-testid="install-not-now"], [data-testid="pictures-ask-play"]';

type Variant = { name: string; userAgent: string | undefined; early: "route" | "stub" | "none" };

async function one(run: Run, variant: Variant): Promise<string> {
  const { page, close, context } = await run.openContext({ ...(variant.userAgent ? { userAgent: variant.userAgent } : {}), viewport: PHONE });
  const seen: string[] = [];
  const note = (what: string) => {
    if (seen.length < 12) seen.push(what.slice(0, 160));
  };
  try {
    page.on("requestfailed", (request) => note(`failed ${request.url().replace(/^https?:\/\/[^/]+/, "")} [${request.resourceType()}] ${request.failure()?.errorText ?? "?"}`));
    page.on("pageerror", (error) => note(`pageerror ${error.message}`));
    page.on("console", (message) => {
      if (message.type() === "error") note(`console ${message.text()}`);
    });
    if (variant.early === "route") await context.route((url) => url.hostname === "github.com", (route) => route.fulfill({ status: 200, contentType: "text/html", body: "" }));
    if (variant.early === "stub") await context.addInitScript(() => void (window.open = () => null));
    const started = Date.now();
    await page.goto(`${run.base}/`);
    const shown = await page.waitForSelector(READY, { timeout: 30_000 }).then(
      async (found) => (await found.getAttribute("data-testid")) ?? "?",
      () => "nothing in 30 s",
    );
    const blank = shown === "nothing in 30 s" ? ` text "${await page.evaluate(() => (document.body?.innerText ?? "").slice(0, 60)).catch(() => "?")}"` : "";
    return `${variant.name}: ${shown} after ${((Date.now() - started) / 1000).toFixed(1)} s${blank}; ${seen.length === 0 ? "no failures" : seen.join(" | ")}`;
  } finally {
    await close();
  }
}

/** Three contexts: Android's user agent with a route on the context before the page loads (the check as it was), a plain user agent with the same route, and Android's with no route. */
export async function diagnose(run: Run, page: Page): Promise<string> {
  void page;
  const lines: string[] = [];
  for (const variant of [
    { name: "android UA, route before goto", userAgent: ANDROID_CHROME, early: "route" },
    { name: "default UA, route before goto", userAgent: undefined, early: "route" },
    { name: "android UA, stubbed window.open", userAgent: ANDROID_CHROME, early: "stub" },
  ] satisfies Variant[]) {
    lines.push(await one(run, variant).catch((error: unknown) => `${variant.name}: threw ${error instanceof Error ? error.message.slice(0, 200) : String(error)}`));
  }
  return lines.join("\n    ");
}
