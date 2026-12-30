// What a choice asks of the other player's cards in two-handed play, as pure functions (use-other-choice.ts is the hook; docs/design-system-table.md, The other player's window).
import type { SeatCast } from "./seats.ts";
import type { Words } from "../../../ui/words/index.ts";
import type { Sheet, SheetNames } from "../sheet-types.ts";
import { marked, tappable, type Choice, type Dock } from "../table-choice.ts";

/** What the icon and the window read. `seat`: the player not asked now, or null when no window can open (they are out of the game). `hot`: their cards the open choice can use, in the window's order. */
export type OtherChoice = { seat: number | null; cast: SeatCast; hot: readonly string[] };

const NONE: readonly string[] = [];

/** The cards of the other player the sheet asks about, which the asked player's own table does not draw. */
export function hotCards(sheet: Sheet, cast: SeatCast, onOwn: (cardId: string) => boolean): readonly string[] {
  const asked = tappable(sheet);
  const hot = [...cast.enemies, ...cast.characters].filter((id) => asked.has(id) && !onOwn(id));
  return hot.length > 0 ? hot : NONE;
}

/** Whether every card the sheet asks about is with the other player: the table then draws none of them, so it dims nothing (highlight-of.ts). */
export const allElsewhere = (sheet: Sheet, hot: readonly string[]): boolean => hot.length > 0 && hot.length === tappable(sheet).size;

/**
 * The dock's sentence while the window is closed: which card is with the other player, and to open their window. Once a card is picked, or picked already as the moment's only answer, it names the picked
 * cards that are theirs, since the table shows no mark on them. None in an action window, where the icon alone says it.
 */
export function otherNote(at: { sheet: Sheet; choice: Choice; other: OtherChoice | null; names: SheetNames }, w: Words): string | null {
  const { sheet, choice, other, names } = at;
  if (other?.seat == null || sheet.kind === "window") return null;
  const picked = marked(sheet, choice);
  const cards = picked.size === 0 ? other.hot : other.hot.filter((id) => picked.has(id));
  const [first] = cards;
  const player = other.seat + 1;
  if (first == null) return null;
  return cards.length === 1 ? w.opOne({ name: names.card(first), player }) : w.opMany({ count: cards.length, player });
}

/**
 * Where the dock says it: in place of the line that says how to pick, Beginner hints on or off, since no card of the table may glow. `note` is the sentence when the button waits for nothing (a defense may
 * be left out, or the card is picked): it leads the dock's note.
 */
export function windowDock(dock: Dock, whose: string | null): { dock: Dock; note: string | null } {
  if (whose == null || dock.howTo !== true) return { dock, note: whose };
  const { quiet: _quiet, ...rest } = dock;
  return { dock: { ...rest, why: whose }, note: null };
}

/** The table's own cards, and those the other player's window draws (`drawn`). */
export const orInWindow = (onOwn: (cardId: string) => boolean, drawn: ReadonlySet<string>): ((cardId: string) => boolean) => (drawn.size === 0 ? onOwn : (id) => onOwn(id) || drawn.has(id));

/** The words of a card's row in the sheet ("Gimli · 2 damage"), or null when the sheet lists no such row. */
export function optionLabel(sheet: Sheet, cardId: string): string | null {
  return sheet.kind === "pick" || sheet.kind === "multi" ? (sheet.options.find((item) => item.id === cardId)?.label ?? null) : null;
}
