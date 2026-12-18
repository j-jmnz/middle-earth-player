// The online games' figures of the owner's statistics page (owner-online.ts): how each dealt online game ended, as the room server told the stats Worker (stats/online.ts). Pure, so the tests read it in
// Node; bundled into the page's script (owner-client.generated.ts).
import type { OwnerOnline } from "../stats/owner-types.ts";
import { dayShift } from "./owner-model.ts";

/** The end kinds by how a game ended: finished (won, lost, resigned) or not (the rest). */
export const FINISHED: ReadonlySet<string> = new Set(["won", "lost", "resigned"]);

/** The words for each end kind (stats/online.ts, `ONLINE_ENDS`), in the order the page lists them. */
export const END_WORDS: readonly [kind: string, words: string][] = [
  ["won", "Won"],
  ["lost", "Lost"],
  ["resigned", "Resigned"],
  ["stopped", "Stopped on a difference"],
  ["taken", "Seat taken over"],
  ["ended", "Ended after a give-up"],
  ["abandoned", "Abandoned"],
];

export function endWords(kind: string): string {
  return END_WORDS.find(([key]) => key === kind)?.[1] ?? kind;
}

/** The ends on or after `from` ("" for every day). */
export function onlineIn(ends: readonly OwnerOnline[], from: string): OwnerOnline[] {
  return from === "" ? [...ends] : ends.filter((end) => end.day >= from);
}

/** How many ends of each kind, in the page's order, with the lost ones split by cause. Kinds with none are left out. */
export function endRows(ends: readonly OwnerOnline[]): { key: string; label: string; n: number }[] {
  const rows: { key: string; label: string; n: number }[] = [];
  for (const [kind, words] of END_WORDS) {
    const some = ends.filter((end) => end.end === kind);
    if (some.length === 0) continue;
    if (kind !== "lost") {
      rows.push({ key: kind, label: words, n: some.length });
      continue;
    }
    const causes = new Map<string, number>();
    for (const end of some) causes.set(end.cause ?? "not known", (causes.get(end.cause ?? "not known") ?? 0) + 1);
    for (const [cause, n] of [...causes].sort((a, b) => b[1] - a[1])) rows.push({ key: `lost:${cause}`, label: `${words}: ${cause}`, n });
  }
  return rows;
}

/** Each day from `from` to `to`, with its won, lost or resigned, and unfinished games. */
export function onlineSeries(ends: readonly OwnerOnline[], from: string, to: string): { key: string; won: number; lost: number; open: number }[] {
  const days = new Map<string, { key: string; won: number; lost: number; open: number }>();
  for (let day = from; day <= to; day = dayShift(day, 1)) days.set(day, { key: day, won: 0, lost: 0, open: 0 });
  for (const end of ends) {
    const row = days.get(end.day);
    if (!row) continue;
    if (end.end === "won") row.won += 1;
    else if (FINISHED.has(end.end)) row.lost += 1;
    else row.open += 1;
  }
  return [...days.values()];
}

/** Games and wins by one field, the most games first. */
export function onlineRates(ends: readonly OwnerOnline[], keyOf: (end: OwnerOnline) => string): { key: string; games: number; wins: number }[] {
  const rows = new Map<string, { key: string; games: number; wins: number }>();
  for (const end of ends) {
    const key = keyOf(end);
    const row = rows.get(key) ?? { key, games: 0, wins: 0 };
    rows.set(key, { key, games: row.games + 1, wins: row.wins + (end.end === "won" ? 1 : 0) });
  }
  return [...rows.values()].sort((a, b) => b.games - a.games || a.key.localeCompare(b.key));
}
