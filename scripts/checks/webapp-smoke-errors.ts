// How the web app smoke words a page error (webapp-smoke.ts, the last check): the message, and where and when it came, so a failure names the check that was running, the page and whether the page was
// going away, which the message alone does not say. Pure, so a test reads it.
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
