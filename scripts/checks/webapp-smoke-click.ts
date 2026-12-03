// What the web app smoke reports when a click on a button by its text does not happen (webapp-smoke.ts, the saved game's Continue): whether the element is there, visible, enabled and what lies on top of it,
// and how fast the page answers. Read from outside the app, in the page. The formatting is pure and tested.
import type { Page } from "playwright";

/** One element that holds the text. */
export type Candidate = { tag: string; testId: string | null; rect: [x: number, y: number, width: number, height: number]; visible: boolean; disabled: boolean; opacity: string; pointerEvents: string; top: string; covered: boolean };

export type ClickFacts = { label: string; candidates: Candidate[]; layers: string[]; rafMs: number; evaluateMs: number };

/** The report: one line. */
export function formatClickFacts(facts: ClickFacts): string {
  const found =
    facts.candidates.length === 0
      ? `no element holds "${facts.label}"`
      : facts.candidates
          .map(
            (item) =>
              `${item.tag}${item.testId ? `[${item.testId}]` : ""} at ${item.rect.join(",")} ${item.visible ? "visible" : "not visible"}, ${item.disabled ? "disabled" : "enabled"}, opacity ${item.opacity}, pointer-events ${item.pointerEvents}, ${item.covered ? `covered by ${item.top}` : `on top (${item.top})`}`,
          )
          .join("; ");
  return `click facts: ${found}; layers on the page: ${facts.layers.length === 0 ? "none" : facts.layers.join(", ")}; next frame in ${facts.rafMs} ms, an empty evaluate in ${facts.evaluateMs} ms`;
}

// Runs in the page.
function readInPage(label: string): Omit<ClickFacts, "evaluateMs"> {
  const describe = (element: Element | null): string => (element ? `${element.tagName.toLowerCase()}${element.getAttribute("data-testid") ? `[${element.getAttribute("data-testid")}]` : ""} "${(element.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 30)}"` : "nothing");
  const holders = [...document.querySelectorAll("div,span,button,a")].filter((element) => (element.textContent ?? "").trim() === label && ![...element.children].some((child) => (child.textContent ?? "").trim() === label));
  const candidates = holders.slice(0, 4).map((element) => {
    const rect = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    const top = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
    let disabled = false;
    for (let node: Element | null = element; node; node = node.parentElement) if (node.getAttribute("aria-disabled") === "true" || (node as HTMLButtonElement).disabled === true) disabled = true;
    return {
      tag: element.tagName.toLowerCase(),
      testId: element.getAttribute("data-testid"),
      rect: [Math.round(rect.x), Math.round(rect.y), Math.round(rect.width), Math.round(rect.height)] as [number, number, number, number],
      visible: rect.width > 0 && rect.height > 0 && style.visibility !== "hidden" && style.display !== "none",
      disabled,
      opacity: style.opacity,
      pointerEvents: style.pointerEvents,
      top: describe(top),
      covered: top !== null && top !== element && !element.contains(top) && !top.contains(element),
    };
  });
  const layers = [...document.querySelectorAll("[data-testid]")].map((element) => element.getAttribute("data-testid") ?? "").filter((id) => /sheet|scrim|ribbon|modal|overlay|toast|dialog|menu|banner/i.test(id)).slice(0, 12);
  return { label, candidates, layers, rafMs: -1 };
}

/** The facts of a click that did not happen, or one line saying the page could not be read. */
export async function clickFacts(page: Page, label: string): Promise<string> {
  try {
    const started = Date.now();
    await page.evaluate(() => 1);
    const evaluateMs = Date.now() - started;
    const read = await page.evaluate(readInPage, label);
    const frame = await page.evaluate(() => new Promise<number>((resolve) => { const at = performance.now(); requestAnimationFrame(() => resolve(Math.round(performance.now() - at))); }));
    return formatClickFacts({ ...read, rafMs: frame, evaluateMs });
  } catch (error) {
    return `the page could not be read for the click's facts: ${error instanceof Error ? error.message.split("\n")[0] : String(error)}`;
  }
}

/** Whether the page has settled: the last `run` frames each came within `limit` ms of being asked for. Pure. */
export function settledAfter(frames: readonly number[], limit = 250, run = 3): boolean {
  return frames.length >= run && frames.slice(-run).every((ms) => ms <= limit);
}

const frameIn = (page: Page, giveUp: number): Promise<number> =>
  Promise.race([
    page.evaluate(() => new Promise<number>((resolve) => { const at = performance.now(); requestAnimationFrame(() => resolve(Math.round(performance.now() - at))); })).catch(() => giveUp),
    new Promise<number>((resolve) => setTimeout(() => resolve(giveUp), giveUp)),
  ]);

/**
 * Waits until the page's frames come promptly (`settledAfter`), at most `within` ms, and says how long it waited and what the last frames took. A table that has just opened can keep a software-rendered
 * WebKit page on a two-CPU runner busy for a while: a frame took 1.7 s and an empty evaluate 2 s in a run whose click then timed out in Playwright's "scrolling into view", which is several round trips to
 * that page. The click waits for this signal and not for a longer fixed time; if the page does not settle in time the click goes on and reports its facts.
 */
export async function waitForIdle(page: Page, within = 60_000): Promise<{ settled: boolean; waited: number; frames: number[] }> {
  const started = Date.now();
  const frames: number[] = [];
  while (!settledAfter(frames)) {
    if (Date.now() - started >= within) return { settled: false, waited: Date.now() - started, frames: frames.slice(-3) };
    frames.push(await frameIn(page, 5000));
    if (!settledAfter(frames)) await page.waitForTimeout(200);
  }
  return { settled: true, waited: Date.now() - started, frames: frames.slice(-3) };
}
