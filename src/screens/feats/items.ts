// The flat items of the Feats list (docs/design-system-feats.md, Feats screen): Latest, a section head for each tier, its shelf of earned feats in lines, its rows of feats ahead, Show more, the closed
// Nightmare row, Clear filters and the empty line. A filter only hides sections and rows: the order is the catalogue's and nothing sorts. Pure.
import { TIERS, type Feat, type Tier } from "../../campaign/feats/catalogue";
import type { KindOption, ShowOption } from "./words";

export type FeatItem =
  | { type: "latest"; id: string; featId: string }
  | { type: "head"; id: string; tier: Tier; earned: number }
  | { type: "shelf"; id: string; tier: Tier; featIds: readonly string[] }
  | { type: "row"; id: string; featId: string; tier: Tier; at: number; afterShelf: boolean }
  | { type: "more"; id: string; tier: Tier; count: number }
  | { type: "closed"; id: string }
  | { type: "clear"; id: string }
  | { type: "empty"; id: string }
  | { type: "none"; id: string };

export type ItemsInput = {
  catalogue: readonly Feat[];
  // The ids earned, in the order earned.
  earnedOrder: readonly string[];
  show: ShowOption;
  kind: KindOption;
  // The shelf's cells in a line.
  columns: number;
  // The tiers whose Show more was pressed, and whether the closed Nightmare row was opened.
  expanded: ReadonlySet<Tier>;
  nightmareOpen: boolean;
  nightmareWon: boolean;
};

/** Rows a section shows before Show more. */
export const ROWS_SHOWN = 3;

/** Whether a filter is set. */
export const filtered = (show: ShowOption, kind: KindOption): boolean => show !== "all" || kind !== "every";

function chunks<T>(list: readonly T[], size: number): T[][] {
  const lines: T[][] = [];
  for (let at = 0; at < list.length; at += size) lines.push(list.slice(at, at + size));
  return lines;
}

/** The items of the list for the filters, in screen order. */
export function featItems(input: ItemsInput): FeatItem[] {
  const { catalogue, earnedOrder, show, kind, columns, expanded, nightmareOpen, nightmareWon } = input;
  const set = filtered(show, kind);
  const items: FeatItem[] = [];
  const earnedSet = new Set(earnedOrder);
  const latest = earnedOrder[earnedOrder.length - 1];
  if (!set) items.push(latest == null ? { type: "none", id: "latest-none" } : { type: "latest", id: "latest", featId: latest });
  for (const tier of TIERS) {
    if (kind !== "every" && kind !== tier) continue;
    const ofTier = catalogue.filter((feat) => feat.tier === tier);
    const earned = earnedOrder.filter((id) => ofTier.some((feat) => feat.id === id));
    const ahead = ofTier.filter((feat) => !earnedSet.has(feat.id));
    // The Nightmare section is one closed row until a Nightmare win, or until the player opens it. A filter that asks for it opens it.
    if (tier === "nightmare" && !nightmareWon && !nightmareOpen && !set) {
      items.push({ type: "closed", id: "closed-nightmare" });
      continue;
    }
    const shelf = show === "ahead" ? [] : earned;
    const rows = show === "earned" ? [] : ahead;
    if (set && shelf.length === 0 && rows.length === 0) continue;
    items.push({ type: "head", id: `head-${tier}`, tier, earned: earned.length });
    chunks(shelf, columns).forEach((line, at) => items.push({ type: "shelf", id: `shelf-${tier}-${at}`, tier, featIds: line }));
    // A filtered section shows all its rows; an unfiltered one the first three and Show more for the rest.
    const open = set || expanded.has(tier) || rows.length <= ROWS_SHOWN;
    (open ? rows : rows.slice(0, ROWS_SHOWN)).forEach((feat, at) => items.push({ type: "row", id: `row-${feat.id}`, featId: feat.id, tier, at, afterShelf: shelf.length > 0 }));
    if (!open) items.push({ type: "more", id: `more-${tier}`, tier, count: rows.length - ROWS_SHOWN });
  }
  // An empty result says so in one line; Clear filters stands under every filtered list.
  if (set && items.length === 0) items.push({ type: "empty", id: "empty" });
  if (set) items.push({ type: "clear", id: "clear" });
  return items;
}
