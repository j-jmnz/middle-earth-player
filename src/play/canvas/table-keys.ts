// The table's keys on the web and the desktop (docs/design-system-table.md, Pointer and keys; imported by the web gate, table-canvas.tsx, only). React Native Web hands a key
// to a View only while a control inside it holds focus, and a click on the table's empty ground focuses nothing, so Escape and Z (src/ui/key-shortcuts.ts) did nothing
// until the player had tabbed in. One window listener sees every key; one that the table maps, pressed where the focus is outside the table's root, is sent to the
// root as the same key, and the root's own `onKeyDown` (screens/table/use-table-back.canvaskit.ts) runs it: the one path the phone's keyboard takes, so a key never runs
// twice (a key pressed inside the root reaches it by itself). Typing in a field is left alone, and so is a table hidden under a pushed screen (Settings, Rules, a card's
// details), which the web stack keeps mounted: a key there is the other screen's.
//
// Space, 1 to 9, ? and the hand's keys (src/ui/web/table-shortcuts.ts; the arrows only while the drawn hand takes keys, Enter, Down and Escape only while a key holds
// it open, Up while any open hand holds a lifted card) are taken before any control sees them, by a listener in the capture phase, and sent to the root marked as relayed:
// a click leaves the focus on the button it pressed, and without this the next Space would press that button again (the page's own Space would scroll it, too). A
// control the keyboard moved to keeps Space and Enter for itself. Which input moved the focus last is tracked here (a press of the pointer, or Tab),
// since Chrome counts any key press as keyboard focus (`:focus-visible`), the Space itself included. While the shortcut list is open (shortcut-sheet.tsx) Escape, ? and
// Space close it, Tab and Enter work its controls, and no other key reaches the table. L opens and closes the Log panel. The Pauses panel (chrome/pauses-panel.tsx) is a reading panel: S opens and closes it, Escape closes it as it closes any panel, and its controls take Tab, Enter and Space;
// the first-game question (stops-ask.tsx) closes on Escape, keeps Tab, and lets Enter and Space through only on one of its own controls; no other key reaches the table
// (so no arrow reaches the hand or a preview under the question). Escape, Undo and the arrows Up and Down, which close a card preview as Escape does, are not taken outside those layers:
// the root runs them, and `relays` sends one pressed outside the root to it as the same key. A bare Alt is taken too, for the desktop's menu bar (`altTaken`).
import { bareAlt, tableKey, type HandAct, type TableKey } from "../../ui/web/table-shortcuts.ts";
import type { KeyInput } from "../../ui/key-shortcuts.ts";
import { keyPrefs } from "../../ui/web/key-prefs.ts";
import { shortcutSheet } from "../../ui/web/shortcut-sheet-store.ts";
import { closeStopsAsk, stopsAskOpen } from "../../ui/web/stops-store.ts";
import { shown } from "../../ui/web/shown.ts";
import { endConfirm, handState } from "./web/hand-keys.ts";

// The table screen's root: the View that takes `onKeyDown` (screens/kit/chrome-frame.tsx), whose testID the web renders as `data-testid`.
const ROOT = '[data-testid="table"]';

type Target = { tagName?: unknown; isContentEditable?: unknown; matches?: (selector: string) => boolean };
type Root = { contains: (node: never) => boolean };
type Pressed = KeyInput & { defaultPrevented?: boolean; target?: unknown };

/** Whether a key pressed at this target is typed text (a field, a select, a rich-text box) and not a shortcut. */
export function typingIn(target: unknown): boolean {
  if (typeof target !== "object" || target === null) return false;
  const { tagName, isContentEditable } = target as Target;
  return isContentEditable === true || tagName === "INPUT" || tagName === "TEXTAREA" || tagName === "SELECT";
}

const inRoot = (target: unknown, root: Root): boolean => typeof target === "object" && target !== null && root.contains(target as never);
const shortcutsOn = (): boolean => keyPrefs.getState().prefs.shortcuts;
// A key of the dock or the list, which the capture listener takes; Escape, Undo and the arrow that closes a preview are the root's own.
const taken = (key: TableKey | null): boolean => key != null && key.kind !== "escape" && key.kind !== "undo" && key.kind !== "unlook";

// The drawn hand as the keys see it (web/hand-keys.ts, handState): whether one takes keys, and whether a key holds it open.
export type HandNow = { ready: boolean; keyed: boolean; open?: boolean; confirms?: boolean };
const NO_HAND: HandNow = { ready: false, keyed: false };

/** Whether Escape, Undo or an arrow up or down (which closes a card preview) is sent to the root: not already handled, not typing, and pressed outside the root. */
export function relays(event: Pressed, root: Root | null, shortcuts = true, hand: HandNow = NO_HAND): boolean {
  const key = tableKey(event, shortcuts, hand.keyed, hand.confirms === true, hand.open === true);
  if (root === null || event.defaultPrevented === true || key == null || taken(key) || typingIn(event.target)) return false;
  return !inRoot(event.target, root);
}

// A control that presses on Space (react-native-web's Pressable is a `div` with a role).
const CONTROL = ':is(button, a[href], [role="button"], [role="switch"], [role="checkbox"], [role="radio"], [role="tab"], [role="link"])';

/** Whether the key's target is a control the keyboard moved to: the last input that moved the focus was a key (`keyboardMoved`), and the target presses on Space. */
export function keyboardControl(target: unknown, keyboardMoved: boolean): boolean {
  if (!keyboardMoved || typeof target !== "object" || target === null) return false;
  const { matches } = target as Target;
  return typeof matches === "function" && matches.call(target, CONTROL);
}

// What the hand does with Left and Right, with or without Shift.
const MOVES: ReadonlySet<HandAct> = new Set(["prev", "next", "moveLeft", "moveRight"]);

/** Whether the key's target is a slider, which the arrows move. */
export function isSlider(target: unknown): boolean {
  if (typeof target !== "object" || target === null) return false;
  const { matches } = target as Target;
  return typeof matches === "function" && matches.call(target, '[role="slider"], [role="adjustable"]');
}

/** Whether a key moves the focus between the table's controls: Tab, with or without Shift (no table control moves it on an arrow). */
export function movesFocus(key: string): boolean {
  return key === "Tab";
}

/**
 * Whether Space, a number, ? or a hand key is taken from where it was pressed and sent to the root: not typing, a hand key only while a drawn hand takes keys, and
 * not Space or Enter on a control the keyboard moved to.
 */
export function takes(event: Pressed, root: Root | null, shortcuts = true, keyboardMoved = false, hand: HandNow = NO_HAND): boolean {
  const key = tableKey(event, shortcuts, hand.keyed, hand.confirms === true, hand.open === true);
  if (root === null || key == null || event.defaultPrevented === true || !taken(key) || typingIn(event.target)) return false;
  if (key.kind === "hand" && !hand.ready) return false;
  // A slider (a volume row) moves on the arrows itself.
  if (key.kind === "hand" && MOVES.has(key.act) && isSlider(event.target)) return false;
  const pressKey = key.kind === "primary" || key.kind === "confirm" || (key.kind === "hand" && key.act === "play");
  return !(pressKey && keyboardControl(event.target, keyboardMoved));
}

/**
 * Whether a bare Alt, pressed or let go, is taken: the table is shown, Keyboard shortcuts is on and it is not typed in a field. The listener stops its default, so the
 * desktop shell's menu bar does not take the focus on the release of Alt alone (Electron hands the menu a key event the page did not handle). Alt with another key,
 * Alt+F4 and Alt+Tab included, is no bare Alt: it is the system's.
 */
export function altTaken(event: Pressed, root: Root | null, shortcuts = true): boolean {
  return root !== null && shortcuts && bareAlt(event) && !typingIn(event.target);
}

// The events this file sent to the root, so the root runs Space, a number or ? only from here and never a second time from a control's own key.
const sent = new WeakSet<object>();

/** Whether the root's key came from this relay. */
export function relayed(event: unknown): boolean {
  return typeof event === "object" && event !== null && sent.has(event);
}

/** Whether a key closes the open shortcut list: Escape, ? or Space. */
export function closesSheet(event: KeyInput): boolean {
  return event.repeat !== true && (event.key === "Escape" || event.key === "?" || event.key === " ");
}

/** Whether a key is the open shortcut list's own: Tab moves between its controls and Enter presses the focused one. Every other key is stopped. */
export function sheetKeeps(event: KeyInput): boolean {
  return event.key === "Tab" || event.key === "Enter";
}

/** Whether a key closes the open first-game question: Escape. */
export function closesAsk(event: KeyInput): boolean {
  return event.repeat !== true && event.key === "Escape";
}

// The first-game question's sheet: its controls are the only ones Enter and Space reach.
const ASK_SHEET = '[data-testid="stops-ask"]';

/**
 * Whether a key is the open first-game question's own. Tab moves focus to an answer; Enter and Space press a control only when focus is on one of the sheet's controls, so
 * a key typed while the focus is on the sheet's title or the scrim answers nothing and the question stays open. Every other key is stopped.
 */
export function askKeeps(event: Pressed): boolean {
  if (event.key === "Tab") return true;
  if (event.key !== "Enter" && event.key !== " ") return false;
  const { target } = event;
  if (typeof target !== "object" || target === null) return false;
  const { matches, closest } = target as Target & { closest?: (selector: string) => unknown };
  return typeof matches === "function" && matches.call(target, CONTROL) && typeof closest === "function" && closest.call(target, ASK_SHEET) != null;
}

function send(root: Element, event: KeyboardEvent): void {
  const { key, ctrlKey, metaKey, altKey, shiftKey, repeat } = event;
  const copy = new KeyboardEvent("keydown", { key, ctrlKey, metaKey, altKey, shiftKey, repeat, bubbles: true, cancelable: true });
  sent.add(copy);
  root.dispatchEvent(copy);
}

const shownRoot = (): Element | null => {
  const root = document.querySelector(ROOT);
  return root && shown(root) ? root : null;
};

/** Binds the listeners; returns the unbinding. */
export function relayKeys(): () => void {
  // Whether the last input that moves the focus was a key; a press of the pointer moves it too.
  let keyboardMoved = false;
  const pointer = () => {
    keyboardMoved = false;
    endConfirm();
  };
  const listener = (event: KeyboardEvent) => {
    if (shortcutSheet.getState().open || stopsAskOpen()) return;
    const root = shownRoot();
    if (root && relays(event, root, shortcutsOn(), handState())) send(root, event);
  };
  // A bare Alt's press and release have their default stopped, so the desktop's menu bar keeps its focus; nothing else is done with it (the look reads it, web/alt-look-events.ts).
  const takeAlt = (event: KeyboardEvent) => {
    if (altTaken(event, shownRoot(), shortcutsOn())) event.preventDefault();
  };
  const capture = (event: KeyboardEvent) => {
    // The copy this listener sent passes it on the way to the root.
    if (relayed(event)) return;
    takeAlt(event);
    if (shortcutSheet.getState().open) {
      if (sheetKeeps(event)) return;
      event.preventDefault();
      event.stopPropagation();
      if (closesSheet(event)) shortcutSheet.getState().set(false);
      return;
    }
    if (stopsAskOpen()) {
      if (movesFocus(event.key)) keyboardMoved = true;
      if (askKeeps(event)) return;
      event.preventDefault();
      event.stopPropagation();
      if (closesAsk(event)) closeStopsAsk();
      return;
    }
    if (movesFocus(event.key)) keyboardMoved = true;
    const root = shownRoot();
    if (!root || !takes(event, root, shortcutsOn(), keyboardMoved, handState())) return;
    event.preventDefault();
    event.stopPropagation();
    send(root, event);
  };
  window.addEventListener("keydown", listener);
  window.addEventListener("keydown", capture, true);
  window.addEventListener("keyup", takeAlt, true);
  window.addEventListener("pointerdown", pointer, true);
  return () => {
    window.removeEventListener("keydown", listener);
    window.removeEventListener("keydown", capture, true);
    window.removeEventListener("keyup", takeAlt, true);
    window.removeEventListener("pointerdown", pointer, true);
  };
}
