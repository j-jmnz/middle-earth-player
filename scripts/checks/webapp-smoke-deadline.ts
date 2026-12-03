// A limit on each check of the web app smoke (webapp-smoke.ts). A page whose main thread is blocked answers no `page.evaluate` and no click: Playwright's evaluate has no time limit of its own, so one frozen
// page held a run until the workflow's step timeout stopped it with no word of what was stuck (a WebKit run did this in the saved game's check). With a limit the check fails with the step it was in
// and whether the page answers, and the run stops there. Pure apart from the page read; tested.
import type { Page } from "playwright";

/** The time a check may take before it is called stuck: the longest check (the update's three waits of 30 s) takes about 100 s. */
export const CHECK_LIMIT_MS = 240_000;

/** Thrown when a check did not end in time. */
export class StuckCheck extends Error {}

/** Resolves with `work`, or rejects with a StuckCheck holding `explain`'s text when `work` has not ended after `ms`. A `work` that ends later is ignored. */
export async function withDeadline<T>(work: Promise<T>, ms: number, explain: () => Promise<string>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, no) => {
    timer = setTimeout(() => void explain().then((text) => no(new StuckCheck(text)), (error: unknown) => no(new StuckCheck(`stuck, and the reason could not be read: ${String(error)}`))), ms);
  });
  try {
    return await Promise.race([work, late]);
  } finally {
    clearTimeout(timer);
  }
}

const answers = (page: Page, work: () => unknown, ms: number): Promise<number | null> => {
  const started = Date.now();
  return Promise.race([page.evaluate(work).then(() => Date.now() - started, () => -1), new Promise<null>((resolve) => setTimeout(() => resolve(null), ms))]);
};

/** What a stuck check's page says: whether an empty evaluate and the next animation frame answer, within `ms` each. One line. */
export async function pageResponse(page: Page | undefined, ms = 5000): Promise<string> {
  if (!page) return "no page";
  if (page.isClosed()) return "the page is closed";
  const evaluated = await answers(page, () => 1, ms);
  if (evaluated === null) return `an empty evaluate did not answer in ${ms / 1000} s: the page's main thread is blocked`;
  if (evaluated < 0) return "an empty evaluate failed: the page is gone or navigating";
  const frame = await answers(page, () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())), ms);
  return `an empty evaluate answered in ${evaluated} ms, the next frame ${frame === null ? `did not come in ${ms / 1000} s` : frame < 0 ? "could not be asked for" : `came in ${frame} ms`}`;
}

/** The failure text of a check that did not end: the step it was in, how long it ran, what the page says. */
export function stuckMessage(name: string, step: string, seconds: number, response: string): string {
  return `"${name}" did not end in ${seconds} s; last step: ${step || "none noted"}; ${response}`;
}
