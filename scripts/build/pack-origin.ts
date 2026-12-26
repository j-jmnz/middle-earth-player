// Which catalog cards a pack bundles a picture of (docs/architecture.md, Web app, Pictures). A fan-made card (the catalog's `origin` column holds its publisher's id) is never bundled by a pack
// and never read from the asset mirror: its picture lives in the publisher's own bucket and a player downloads it on request (scripts/webapp/fan-made-pictures.ts). Only a full build adds them,
// after the pack (pack-full.ts). Pure, so pack-scans.test.ts holds it with a fixture card.

/** The part of a catalog card row this decision reads. */
export type PackRow = { code: string; origin: string | null };

/** Whether a pack bundles the card's picture: only a card with no origin. */
export const isBundled = (card: Pick<PackRow, "origin">): boolean => card.origin === null;

/** The rows a pack goes through, and the number of fan-made ones it leaves out. */
export function bundledRows<T extends Pick<PackRow, "origin">>(rows: readonly T[]): { rows: T[]; left: number } {
  const kept = rows.filter(isBundled);
  return { rows: kept, left: rows.length - kept.length };
}
