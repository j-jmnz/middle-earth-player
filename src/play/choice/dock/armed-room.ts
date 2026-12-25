// The room above the dock's buttons for the armed line (docs/design-system-table.md, Command column; phase 22). A caution names
// its loss in full, so the room is as many lines as the longest thing the dock's buttons can say when armed, held the same
// before and after any of them is armed: arming moves nothing. Pure: a character-per-line estimate of the dock's text width.

import type { ConfirmTimeOption } from "../../../ui/table-settings.ts";
import { wordsNow, type Words } from "../../../ui/words/index.ts";
import type { Dock, DockButton } from "../table-choice.ts";

// Label type is about 6.6 pt a character; the narrowest dock text (the 210 pt column) is 168 pt wide, so about 25 a line. 24 keeps a
// margin. The dock passes the characters its measured width holds (labelChars in dock/budget.ts); this is the default.
export const CHARS_PER_LINE = 24;
export const LINE_PX = 18;
// No line is held when nothing in the moment can be said there (no button arms, nothing waits): the room is the bar's alone.
export const MIN_LINES = 0;
export const MAX_LINES = 4;
// The bar that runs down under the text (2 pt) and the 2 pt of clear room under it, so it never touches the primary: 4 pt, reserved
// whether or not a button is armed, on a short phone's dock too.
export const BAR_PX = 4;
export const BAR_DENSE_PX = 4;
// The words a sheet's armed line leads with (`dockTapAgainLead`); a dense dock drops them from a consequence clause when that saves a line (`armedWords`):
// the line is accent and a bar runs down under the button, so it is plainly the second tap, and a screen reader hears the full line.

/** How many lines a greedy word wrap of `text` takes at `chars` characters a line. */
export function lineCount(text: string, chars: number = CHARS_PER_LINE): number {
  let lines = 1;
  let used = 0;
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const need = used === 0 ? word.length : used + 1 + word.length;
    if (used > 0 && need > chars) {
      lines += 1;
      used = word.length;
    } else used = need;
  }
  return lines + Math.max(0, Math.ceil((used === 0 ? 0 : used) / chars) - 1);
}

/** The lines the armed line holds for these texts (each armed button's words, what the primary waits for): the longest, up to MAX_LINES. */
export function armedLines(texts: readonly (string | null)[], chars: number = CHARS_PER_LINE): number {
  const most = Math.max(0, ...texts.map((text) => (text ? lineCount(text, chars) : 0)));
  return Math.min(MAX_LINES, Math.max(MIN_LINES, most));
}

/**
 * The height of the armed line's room, the bar's reserve included, at a UI `scale` (ui-scale.ts). `text` is the phone's font scale: the
 * lines are that much taller, the bar is not.
 */
export function armedRoom(lines: number, dense = false, scale = 1, text = 1): number {
  return (lines * LINE_PX * text + (dense ? BAR_DENSE_PX : BAR_PX)) * scale;
}

/**
 * The dock with each button that is not the primary naming itself in its armed line when the primary sends on its first press ("Tap Pass again: pass without it"),
 * so a player who reads "again" does not press the filled button that is not armed (a lone Response picked: Use). The room (`dockArmedLines`) then holds the longer words.
 */
export function nameArmed(dock: Dock, w: Words = wordsNow()): Dock {
  const { primary } = dock;
  if (primary == null || primary.arm) return dock;
  const named = (button: DockButton): DockButton => {
    if (!button.arm) return button;
    const said = button.armed;
    return { ...button, armed: said?.startsWith(w.dockTapAgainLead) ? `${w.dockTapNamedLead({ label: button.label })}${said.slice(w.dockTapAgainLead.length)}` : (said ?? w.dockTapNamed({ label: button.label })) };
  };
  return { ...dock, secondary: dock.secondary.map(named) };
}

/** What an armed button's line says: its caution or "Tap again: <label>", the lead-in dropped on a dense dock when that saves a line. */
export function armedSaid(button: DockButton, dense: boolean, chars: number = CHARS_PER_LINE, w: Words = wordsNow()): string {
  return armedWords(button.armed ?? w.dockArmedLabel({ label: button.label }), dense, chars, w);
}

/** What the dock says over its primary while no button is armed: why it is not ready, or that one tap sends the only choice. Null for nothing, and while the dock is quiet (Beginner hints off). */
export function waitingLine(dock: Dock, w: Words = wordsNow()): string | null {
  return dock.quiet === true ? null : lineOf(dock, w);
}

const lineOf = (dock: Dock, w: Words): string | null => dock.why ?? (dock.single ? w.dockOnlyChoice : null);

/** What a screen reader hears on a quiet dock's primary: its word and the line that is not drawn. Undefined when no line is left out. */
export function quietLabel(dock: Dock, w: Words = wordsNow()): string | undefined {
  const line = dock.quiet === true ? lineOf(dock, w) : null;
  return dock.primary && line ? `${dock.primary.label}. ${line}` : undefined;
}

/** The lines the dock's armed room holds for this moment: the longest thing its buttons can say when armed, or its waiting line. */
export function dockArmedLines(dock: Dock, dense: boolean, chars: number = CHARS_PER_LINE, w: Words = wordsNow()): number {
  const armed = [dock.primary, ...dock.secondary].map((button) => (button?.arm ? armedSaid(button, dense, chars, w) : null));
  return armedLines([...armed, waitingLine(dock, w)], chars);
}

// A consequence clause: it says what the second tap costs (a card that falls or is destroyed, the game lost), not just which button.
const CONSEQUENCE = /\b(falls|destroyed|is lost)\b/i;

/**
 * The armed line as the dense dock draws it: a full consequence clause that names a card or a loss ("Eagles of the Misty Mountains
 * falls and the game is lost") drops its "Tap again: " lead-in when that takes a line off, and is still in full. A bare label
 * ("Tap again: Leave undefended") and any other line keep it. A screen reader always hears the whole line.
 */
export function armedWords(text: string, dense: boolean, chars: number = CHARS_PER_LINE, w: Words = wordsNow()): string {
  if (!dense || !text.startsWith(w.dockTapAgainLead)) return text;
  const short = text.slice(w.dockTapAgainLead.length);
  return CONSEQUENCE.test(short) && lineCount(short, chars) < lineCount(text, chars) ? short : text;
}

// How long an armed button waits for its second tap, by the Confirming choices setting (table-settings.ts): Standard is 3 s, 10 s while a screen
// reader speaks; Long is 10 s; No limit waits until another button, a new pick or a new moment puts it back; One tap sends the plain answers
// at once (one-press.ts) and gives the rest, which name a loss, no limit. A timer, not a motion token.
export const ARM_MS = 3000;
export const ARM_LONG_MS = 10000;

/** The armed wait in milliseconds, or null for no limit. */
export function armMs(option: ConfirmTimeOption, reader: boolean): number | null {
  if (option === "none" || option === "once") return null;
  if (option === "long") return ARM_LONG_MS;
  return reader ? ARM_LONG_MS : ARM_MS;
}
