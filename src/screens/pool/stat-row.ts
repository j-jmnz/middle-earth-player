// How a card's stats share their row (docs/design-system.md, Card): all on one row while every word
// fits beside the others, else on even rows whose columns hold the longest word, so a long language (Willenskraft, Verteidigung) takes a
// second row and no word breaks inside itself. The widths are an estimate from the letters, rounded up, so nothing is measured first.
import { textSize } from "../../ui/ui-scale.ts";

/** A stat's word in Medium's points, and the least it is drawn at: 12 pt, read at a glance under its number. */
const WORD = 13;
const WORD_LEAST = 12;
/** The widest a Barlow Semi Condensed letter runs on average over a stat's word, in ems. */
const LETTER = 0.52;
/** The room at each side of a stat's word, in Medium's points. */
export const STAT_PAD = 4;

/** The size a stat's word is drawn at. */
export function statWordSize(s: number): number {
  return Math.max(WORD_LEAST, textSize(s, WORD));
}

/** How many stats stand on a row of `room` points: all of them, or the most that leaves even rows with the longest word whole. */
export function statColumns(words: readonly string[], room: number, s: number, fontScale = 1): number {
  if (words.length <= 1 || room <= 0) return Math.max(1, words.length);
  const width = (text: string) => text.length * LETTER * statWordSize(s) * fontScale + 2 * STAT_PAD * s;
  const widths = words.map(width);
  if (widths.reduce((sum, width) => sum + width, 0) <= room) return words.length;
  // A stat of several words (Puntos de impacto) may wrap between them, so a column holds the longest one alone.
  const fit = Math.max(1, Math.floor(room / Math.max(...words.flatMap((word) => word.split(" ")).map(width))));
  return Math.min(Math.ceil(words.length / 2), fit);
}
