// The words and the model of the Printed lists part (docs/design-system-feats.md, Printed lists): what each booklet's sheet shows, line by line, from the printed achievements, the ones the device holds and the
// scenarios the player has reached. The names and texts are the booklet's, quoted. Pure, so a test reads them.
import { ACHIEVEMENTS, PRINTED_LISTS, type Achievement, type PrintedList } from "../../campaign/achievements/catalogue";
import { isShown } from "../../campaign/achievements/late";
import { READINGS } from "../../campaign/achievements/readings";
import type { IconName } from "../../ui/icon-map";

export const LIST_EYEBROW = "Achievement list";
export const CAMPAIGN_ONLY_HEAD = "Campaign-only Achievements";
export const BY_HAND_WORDS = "You tick this one by hand";
export const DONE_WORD = "Done";
export const LISTS_NOTE = "As printed in the campaign booklet";

/** The line under a list's name: how many of its lines are done, with no total. */
export const doneLine = (done: number): string => `${LISTS_NOTE} · ${done} done`;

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
export const rowLabel = (row: PrintedRow): string => `${row.name}. ${spokenText(row.text)} ${row.done ? DONE_WORD : "Not done"}.${row.byHand ? ` ${BY_HAND_WORDS}.` : ""}`;

/** What a screen reader hears for a list's row and the sheet's head. */
export const listLabel = (list: PrintedList, done: number): string => `${list.name} achievement list. ${doneLine(done)}`;

// The icons the booklet's text prints as private-use glyphs (the MEC111 icon font: the Sailing success symbol and the Heading's rain step).
const GLYPH_ICONS: Readonly<Record<number, IconName>> = { 0xf2090: "sailingSuccess", 0xf2093: "headingRain" };
const GLYPH_WORDS: Readonly<Record<number, string>> = { 0xf2090: "Sailing success symbol", 0xf2093: "Rain heading" };

export type TextPart = { kind: "text"; text: string } | { kind: "icon"; name: IconName; word: string };

/** A printed text cut at its icon glyphs, so the screen draws each icon in its place. */
export function textParts(text: string): TextPart[] {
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
    parts.push({ kind: "icon", name: icon, word: GLYPH_WORDS[char.codePointAt(0) ?? 0] ?? "" });
  }
  if (run) parts.push({ kind: "text", text: run });
  return parts;
}

/** The spoken form of a printed text: each icon as its word. */
export const spokenText = (text: string): string => textParts(text).map((part) => (part.kind === "text" ? part.text : part.word)).join("");
