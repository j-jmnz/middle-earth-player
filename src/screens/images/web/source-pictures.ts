// A fan-made source's Card pictures row on the web app's Scenarios tab (campaign/fan-made-pictures.canvaskit.tsx), pure: the source's campaigns as one Storage row. Its counts are the sum of its
// campaigns' rows (count.ts), and its kept state the strongest of theirs: kept while any of them is, stopped while any is and none is kept, else none.
import type { Keep } from "../storage/plan";
import type { RowCount } from "../storage/rows";

/** The campaigns of a publisher, in the order the build lists them (`origins` maps a fan-made campaign's id to its publisher's id). */
export const campaignsOf = (origins: Readonly<Record<string, string>>, publisher: string): string[] => Object.keys(origins).filter((id) => origins[id] === publisher);

/** The source's rows as one row named `id`. */
export function sumRows(id: string, rows: readonly RowCount[]): RowCount {
  const sum = (field: "held" | "total" | "heldBytes" | "totalBytes" | "wanted") => rows.reduce((total, row) => total + row[field], 0);
  return { id, held: sum("held"), total: sum("total"), heldBytes: sum("heldBytes"), totalBytes: sum("totalBytes"), wanted: sum("wanted") };
}

/** The kept state of several groups as one. */
export function keepOfAll(keeps: readonly Keep[]): Keep {
  if (keeps.includes("kept")) return "kept";
  return keeps.includes("stopped") ? "stopped" : "none";
}
