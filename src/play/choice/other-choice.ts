// What a choice asks of the other player's cards in two-handed play, as pure functions (use-other-choice.ts is the hook; docs/design-system-table.md, The other player's window).
import type { SeatCast } from "../store/other-player.ts";
import type { Words } from "../../ui/words/index.ts";
import type { Sheet, SheetNames } from "./sheet-types.ts";
import { tappable, type Dock } from "./table-choice.ts";

/** What the icon and the window read. `seat`: the player not asked now, or null when no window can open (they are out of the game). `hot`: their cards the open choice can use, in the window's order. */
export type OtherChoice = { seat: number | null; cast: SeatCast; hot: readonly string[] };

const NONE: readonly string[] = [];

/** The cards of the other player the sheet asks about, which the asked player's own table does not draw. */
export function hotCards(sheet: Sheet, cast: SeatCast, onOwn: (cardId: string) => boolean): readonly string[] {
  const asked = tappable(sheet);
  const hot = [...cast.enemies, ...cast.characters].filter((id) => asked.has(id) && !onOwn(id));
  return hot.length > 0 ? hot : NONE;
}

/** The dock's sentence while the window is closed and nothing is picked: which card is with the other player, and to open their window. None in an action window, where the icon alone says it. */
export function otherNote(sheet: Sheet, seat: number | null, hot: readonly string[], names: SheetNames, w: Words): string | null {
  const [first] = hot;
  if (seat == null || first == null || sheet.kind === "window") return null;
  return hot.length === 1 ? w.opOne({ name: names.card(first), player: seat + 1 }) : w.opMany({ count: hot.length, player: seat + 1 });
}

/** Where the dock says it: in place of "Tap a glowing card" over a button that waits for a pick, Beginner hints on or off, since no card of the table may glow. `note` is the sentence when the button waits for nothing (a defense may be left out): it leads the note. */
export function windowDock(dock: Dock, whose: string | null, w: Words): { dock: Dock; note: string | null } {
  if (whose == null || dock.why !== w.dockPickGlow) return { dock, note: whose };
  const { quiet: _quiet, ...rest } = dock;
  return { dock: { ...rest, why: whose }, note: null };
}

/** The table's own cards, and those the other player's window draws (`drawn`). */
export const orInWindow = (onOwn: (cardId: string) => boolean, drawn: ReadonlySet<string>): ((cardId: string) => boolean) => (drawn.size === 0 ? onOwn : (id) => onOwn(id) || drawn.has(id));
