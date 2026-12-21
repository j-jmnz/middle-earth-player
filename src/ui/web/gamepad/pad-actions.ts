// What the pad's buttons do on the page (docs/design-system-table.md, Gamepad): the D-pad moves the focus to the nearest control, A presses it, B goes back, and each other button presses the control a mouse
// would. The table answers first while it is in front (table-port.ts). Nothing here sends an intent: every button ends in a press, a key or a move that a mouse or a keyboard already has.
import { controls, current, isSlider, leave, leaveField, modalOpen, moveCaret, moveTo, nudge, openField, openScrim, press, scrollOn, scrollPage, boxOf, topModal } from "./controls.ts";
import { hubTab } from "./hub-tab.ts";
import { nearest, type Box } from "./nearest.ts";
import type { PadHandlers } from "./pad-loop.ts";
import type { Direction, PadButton, PadEvent } from "./pad-state.ts";
import { padActive, setPadActive } from "./pad-store.ts";
import { shownTable } from "./table-port.ts";

/** What only the screens know: how to leave this one, and that the player did something (the fog's idle clock). */
export type PadHost = { back: () => void; note: () => void };

const byId = (id: string): HTMLElement | null => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const TABS = '[role="tablist"] [role="tab"]';
// The rail and the tab bar hold Settings beside the tabs.
const BAR = '[role="tablist"] *';

// The control with this testID, when the player could click it now.
function pressId(id: string): boolean {
  const element = controls().find((each) => each.dataset["testid"] === id);
  element?.click();
  return element !== undefined;
}

// The tab before or after the one in front.
function turnTab(by: 1 | -1): void {
  controls().filter((element) => element.matches(TABS))[hubTab() + by]?.click();
}

// Where the last move ended on each layer (a dialog, a popover, the screen itself), so a control that went away and a menu that closed leave the next move a place to start from. Another screen, and a layer that
// has just opened, start afresh.
const lasts = new WeakMap<Element, { box: Box; path: string }>();
const layer = (): Element => topModal() ?? openScrim() ?? document.body;
const keepLast = (box: Box) => lasts.set(layer(), { box, path: location.pathname });
function lastBox(): Box | null {
  const last = lasts.get(layer());
  return last?.path === location.pathname ? last.box : null;
}

function move(to: Direction): void {
  const field = openField();
  if (field !== null) return moveCaret(field, to);
  const table = modalOpen() ? null : shownTable();
  if (table?.move(to) === true) return;
  const at = current();
  if (at !== null && isSlider(at) && (to === "left" || to === "right")) return nudge(at, to);
  const spot = table?.at() ?? null;
  const from = spot ?? (at === null ? null : boxOf(at));
  const elements = controls().filter((element) => element !== at);
  const spots = table?.spots() ?? [];
  const boxes = [...spots.map((each) => each.box), ...elements.map(boxOf)];
  // With nothing to start from, the first card that glows, else the first control of the screen itself.
  const start = from ?? lastBox();
  let index = start === null ? -1 : nearest(start, boxes, to);
  if (index < 0) {
    if (from !== null) return scrollOn(at, to);
    const first = elements.findIndex((element) => !element.matches(BAR));
    index = spots.length > 0 ? 0 : first >= 0 ? first : elements.length - 1;
  }
  const box = boxes[index];
  if (box === undefined) return;
  const onSpot = spots[index];
  if (onSpot) {
    leave();
    onSpot.enter();
    keepLast(onSpot.box);
    return;
  }
  const element = elements[index - spots.length];
  if (element === undefined) return;
  table?.leave();
  moveTo(element);
  keepLast(boxOf(element));
}

// B sends Escape down now and up when it is let go, as a key does: react-native-web's Modal closes on the key coming up.
let escapeDown = false;
function escape(type: "keydown" | "keyup"): void {
  escapeDown = type === "keydown";
  (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent(type, { key: "Escape", bubbles: true, cancelable: true }));
}

function back(host: PadHost): void {
  const field = openField();
  if (field !== null) return leaveField(field);
  if (modalOpen()) return escape("keydown");
  if (shownTable()?.press("b") === true) return;
  const scrim = openScrim();
  if (scrim !== null) return scrim.click();
  // The screen's own Back button first, so what it asks or saves on the way out still happens.
  const own = controls().find((element) => element.dataset["testid"]?.endsWith("-back") === true);
  if (own !== undefined) return own.click();
  // A hub is the bottom of the stack: its tabs say so.
  if (controls().some((element) => element.matches(TABS))) return;
  host.back();
}

function pressButton(button: PadButton, host: PadHost, was: boolean): void {
  if (button === "b") return back(host);
  // While a field is written in, only B and the arrows are the pad's.
  if (openField() !== null) return;
  // A player who comes from the mouse does not see where the focus is, so the first A only shows it.
  if (button === "a" && !was) return;
  const table = modalOpen() ? null : shownTable();
  if (table?.press(button) === true) return;
  if (button === "a") {
    const at = current();
    if (at !== null) press(at);
    return;
  }
  if (table !== null) {
    // Menu opens the table menu and closes it.
    if (button === "menu" && !pressId("table-menu")) table.press("b");
    return;
  }
  const booklet = byId("booklet-page-label") !== null;
  if (button === "lb" || button === "rb") {
    if (booklet) pressId(button === "rb" ? "booklet-next" : "booklet-prev");
    else turnTab(button === "rb" ? 1 : -1);
  } else if (button === "x" || button === "y") {
    if (booklet) pressId(button === "y" ? "booklet-zoom-in" : "booklet-zoom-out");
  } else if (button === "menu") pressId("settings-open");
}

/** The pad's handlers for pad-loop.ts. */
export function padHandlers(host: PadHost): PadHandlers {
  const event = (happened: PadEvent) => {
    if (happened.kind === "release") {
      if (happened.button === "b" && escapeDown) escape("keyup");
      return;
    }
    const was = padActive();
    setPadActive(true);
    host.note();
    if (happened.kind === "move") move(happened.to);
    else pressButton(happened.button, host, was);
  };
  return {
    event,
    scroll: (x, y) => {
      setPadActive(true);
      host.note();
      scrollPage(x, y);
    },
  };
}
