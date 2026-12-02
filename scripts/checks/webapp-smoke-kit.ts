// What the web app smoke's checks share (webapp-smoke.ts, webapp-smoke-browsers.ts): the failure helper, the page opener and the text reader.
import type { Page } from "playwright";

export const TIMEOUT = 90_000;

/** Thrown by a check that finds nothing to check (the export has no such file): the run records it as skipped, with this reason. */
export class Skipped extends Error {}

export function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

export async function open(page: Page, base: string, route: string, ready: string, timeout = TIMEOUT): Promise<void> {
  await page.goto(`${base}${route}`);
  await page.waitForSelector(`[data-testid="${ready}"]`, { timeout });
}

export const text = async (page: Page, id: string): Promise<string> => (await page.locator(`[data-testid="${id}"]`).first().innerText().catch(() => "")).replace(/\s+/g, " ").trim();
