// The summary of `pnpm test cost` (scripts/tools/test-cost.ts): each test file's time (scripts/tools/test-cost-reporter.ts) sorted into the groups the
// plan's baseline table names, with the share of each and the slowest files. Pure, so a unit test holds it.

export type Times = Record<string, number>;

/** The groups in table order. A file goes to the first group whose test matches; the last one takes the rest. */
export const GROUPS: { name: string; matches: (file: string) => boolean }[] = [
  { name: "Golden games", matches: (file) => /^src\/campaign\/scenarios\/[^/]+\/golden\.test\.ts$/.test(file) || file.startsWith("src/campaign/starter/golden/") },
  { name: "Scenario card tests", matches: (file) => /^src\/campaign\/scenarios\/[^/]+\//.test(file) },
  { name: "Encounter sweep", matches: (file) => /^scripts\/card-smoke\/encounter-sweep-[^/]*\.test\.ts$/.test(file) },
  { name: "Card smoke", matches: (file) => /^scripts\/card-smoke\/suite-[^/]*\.test\.ts$/.test(file) },
  { name: "src/play", matches: (file) => file.startsWith("src/play/") },
  { name: "Fixtures", matches: (file) => /^src\/campaign\/fixtures(?:-standalone-\d+)?\.test\.ts$/.test(file) },
  { name: "Nightmare games", matches: (file) => /^src\/campaign\/nightmare-games(?:-\d+)?\.test\.ts$/.test(file) },
  { name: "Everything else", matches: () => true },
];

export type GroupRow = { name: string; ms: number; files: number; share: number };
export type Summary = { totalMs: number; fileCount: number; groups: GroupRow[]; slowest: { file: string; ms: number }[] };

export function groupOf(file: string): string {
  return (GROUPS.find((group) => group.matches(file)) ?? GROUPS[GROUPS.length - 1]!).name;
}

/** The groups with at least one file (in table order), and the `top` slowest files. */
export function summarize(times: Times, top = 20): Summary {
  const entries = Object.entries(times);
  const totalMs = entries.reduce((sum, [, ms]) => sum + ms, 0);
  const rows = new Map<string, GroupRow>(GROUPS.map((group) => [group.name, { name: group.name, ms: 0, files: 0, share: 0 }]));
  for (const [file, ms] of entries) {
    const row = rows.get(groupOf(file))!;
    row.ms += ms;
    row.files += 1;
  }
  const groups = [...rows.values()].filter((row) => row.files > 0).map((row) => ({ ...row, share: totalMs > 0 ? row.ms / totalMs : 0 }));
  const slowest = entries.map(([file, ms]) => ({ file, ms })).sort((a, b) => b.ms - a.ms || a.file.localeCompare(b.file)).slice(0, top);
  return { totalMs, fileCount: entries.length, groups, slowest };
}

/** The summary as lines: the run's wall time and the sum of file times, one line per group, then the slowest files. */
export function formatSummary(summary: Summary, wallMs: number): string[] {
  const seconds = (ms: number): string => (ms / 1000).toFixed(1);
  const lines = [`wall time ${seconds(wallMs)} s; ${summary.fileCount} files, ${seconds(summary.totalMs)} CPU-seconds in all`, "", "group | CPU-seconds | files | share"];
  for (const group of summary.groups) lines.push(`${group.name} | ${seconds(group.ms)} | ${group.files} | ${Math.round(group.share * 100)}%`);
  lines.push("", `${summary.slowest.length} slowest files`);
  for (const { file, ms } of summary.slowest) lines.push(`${seconds(ms).padStart(7)} s  ${file}`);
  return lines;
}
