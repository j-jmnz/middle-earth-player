// What the pad's buttons do on the page (docs/design-system-table.md, Gamepad): the D-pad moves the focus to the nearest control, A presses it, B goes back, and each other button presses the control a mouse
// would. The table answers first while it is in front (table-port.ts). Nothing here sends an intent: every button ends in a press, a key or a move that a mouse or a keyboard already has.
import { clearMark, controls, current, inView, isSlider, leave, leaveField, lookAt, modalOpen, moveCaret, moveTo, nudge, openField, openScrim, press, scrollerOf, scrollOn, scrollPage, boxOf, topModal } from "./controls.ts";
import { nearest, type Box } from "./nearest.ts";
import type { PadHandlers } from "./pad-loop.ts";
import type { Direction, PadButton, PadEvent } from "./pad-state.ts";
import { padActive, padStore, setPadActive } from "./pad-store.ts";
import { shownTable, type Spot, type TablePort } from "./table-port.ts";

/** What only the screens know: how to leave this one, and that the player did something (the fog's idle clock). */
export type PadHost = { back: () => void; note: () => void };

const byId = (id: string): HTMLElement | null => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
// The hubs, in the tabs' order, by the page's path: the dock's tabs, the rail's and the sidebar's items have the same testIDs.
const HUBS = ["/", "/scenarios", "/decks", "/cards", "/rules"];
const HUB_TABS = ["campaigns-tab", "scenarios-tab", "decks-tab", "cards-tab", "rules-tab"];
const hubNow = (): number => HUBS.indexOf(location.pathname);
// What a first move leaves out: the tabs, the rail and the sidebar.
const BAR = '[role="tablist"] *, [data-testid="sidebar"] *';

// The table's reading panel (the Log, the Pauses, a pile's cards), which has no scrim: what is beside it can still be pressed, but the pad starts in it.
const readingPanel = (): HTMLElement | null => byId("reading");

// The control with this testID, when the player could click it now.
function pressId(id: string): boolean {
  const element = controls().find((each) => each.dataset["testid"] === id);
  element?.click();
  return element !== undefined;
}

// The tab before or after the one in front.
function turnTab(by: 1 | -1): void {
  const hub = hubNow();
  const next = hub < 0 ? undefined : HUB_TABS[hub + by];
  if (next !== undefined) pressId(next);
}

// Where the last move ended on each layer (a dialog, a popover, a reading panel, the screen itself), so a control that went away and a menu that closed leave the next move a place to start from. Another screen, and a layer that
// has just opened, start afresh.
const lasts = new WeakMap<Element, { box: Box; path: string }>();
const layer = (): Element => topModal() ?? openScrim() ?? readingPanel() ?? document.body;
const keepLast = (box: Box) => lasts.set(layer(), { box, path: location.pathname });
function lastBox(): Box | null {
  const last = lasts.get(layer());
  return last?.path === location.pathname ? last.box : null;
}

// The first card that glows, else the first control of the open reading panel or of the screen itself.
function firstPlace(spots: number, elements: readonly HTMLElement[]): number {
  if (spots > 0) return 0;
  const panel = readingPanel();
  const inside = panel === null ? -1 : elements.findIndex((element) => panel.contains(element));
  if (inside >= 0) return inside;
  const first = elements.findIndex((element) => !element.matches(BAR));
  return first >= 0 ? first : elements.length - 1;
}

function goTo(table: TablePort | null, spot: Spot | undefined, element: HTMLElement | undefined): void {
  if (spot !== undefined) {
    leave();
    spot.enter();
    keepLast(spot.box);
  } else if (element !== undefined) {
    table?.leave();
    moveTo(element);
    keepLast(boxOf(element));
  }
}

// A with nothing marked shows where the pad starts.
function land(table: TablePort | null): void {
  const elements = controls().filter(inView);
  const spots = table?.spots() ?? [];
  const index = firstPlace(spots.length, elements);
  goTo(table, spots[index], elements[index - spots.length]);
}

function move(to: Direction): void {
  const field = openField();
  if (field !== null) return moveCaret(field, to);
  const table = modalOpen() ? null : shownTable();
  if (table?.move(to) === true) return;
  const at = current();
  if (at !== null && isSlider(at) && (to === "left" || to === "right")) return nudge(at, to);
  // The right stick scrolled the marked control away: the move starts from what the player sees.
  if (at !== null && !inView(at)) {
    const seen = controls().find((element) => inView(element) && scrollerOf(element) === scrollerOf(at));
    return goTo(table, undefined, seen ?? at);
  }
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
    index = firstPlace(spots.length, elements);
  }
  goTo(table, spots[index], elements[index - spots.length]);
}

// B sends Escape down now and up when it is let go, as a key does: react-native-web's Modal closes on the key coming up.
let escapeDown = false;
function escape(type: "keydown" | "keyup"): void {
  escapeDown = type === "keydown";
  (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent(type, { key: "Escape", bubbles: true, cancelable: true }));
}

// An online table's menu of a card or a place, which is no layer of the table's own Back.
function cardMenu(): HTMLElement | null {
  const scrim = openScrim();
  return scrim?.dataset["testid"] === "card-menu-scrim" ? scrim : null;
}

function pressMarked(table: TablePort | null): void {
  const at = current();
  if (at === null) land(table);
  // Scrolled away, so the player does not see what A would press: it is brought back first.
  else if (!inView(at)) moveTo(at);
  else press(at);
}

function back(host: PadHost): void {
  const field = openField();
  if (field !== null) return leaveField(field);
  if (modalOpen()) return escape("keydown");
  const menu = cardMenu();
  if (menu !== null) return menu.click();
  if (shownTable()?.press("b") === true) return;
  const scrim = openScrim();
  if (scrim !== null) return scrim.click();
  // The screen's own Back button first, so what it asks or saves on the way out still happens.
  const own = controls().find((element) => element.dataset["testid"]?.endsWith("-back") === true);
  if (own !== undefined) return own.click();
  // A hub is the bottom of the stack.
  if (hubNow() >= 0) return;
  host.back();
}

function pressButton(button: PadButton, host: PadHost, was: boolean): void {
  if (button === "b") return back(host);
  // While a field is written in, only B and the arrows are the pad's.
  if (openField() !== null) return;
  // A player who comes from the mouse does not see where the focus is, so the first A only shows it.
  if (button === "a" && !was) return;
  const table = modalOpen() ? null : shownTable();
  // Under a card's menu no button reaches the table, as no click does.
  if (table !== null && cardMenu() !== null) return button === "a" ? pressMarked(table) : undefined;
  if (table?.press(button) === true) return;
  if (button === "a") return pressMarked(table);
  if (button === "y" && byId("booklet-page-label") === null) {
    const at = current();
    if (at !== null && inView(at)) lookAt(at);
    return;
  }
  if (table !== null) {
    // Menu opens the table menu and closes it; under another layer it does nothing.
    if (button === "menu" && !pressId("table-menu") && openScrim()?.dataset["testid"] === "table-menu-scrim") table.press("b");
    return;
  }
  const booklet = byId("booklet-page-label") !== null;
  if (button === "lb" || button === "rb") {
    if (booklet) pressId(button === "rb" ? "booklet-next" : "booklet-prev");
    else turnTab(button === "rb" ? 1 : -1);
  } else if (button === "x" || button === "y") {
    if (booklet) pressId(button === "y" ? "booklet-zoom-in" : "booklet-zoom-out");
  } else if (button === "menu" && !pressId("settings-open")) pressId("hub-menu-open");
}

/** The pad's handlers for pad-loop.ts. */
export function padHandlers(host: PadHost): PadHandlers {
  // The player's own key or pointer goes on from the real focus, not from a field the pad had marked.
  padStore.subscribe(({ active }) => {
    if (!active) clearMark();
  });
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
