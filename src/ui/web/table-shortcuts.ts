// The table's keyboard shortcuts on the web and the desktop (docs/design-system-table.md, Pointer and keys). The phone's map (src/ui/key-shortcuts.ts) has Escape and
// Undo; a computer adds Space for the dock's primary, 1 to 9 for its other answers in order, and ? for the list of shortcuts. A single character key can be turned off
// (Keyboard shortcuts, key-prefs.ts; WCAG 2.1.4, Character Key Shortcuts): off leaves Escape and Ctrl+Z or Cmd+Z, which are not single characters.
import { keyAction, type KeyInput } from "../key-shortcuts.ts";

export type TableKey = { kind: "escape" } | { kind: "undo" } | { kind: "primary" } | { kind: "button"; index: number } | { kind: "help" };

// The dock has at most this many keyed answers besides the primary: the keys 1 to 9.
export const BUTTON_KEYS = 9;

/** What a key does at the table: null when it is not a shortcut, is held (a repeat), or is a single character with the shortcuts off. */
export function tableKey(event: KeyInput, shortcuts: boolean): TableKey | null {
  const phone = keyAction(event);
  if (phone === "escape") return { kind: "escape" };
  const chord = event.ctrlKey === true || event.metaKey === true;
  if (phone === "undo") return chord || shortcuts ? { kind: "undo" } : null;
  if (!shortcuts || event.repeat === true || event.altKey === true || chord) return null;
  // ? is Shift with / on most layouts, so Shift is allowed for it and nowhere else.
  if (event.key === "?") return { kind: "help" };
  if (event.shiftKey === true) return null;
  if (event.key === " ") return { kind: "primary" };
  const digit = /^[1-9]$/.test(event.key) ? Number(event.key) : 0;
  return digit > 0 ? { kind: "button", index: digit - 1 } : null;
}

/** The key that presses the dock's answer at `index` among its other answers, or null past the ninth. */
export function buttonKey(index: number): string | null {
  return index >= 0 && index < BUTTON_KEYS ? String(index + 1) : null;
}

export type Shortcut = { keys: string; does: string; single: boolean };

// The list the table's ? sheet and Settings show, in this order. `single` marks a key the Keyboard shortcuts setting turns off.
export const SHORTCUTS: readonly Shortcut[] = [
  { keys: "Space", does: "Presses the main button of the dock: confirm, pass or the next step. If the button asks for a second press, press Space again.", single: true },
  { keys: "1 to 9", does: "Presses one of the other buttons of the dock, in order from the left, such as Pass to stop or Cancel.", single: true },
  { keys: "Z", does: "Undo.", single: true },
  { keys: "Ctrl+Z or Cmd+Z", does: "Undo.", single: false },
  { keys: "Escape", does: "Closes the top panel, menu or card.", single: false },
  { keys: "?", does: "Shows this list.", single: true },
];

// What the list says under the keys.
export const SHORTCUTS_NOTE = "A button that you move to with Tab keeps Enter and Space for itself. Space and the numbers do nothing while a combat spotlight plays or a menu, panel or card is open. On the quest advance screen, Space is Continue.";
export const SHORTCUTS_OFF_NOTE = "Keyboard shortcuts are off: only Escape and Ctrl+Z or Cmd+Z work. Turn them on in Settings, Playing.";
