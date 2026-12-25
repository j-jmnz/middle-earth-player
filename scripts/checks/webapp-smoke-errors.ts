// How the web app smoke words a page error and which of them the last check lets pass (webapp-smoke.ts, docs/architecture.md, Web app, Check). Playwright's WebKit reports every console error of the
// page's JavaScript as a page error, so two kinds of line that Chromium keeps in its console come up as page errors there, and neither is a fault of the app:
//   - Safari's own log of a request that failed ("Load failed", "Fetch API cannot load <address> due to access control checks"). The failed request is judged by the smoke's request rules (the
//     `requestfailed` listener: a file missing while the network was on is a failure); the log of it is expected while the network is off and a moment after, and from a page that is leaving (a navigation
//     cancels the fetches under way and Safari logs them the same way).
//   - "Context is stopped": what WebKit's storage and worker calls reject with when the document they belong to is going away. A page that is leaving (a navigation, a reload, a close within seconds of the
//     error) is no fault; the same message from a page that stays is one.
//   - "Cannot load blob:<address>", with or without "due to access control checks": Safari's log of a load of one of the page's own blob addresses (a baked backdrop tile,
//     src/screens/art/web/baked-tiles.ts) that failed. A blob address never reaches the network or the worker, so it passes only from a page that is leaving, or within seconds of Playwright's network
//     switch (webapp-smoke-settle.ts, goOnline); the same log from a page that stays, with the network steady, is a fault.
// Every other page error, on either engine, fails the check. Pure, so a test reads every rule.
export type PageErrorFacts = {
  message: string;
  stack: string | undefined;
  /** The check that was running when the error arrived ("" before the first). */
  check: string;
  /** Seconds since the run started. */
  at: number;
  /** The page's path when the error arrived. */
  path: string;
  /** Whether the page was closed already. */
  closed: boolean;
};

/** One line: `page error: <message> [check "<name>", +12.3s, <path>, page closed|open] <first lines of the stack>`. */
export function pageErrorLine(facts: PageErrorFacts): string {
  const where = `check "${facts.check}", +${facts.at.toFixed(1)}s, ${facts.path || "no address"}, page ${facts.closed ? "closed" : "open"}`;
  const stack = (facts.stack ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "" && !facts.message.includes(line))
    .slice(0, 4)
    .join(" < ");
  return `page error: ${facts.message.slice(0, 200)} [${where}]${stack ? ` stack: ${stack.slice(0, 400)}` : ""}`;
}

/** How long after the network came back, and around a page leaving, a log still belongs to the event (ms). */
export const SETTLE_MS = 3000;

/** What the last check keeps of a page error. `switched` is whether the network was switched, off or on, within SETTLE_MS before the error; `leftAt` is the page's own list of the moments it was navigating or closing (it grows as the run goes on). */
export type ErrorRecord = { message: string; line: string; at: number; offline: boolean; switched: boolean; leftAt: readonly number[] };

const escaped = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Whether the message is Safari's log of a failed request: its two plain forms, and the form the address takes once Playwright has split the message at its first colon. `host` is the smoke's origin (host and port). */
export function isLoaderLog(message: string, host: string): boolean {
  if (message === "Load failed" || message === "TypeError: Load failed") return true;
  if (/^Fetch API cannot load \S+ due to access control checks\.?$/.test(message)) return true;
  return new RegExp(`^/{1,2}${escaped(host)}/\\S*?(?: due to access control checks)?\\.?$`).test(message);
}

/** Whether the message is Safari's log of a load of one of the page's own blob addresses, in the form Playwright leaves of it (the text after "Cannot load blob:h"). */
export function isBlobLog(message: string, host: string): boolean {
  return new RegExp(`^(?:Cannot load blob:h)?ttp://${escaped(host)}/[0-9a-f-]{36}(?: due to access control checks)?\\.?$`).test(message);
}

/** Whether the page was leaving at about the time of the error: some navigation or close of it within SETTLE_MS either way. */
export function wasLeaving(at: number, leftAt: readonly number[]): boolean {
  return leftAt.some((left) => Math.abs(left - at) <= SETTLE_MS);
}

/** Whether the last check lets this page error pass. Only WebKit's own forms pass, and only in their situation (see the top of this file). */
export function expectedPageError(record: ErrorRecord, host: string, engine: "chromium" | "webkit"): boolean {
  if (engine !== "webkit") return false;
  if (record.message === "Context is stopped") return wasLeaving(record.at, record.leftAt);
  if (isBlobLog(record.message, host)) return record.switched || wasLeaving(record.at, record.leftAt);
  return (record.offline || wasLeaving(record.at, record.leftAt)) && isLoaderLog(record.message, host);
}

/** What the last check keeps of a failed request of the origin. `leftAt` is the page's list of the moments it was navigating or closing. */
export type FailureRecord = { line: string; errorText: string; at: number; leftAt: readonly number[] };

/** The text each engine gives a request that the page's own navigation or close cancelled. */
export const CANCELLED_TEXT = { chromium: "net::ERR_ABORTED", webkit: "Load request cancelled" } as const;

/** Whether the failure is a request that a page cancelled by leaving (a font or a picture still loading when the page navigates): not a file the offline cache lacks. */
export function cancelledByLeaving(record: FailureRecord, engine: "chromium" | "webkit"): boolean {
  return record.errorText === CANCELLED_TEXT[engine] && wasLeaving(record.at, record.leftAt);
}
