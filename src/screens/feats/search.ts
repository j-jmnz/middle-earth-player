// The Feats screen's search (docs/design-system-feats.md, Search): every word of the query must appear in the text it is read against, case, accents and punctuation ignored. Pure, so a test reads it.
import type { Feat } from "../../campaign/feats/catalogue";
import { wordsNow, type Words } from "../../ui/words";
import { searchFold, searchWords } from "../kit/fold";
import { spokenText, type PrintedRow, type PrintedSheet } from "./printed-words";
import { featName, featText } from "./words";

/** Whether every word of `query` appears in `texts`. An empty query (or one with no word) matches everything. */
export function matchesQuery(query: string, ...texts: readonly string[]): boolean {
  const words = searchWords(query);
  if (words.length === 0) return true;
  const haystack = searchFold(texts.join(" "));
  return words.every((word) => haystack.includes(word));
}

/** Whether the player has typed a query that searches. */
export const isSearching = (query: string): boolean => searchWords(query).length > 0;

/** A feat matches by its name and its description. */
export const featMatches = (feat: Feat, query: string, w: Words = wordsNow()): boolean => matchesQuery(query, featName(feat, w), featText(feat, w), feat.name);

/** An achievement's line matches by its printed name and its printed text (icons as their words). */
export const rowMatches = (row: PrintedRow, query: string): boolean => matchesQuery(query, row.name, spokenText(row.text));

/** The sheets with only the lines that match, each part kept apart; a sheet with no line left is dropped. A query with no word keeps every sheet whole. */
export function searchSheets(sheets: readonly PrintedSheet[], query: string): PrintedSheet[] {
  if (!isSearching(query)) return [...sheets];
  return sheets
    .map((sheet) => ({ ...sheet, rows: sheet.rows.filter((row) => rowMatches(row, query)), campaignRows: sheet.campaignRows.filter((row) => rowMatches(row, query)) }))
    .filter((sheet) => sheet.rows.length + sheet.campaignRows.length > 0);
}

/** How many lines the sheets hold. */
export const lineCount = (sheets: readonly PrintedSheet[]): number => sheets.reduce((sum, sheet) => sum + sheet.rows.length + sheet.campaignRows.length, 0);

/** The line under a search that finds nothing. */
export const noFeatMatch = (query: string, w: Words = wordsNow()): string => w.ftNoMatch({ query: query.trim() });
export const noAchievementMatch = (query: string, w: Words = wordsNow()): string => w.ftNoListMatch({ query: query.trim() });

/** What the polite live region says after the player stops typing: "3 feats match", "1 feat matches", "No feat matches". */
export const resultAnnouncement = (kind: "feat" | "achievement", count: number, w: Words = wordsNow()): string => (kind === "feat" ? w.a11yFeatsFound({ count }) : w.a11yListsFound({ count }));
