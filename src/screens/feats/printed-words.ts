// The words and the model of the Achievements part (docs/design-system-feats.md, Achievements): what each booklet's sheet shows, line by line, from the printed achievements, the ones the device holds and the
// scenarios the player has reached. The names and texts are the booklet's, quoted. Pure, so a test reads them.
import { ACHIEVEMENTS, PRINTED_LISTS, type Achievement, type PrintedList } from "../../campaign/achievements/catalogue";
import { isShown } from "../../campaign/achievements/late";
import { READINGS } from "../../campaign/achievements/readings";
import type { IconName } from "../../ui/icon-map";
import { TABLES, wordsNow, type Words } from "../../ui/words";


// The English of the by-hand word, which the tests read; the screen reader hears the table's (`ftByHand`, `dockDone`).
export const BY_HAND_WORDS = TABLES.en.ftByHand;

/** The line under a list's name: how many of its lines are done, with no total. */
export const doneLine = (done: number, w: Words = wordsNow()): string => w.ftDoneLine({ done });

/** One line of a sheet: the printed name and text, whether the device holds it, and whether the player ticks it. */
export type PrintedRow = { id: string; name: string; text: string; done: boolean; byHand: boolean };

export type PrintedSheet = { list: PrintedList; done: number; rows: readonly PrintedRow[]; campaignRows: readonly PrintedRow[] };

/** A booklet's sheet: its lines in the printed order, a line that names a late card left out until its scenario is reached, and the Campaign-only lines apart. */
export function printedSheet(list: PrintedList, held: ReadonlySet<string>, reached: ReadonlySet<string>): PrintedSheet {
  const own = ACHIEVEMENTS.filter((one) => one.list === list.id);
  const row = (one: Achievement): PrintedRow => ({ id: one.id, name: one.name, text: one.text, done: held.has(one.id), byHand: READINGS[one.id]?.kind === "hand" });
  const shown = own.filter((one) => isShown(one.id, reached, held.has(one.id)));
  return { list, done: own.filter((one) => held.has(one.id)).length, rows: shown.filter((one) => one.part === "list").map(row), campaignRows: shown.filter((one) => one.part === "campaign").map(row) };
}

/** The sheets of every booklet, in the order of the lists. */
export const printedSheets = (held: ReadonlySet<string>, reached: ReadonlySet<string>): PrintedSheet[] => PRINTED_LISTS.map((list) => printedSheet(list, held, reached));

/** What a screen reader hears for a line: the name, the text, whether it is done and, for a line to tick, that the player does. */
export const rowLabel = (row: PrintedRow, w: Words = wordsNow()): string => `${row.name}. ${spokenText(row.text, w)} ${row.done ? w.dockDone : w.a11yNotDone}.${row.byHand ? ` ${w.ftByHand}.` : ""}`;

/** What a screen reader hears for a list's row and the sheet's head. */
export const listLabel = (list: PrintedList, done: number, w: Words = wordsNow()): string => w.a11yListLabel({ name: list.name, done: doneLine(done, w) });

// The icons the booklet's text prints as private-use glyphs (the MEC111 icon font: the Sailing success symbol and the Heading's rain step).
const GLYPH_ICONS: Readonly<Record<number, IconName>> = { 0xf2090: "sailingSuccess", 0xf2093: "headingRain" };
const glyphWords = (w: Words): Readonly<Record<number, string>> => ({ 0xf2090: w.a11ySailingSuccess, 0xf2093: w.a11yRainHeading });

export type TextPart = { kind: "text"; text: string } | { kind: "icon"; name: IconName; word: string };

/** A printed text cut at its icon glyphs, so the screen draws each icon in its place. */
export function textParts(text: string, w: Words = wordsNow()): TextPart[] {
  const words = glyphWords(w);
  const parts: TextPart[] = [];
  let run = "";
  for (const char of text) {
    const icon = GLYPH_ICONS[char.codePointAt(0) ?? 0];
    if (icon == null) {
      run += char;
      continue;
    }
    if (run) parts.push({ kind: "text", text: run });
    run = "";
    parts.push({ kind: "icon", name: icon, word: words[char.codePointAt(0) ?? 0] ?? "" });
  }
  if (run) parts.push({ kind: "text", text: run });
  return parts;
}

/** The spoken form of a printed text: each icon as its word. */
export const spokenText = (text: string, w: Words = wordsNow()): string => textParts(text, w).map((part) => (part.kind === "text" ? part.text : part.word)).join("");
