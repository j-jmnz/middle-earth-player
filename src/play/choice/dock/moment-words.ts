// What the dock says at a moment, over its buttons and beside its title (docs/design-system-table.md, Command column): the plain dock and header of table-choice.ts with what the player's settings, a
// screen reader, the pause and the other player's window change in them. Pure; use-table-choice.ts calls it.
import type { TableSettings } from "../../../ui/table-settings.ts";
import type { Words } from "../../../ui/words/index.ts";
import { otherNote, windowDock, type OtherChoice } from "../other/other-choice.ts";
import { readerDock } from "../reader-moment.ts";
import type { Sheet, SheetNames } from "../sheet-types.ts";
import type { Choice, Dock, DockReason, headerOf } from "../table-choice.ts";
import { withConfirmTime } from "./one-press.ts";
import { withReason } from "./pause-dock.ts";
import { notedHeader } from "./words.ts";

export type MomentWords = {
  sheet: Sheet;
  choice: Choice;
  names: SheetNames;
  dock: Dock;
  header: ReturnType<typeof headerOf>;
  confirmTime: TableSettings["confirmTime"];
  readerMode: boolean;
  // Beginner hints is on, or a reader hears the table: the words that say how to answer stay.
  howTo: boolean;
  stopsOn: boolean;
  reason: DockReason | null;
  // The note of a commit that holds only so many characters (commit-limit.ts).
  limit: string | null;
  // The other player of a two-handed game, while the dock says which of the moment's cards are with them; null when the window shows them, or the options are listed over the table.
  other: OtherChoice | null;
};

export function momentWords(at: MomentWords, w: Words): { dock: Dock; header: MomentWords["header"] } {
  const { sheet, readerMode } = at;
  // No card glows on a reader's table: the sentence under a waiting primary names the list instead (reader-moment.ts, readerDock).
  const said = windowDock(readerDock(withConfirmTime(at.dock, at.confirmTime, w), sheet, readerMode), otherNote(at, w));
  const noted = notedHeader(at.header, sheet, { readerMode, howTo: at.howTo });
  const note = [said.note, noted.note, at.limit].filter(Boolean).join(" ") || null;
  // While stops are on, the eyebrow says so first (a long eyebrow is cut at its end): the table passes some windows.
  const step = at.stopsOn ? `Pauses on, ${noted.step}` : noted.step;
  return { dock: withReason(said.dock, at.reason), header: { ...noted, step, note } };
}
