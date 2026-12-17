// The text of a fault report post: the facts a person reads before they open the file (docs/architecture.md, Room server, Fault report). It holds no name, no id of a player and no room code. A value that is
// not a report of the right shape gives null.
const KINDS = new Set(["difference", "void", "stopped", "check", "open"]);

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** The lines of the post, or null when `report` is not the shape the room checked. */
export function reportText(report: unknown): string | null {
  if (!isRecord(report) || report["version"] !== 1 || !Array.isArray(report["faults"]) || report["faults"].length === 0 || !Array.isArray(report["entries"])) return null;
  const faults: string[] = [];
  for (const fault of report["faults"]) {
    if (!isRecord(fault) || typeof fault["kind"] !== "string" || !KINDS.has(fault["kind"])) return null;
    const n = typeof fault["n"] === "number" ? ` at ${fault["n"]}` : "";
    faults.push(`${fault["kind"]}${n}`);
  }
  const scenario = typeof report["scenarioId"] === "string" ? report["scenarioId"].slice(0, 80) : "unknown scenario";
  const stamp = isRecord(report["stamp"]) ? `engine ${String(report["stamp"]["engine"]).slice(0, 12)}` : "no stamp";
  return `Table fault: ${faults.slice(0, 8).join(", ")}\nScenario: ${scenario}\nMoves held: ${report["entries"].length}\nBuild: ${stamp}`;
}
