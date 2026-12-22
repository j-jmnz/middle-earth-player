// The columns of the deck editor outside compact (docs/design-system.md, Deck builder): how many cards its grid holds across, and how a
// large window with room splits into one view. Pure, so a test reads it in Node.
import { PANE_GAP, columnsFor, type SizeClass } from "../../../ui/size-class";
import { MIN_MAIN } from "../../nav/split-columns";

/** The target width of a card in the editor's grid beside the deck's head, and the gap between two, in logical points. */
const CARD_TARGET = 150;
const CARD_GAP = 14;

/**
 * Cards across the editor's grid: three on a phone, six on a tablet in portrait, and beside the head as many of about 150 as the grid's
 * measured width holds (`width`, screen points at the UI scale `s`), never under three.
 */
export function editorGridColumns(size: SizeClass, width: number, s = 1): number {
  if (size === "compact") return 3;
  if (size === "medium") return 6;
  return columnsFor(width, CARD_TARGET, CARD_GAP, s, 3);
}

const GLANCE = { min: 300, max: 360, share: 0.24 };
const LIST = { min: 320, max: 380, share: 0.27 };

export type OneViewColumns = { glance: number; list: number; gap: number };

/**
 * The one view of a large window: the deck's head at the left, the pool in the middle and the deck's list at the right. The two side
 * columns' widths in screen points, or null while `width` (the editor's room) would leave the pool under 400 (split-columns.ts).
 */
export function oneViewColumns(width: number, s = 1): OneViewColumns | null {
  const room = width / s;
  if (room < GLANCE.min + LIST.min + MIN_MAIN + 2 * PANE_GAP) return null;
  const column = ({ min, max, share }: typeof GLANCE) => Math.floor(Math.min(max, Math.max(min, room * share)) * s);
  return { glance: column(GLANCE), list: column(LIST), gap: PANE_GAP * s };
}
