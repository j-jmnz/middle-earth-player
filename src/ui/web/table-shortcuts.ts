// The table's keyboard shortcuts on the web and the desktop (docs/design-system-table.md, Pointer and keys). The phone's map (src/ui/key-shortcuts.ts) has Escape and
// Undo; a computer adds Space for the dock's primary, 1 to 9 for its other answers in order, ? for the list of shortcuts, S for the Pauses panel, L for the Log panel, and the arrows for the hand: Left and Right
// raise it and move along its cards, and while a key holds it open Enter does what a click on the raised card does (it opens the card's Play sheet, its payment
// guessed), Up shows it large, and Down or Escape lowers the hand. Shift with Left or Right moves the raised card itself along the hand, which orders it and sends nothing. The Enter after the one that opened a Play sheet is its confirm: it presses the dock's primary, so
// Enter, Enter plays the card, a pick and a confirm as docs/brief.md (Screens, Table) asks, never one key that sends. Keyboard shortcuts off (key-prefs.ts) turns every one of them off but Escape and Ctrl+Z or Cmd+Z: WCAG 2.1.4 (Character Key Shortcuts) asks it of the single
// character keys, and the arrows go with them so the setting means one thing.
import { groupWord, wordsNow, type Words } from "../words/index.ts";
import { keyAction, type KeyInput } from "../key-shortcuts.ts";

// What a key does to the drawn hand (play/canvas/web/hand-keys.ts runs it).
export type HandAct = "prev" | "next" | "moveLeft" | "moveRight" | "play" | "look" | "close";
export type TableKey = { kind: "escape" } | { kind: "undo" } | { kind: "unlook" } | { kind: "primary" } | { kind: "button"; index: number } | { kind: "help" } | { kind: "stops" } | { kind: "log" } | { kind: "hand"; act: HandAct } | { kind: "confirm" };

// While a key holds the hand open: the keys that act on its raised card or lower it.
const HAND_OPEN: Readonly<Record<string, HandAct>> = { Enter: "play", ArrowUp: "look", ArrowDown: "close", Escape: "close" };

// The dock has at most this many keyed answers besides the primary: the keys 1 to 9.
export const BUTTON_KEYS = 9;

/**
 * What a key does at the table: null when it is not a shortcut, is held (a repeat; Left and Right may be held to run along the hand), or the shortcuts are off.
 * `handKeyed` is a hand a key holds open, `handOpen` a hand open at all (a key or the pointer).
 */
export function tableKey(event: KeyInput, shortcuts: boolean, handKeyed = false, enterConfirms = false, handOpen = false): TableKey | null {
  const plain = event.ctrlKey !== true && event.metaKey !== true && event.altKey !== true && event.shiftKey !== true;
  if (shortcuts && plain) {
    if (event.key === "Enter" && enterConfirms && !handKeyed && event.repeat !== true) return { kind: "confirm" };
    if (event.key === "ArrowLeft") return { kind: "hand", act: "prev" };
    if (event.key === "ArrowRight") return { kind: "hand", act: "next" };
    const act = handKeyed && (event.repeat !== true || event.key.startsWith("Arrow")) ? HAND_OPEN[event.key] : undefined;
    if (act) return { kind: "hand", act };
    // A hand the pointer opened takes Up (its lifted card, shown large) and leaves Enter, Down and Escape to the page.
    if (handOpen && event.key === "ArrowUp" && event.repeat !== true) return { kind: "hand", act: "look" };
    // Under a card preview an arrow up or down closes it as Escape does (the route decides whether a preview is open).
    if ((event.key === "ArrowUp" || event.key === "ArrowDown") && event.repeat !== true) return { kind: "unlook" };
  }
  // Shift with an arrow moves the hand's lifted card, whichever lifted it; with none lifted the key is the page's.
  if (shortcuts && handOpen && event.shiftKey === true && altFree(event) && (event.key === "ArrowLeft" || event.key === "ArrowRight")) return { kind: "hand", act: event.key === "ArrowLeft" ? "moveLeft" : "moveRight" };
  const phone = keyAction(event);
  if (phone === "escape") return { kind: "escape" };
  const chord = event.ctrlKey === true || event.metaKey === true;
  if (phone === "undo") return chord || shortcuts ? { kind: "undo" } : null;
  if (!shortcuts || event.repeat === true || event.altKey === true || chord) return null;
  // ? is Shift with / on most layouts, so Shift is allowed for it and nowhere else.
  if (event.key === "?") return { kind: "help" };
  if (event.shiftKey === true) return null;
  if (event.key === "s" || event.key === "S") return { kind: "stops" };
  if (event.key === "l" || event.key === "L") return { kind: "log" };
  if (event.key === " ") return { kind: "primary" };
  const digit = /^[1-9]$/.test(event.key) ? Number(event.key) : 0;
  return digit > 0 ? { kind: "button", index: digit - 1 } : null;
}

const altFree = (event: KeyInput): boolean => event.ctrlKey !== true && event.metaKey !== true && event.altKey !== true;

/** Whether Ctrl, Cmd and Shift are all up: the modifiers that turn an Alt into a chord, so the Alt look has nothing to do (`bareAlt` for a key; the pointer's move reads it too). */
export function altAlone(event: Pick<KeyInput, "ctrlKey" | "metaKey" | "shiftKey">): boolean {
  return event.ctrlKey !== true && event.metaKey !== true && event.shiftKey !== true;
}

/** Whether a key event is Alt (Option on a Mac) pressed or let go alone: the key of the Alt look, with no Ctrl, Cmd or Shift beside it. */
export function bareAlt(event: KeyInput): boolean {
  return event.key === "Alt" && altAlone(event);
}

/** The key that presses the dock's answer at `index` among its other answers, or null past the ninth. */
export function buttonKey(index: number): string | null {
  return index >= 0 && index < BUTTON_KEYS ? String(index + 1) : null;
}

// `when`: the row is listed only while the setting is on or off (Undo's: Z and the chord as one row, the chord alone once Z is off).
export type Shortcut = { id: string; switchable: boolean; when?: "on" | "off" };
/** A row of the list as it is said: the key's name and what it does, in the words table given. */
export type ShortcutRow = { keys: string; does: string; switchable: boolean };

// The list the table's ? sheet and Settings show, in this order. `switchable` marks a key the Keyboard shortcuts setting turns off. The key names and what each does are the words table's (src/ui/words/messages/en/shortcuts.po), by id.
export const SHORTCUTS: readonly Shortcut[] = [
  { id: "space", switchable: true },
  { id: "digits", switchable: true },
  { id: "arrows", switchable: true },
  { id: "moveCard", switchable: true },
  { id: "enter", switchable: true },
  { id: "up", switchable: true },
  { id: "down", switchable: true },
  { id: "alt", switchable: true },
  { id: "z", switchable: true, when: "on" },
  { id: "ctrlZ", switchable: false, when: "off" },
  { id: "escape", switchable: false },
  { id: "pauses", switchable: true },
  { id: "log", switchable: true },
  { id: "help", switchable: true },
];

/** The list in the words table's language, with Keyboard shortcuts `on` or off. */
export function shortcutRows(on: boolean, w: Words = wordsNow()): readonly ShortcutRow[] {
  return SHORTCUTS.filter((row) => row.when == null || (row.when === "on") === on).map((row) => ({ keys: groupWord(w.shortcutKeys, row.id), does: groupWord(w.shortcutDoes, row.id), switchable: row.switchable }));
}
