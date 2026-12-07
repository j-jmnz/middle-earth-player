// The table's keyboard shortcuts on the web and the desktop (docs/design-system-table.md, Pointer and keys). The phone's map (src/ui/key-shortcuts.ts) has Escape and
// Undo; a computer adds Space for the dock's primary, 1 to 9 for its other answers in order, ? for the list of shortcuts, S for the Pauses panel, and the arrows for the hand: Left and Right
// raise it and move along its cards, and while a key holds it open Enter does what a click on the raised card does (it opens the card's Play sheet, its payment
// guessed), Up shows it large, and Down or Escape lowers the hand. The Enter after the one that opened a Play sheet is its confirm: it presses the dock's primary, so
// Enter, Enter plays the card, a pick and a confirm as docs/brief.md (Screens, Table) asks, never one key that sends. Keyboard shortcuts off (key-prefs.ts) turns every one of them off but Escape and Ctrl+Z or Cmd+Z: WCAG 2.1.4 (Character Key Shortcuts) asks it of the single
// character keys, and the arrows go with them so the setting means one thing.
import { keyAction, type KeyInput } from "../key-shortcuts.ts";

// What a key does to the drawn hand (play/canvas/web/hand-keys.ts runs it).
export type HandAct = "prev" | "next" | "play" | "look" | "close";
export type TableKey = { kind: "escape" } | { kind: "undo" } | { kind: "unlook" } | { kind: "primary" } | { kind: "button"; index: number } | { kind: "help" } | { kind: "stops" } | { kind: "hand"; act: HandAct } | { kind: "confirm" };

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
  const phone = keyAction(event);
  if (phone === "escape") return { kind: "escape" };
  const chord = event.ctrlKey === true || event.metaKey === true;
  if (phone === "undo") return chord || shortcuts ? { kind: "undo" } : null;
  if (!shortcuts || event.repeat === true || event.altKey === true || chord) return null;
  // ? is Shift with / on most layouts, so Shift is allowed for it and nowhere else.
  if (event.key === "?") return { kind: "help" };
  if (event.shiftKey === true) return null;
  if (event.key === "s" || event.key === "S") return { kind: "stops" };
  if (event.key === " ") return { kind: "primary" };
  const digit = /^[1-9]$/.test(event.key) ? Number(event.key) : 0;
  return digit > 0 ? { kind: "button", index: digit - 1 } : null;
}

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

export type Shortcut = { keys: string; does: string; switchable: boolean };

// The list the table's ? sheet and Settings show, in this order. `switchable` marks a key the Keyboard shortcuts setting turns off.
export const SHORTCUTS: readonly Shortcut[] = [
  { keys: "Space", does: "Presses the main button of the dock: confirm, pass or the next step. If the button asks for a second press, press Space again.", switchable: true },
  { keys: "1 to 9", does: "Presses one of the other buttons of the dock, in order from the left, such as Skip to the next pause or Cancel.", switchable: true },
  { keys: "Left / Right", does: "Raises the hand and moves along its cards.", switchable: true },
  { keys: "Enter", does: "While the arrows hold the hand up: opens the raised card, as a click does. Press Enter again to play it.", switchable: true },
  { keys: "Up arrow", does: "Shows the raised card large, also when the mouse raised it. While a card is shown large, closes it.", switchable: true },
  { keys: "Down arrow", does: "Lowers the hand. Escape does it too. While a card is shown large, closes it.", switchable: true },
  { keys: "Hold Alt (Option on a Mac)", does: "Shows the card under the pointer large. Let go to put it back.", switchable: true },
  { keys: "Z", does: "Undoes the last move.", switchable: true },
  { keys: "Ctrl+Z or Cmd+Z", does: "Undoes the last move.", switchable: false },
  { keys: "Escape", does: "Closes the top panel, menu or card.", switchable: false },
  { keys: "S", does: "Opens the Pauses panel, where you choose the steps the table pauses at.", switchable: true },
  { keys: "?", does: "Shows this list.", switchable: true },
];

// What the list says under the keys.
export const SHORTCUTS_NOTE = "A button that you move to with Tab keeps Enter and Space for itself. Space, the numbers and the arrows do nothing while an attack replay plays or a menu, panel or card is open. On the quest advance screen, Space is Continue. While a revealed card waits, Space is its Continue.";
export const SHORTCUTS_OFF_NOTE = "Keyboard shortcuts are off. Only Escape and Ctrl+Z or Cmd+Z work.";
export const SHORTCUTS_ON_WHERE = "Turn them on in Settings, Gameplay.";
