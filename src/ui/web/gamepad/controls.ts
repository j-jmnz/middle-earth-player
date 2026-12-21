// The page's controls as the D-pad moves over them (docs/design-system-table.md, Gamepad): which ones the player could click now, where each stands, and what focus, a press and a scroll do to one. The page is
// read at each press, so nothing here watches it. Focus is the browser's own: what is focused is what A presses.
import { shown } from "../shown.ts";
import { showFieldHint } from "./field-hint.ts";
import type { Box } from "./nearest.ts";
import type { Direction } from "./pad-state.ts";

const CONTROLS = ':is(button, a[href], input, textarea, select, [role="button"], [role="switch"], [role="checkbox"], [role="radio"], [role="tab"], [role="link"], [role="slider"], [role="adjustable"], [role="menuitem"]):not([tabindex="-1"]):not([disabled]):not([aria-disabled="true"])';
const FIELDS = 'textarea, input:not([type="checkbox"], [type="radio"], [type="range"], [type="button"], [type="submit"], [type="file"])';
const MODAL = '[aria-modal="true"]';
// A press on a scrim closes the layer over it, which B does.
const SCRIM = '[data-testid$="-scrim"]';

/** The attribute of the text field the pad is on and has not entered: a field is focused only by A, since its focus opens a touch keyboard and takes the arrows. */
export const FIELD_ATTRIBUTE = "data-pad-at";

export const boxOf = (element: Element): Box => {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { x: left, y: top, w: width, h: height };
};

const middleOf = (box: Box) => ({ x: box.x + box.w / 2, y: box.y + box.h / 2 });
const holds = (box: Box, x: number, y: number) => x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h;

// Whether a click at the point would land on the element, so nothing is drawn over it there.
function hitAt(element: Element, x: number, y: number): boolean {
  const at = document.elementFromPoint(x, y);
  return at !== null && (element.contains(at) || at.contains(element));
}

function scrolls(element: Element): boolean {
  const { overflowX, overflowY } = getComputedStyle(element);
  const can = (overflow: string) => overflow === "auto" || overflow === "scroll";
  return (can(overflowY) && element.scrollHeight > element.clientHeight + 1) || (can(overflowX) && element.scrollWidth > element.clientWidth + 1);
}

/** The nearest scroller that holds the element. */
export function scrollerOf(element: Element | null): Element | null {
  for (let at = element?.parentElement ?? null; at !== null; at = at.parentElement) if (scrolls(at)) return at;
  return null;
}

// The part of a box in the window.
function inWindow(box: Box): Box {
  const x = Math.max(0, box.x);
  const y = Math.max(0, box.y);
  return { x, y, w: Math.max(0, Math.min(window.innerWidth, box.x + box.w) - x), h: Math.max(0, Math.min(window.innerHeight, box.y + box.h) - y) };
}

// Whether the player can reach the control: a click on its middle lands on it, or it is scrolled out of a scroller that is itself in front, which moving to it brings into view.
function reachable(element: Element): boolean {
  const box = boxOf(element);
  if (box.w === 0 || box.h === 0) return false;
  const { x, y } = middleOf(box);
  if (hitAt(element, x, y)) return true;
  const scroller = scrollerOf(element);
  if (scroller === null) return false;
  const view = inWindow(boxOf(scroller));
  if (holds(view, x, y)) return false;
  const middle = middleOf(view);
  const front = document.elementFromPoint(middle.x, middle.y);
  return front !== null && scroller.contains(front);
}

/** The dialog in front, or null. */
export const topModal = (): Element | null => [...document.querySelectorAll(MODAL)].filter(shown).at(-1) ?? null;

/** Whether a dialog of the page is open, which takes Escape. */
export const modalOpen = (): boolean => topModal() !== null;

/** Whether this control is one the player could click now. */
export function usable(element: Element | null, modal: Element | null = topModal()): element is HTMLElement {
  if (!(element instanceof HTMLElement) || !element.isConnected || !element.matches(CONTROLS) || element.matches(SCRIM)) return false;
  return shown(element) && element.closest("[inert]") === null && (modal === null || modal.contains(element)) && reachable(element);
}

/** Every control the player could click now, in the page's order: the open dialog's only, while one is open. */
export function controls(): HTMLElement[] {
  const modal = topModal();
  return [...(modal ?? document).querySelectorAll(CONTROLS)].filter((element) => usable(element, modal));
}

/** The scrim in front, whose press closes what stands over the page (a popover that is no dialog), or null. */
export function openScrim(): HTMLElement | null {
  const inFront = (element: HTMLElement) => {
    const box = inWindow(boxOf(element));
    // A popover covers its scrim's middle or a corner, never all of them.
    return shown(element) && [[0.5, 0.5], [0.02, 0.02], [0.98, 0.98], [0.02, 0.98]].some(([x = 0, y = 0]) => element.contains(document.elementFromPoint(box.x + box.w * x, box.y + box.h * y)));
  };
  return [...document.querySelectorAll<HTMLElement>(SCRIM)].filter(inFront).at(-1) ?? null;
}

export const isField = (element: Element | null): element is HTMLInputElement | HTMLTextAreaElement => element !== null && element.matches(FIELDS);
export const isSlider = (element: Element | null): boolean => element !== null && element.matches('[role="slider"], [role="adjustable"], input[type="range"]');

const markedField = (): HTMLElement | null => document.querySelector<HTMLElement>(`[${FIELD_ATTRIBUTE}]`);

/** The text field that is written in now, or null. */
export function openField(): HTMLInputElement | HTMLTextAreaElement | null {
  const at = document.activeElement;
  return isField(at) ? at : null;
}

/** The control the pad is on, or null when it is gone, covered or not there yet. */
export function current(): HTMLElement | null {
  const marked = markedField();
  const at = usable(marked) ? marked : document.activeElement;
  return usable(at) ? at : null;
}

/** Takes the mark off a field that was not entered, once a key or the pointer has taken over. */
export const clearMark = (): void => markedField()?.removeAttribute(FIELD_ATTRIBUTE);

/** Whether the control stands where the player sees it, not scrolled out of its list. */
export function inView(element: Element): boolean {
  const { x, y } = middleOf(boxOf(element));
  return hitAt(element, x, y);
}

/** A right click on a control, which reads the card of its row. */
export function lookAt(element: Element): void {
  const { x, y } = middleOf(boxOf(element));
  // Sent where the click would land, so a handler on the row's inside hears it as well as one on the row.
  const at = document.elementFromPoint(x, y);
  (at !== null && element.contains(at) ? at : element).dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: x, clientY: y }));
}

/** Takes the pad off the control it is on. */
export function leave(): void {
  markedField()?.removeAttribute(FIELD_ATTRIBUTE);
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

/** Puts the pad on a control and brings it into view: focused, or a text field marked and not entered. */
export function moveTo(element: HTMLElement): void {
  leave();
  if (isField(element)) element.setAttribute(FIELD_ATTRIBUTE, "");
  else element.focus({ preventScroll: true });
  element.scrollIntoView({ block: "nearest", inline: "nearest" });
  const { x, y } = middleOf(boxOf(element));
  // A bar that floats over the list's edge hides what "nearest" brings there.
  if (!hitAt(element, x, y)) element.scrollIntoView({ block: "center", inline: "nearest" });
}

/** A press of A on a control: a text field is entered, any other is clicked. */
export function press(element: HTMLElement): void {
  if (!isField(element)) return element.click();
  element.removeAttribute(FIELD_ATTRIBUTE);
  element.focus();
  showFieldHint(element);
}

/** Leaves the field that is written in, with the pad still on it. */
export function leaveField(field: HTMLElement): void {
  field.blur();
  field.setAttribute(FIELD_ATTRIBUTE, "");
}

/** Moves the caret of the field one place left or right; up and down do nothing. */
export function moveCaret(field: HTMLInputElement | HTMLTextAreaElement, to: Direction): void {
  const at = field.selectionStart;
  if (at === null || (to !== "left" && to !== "right")) return;
  const next = Math.min(field.value.length, Math.max(0, at + (to === "right" ? 1 : -1)));
  field.setSelectionRange(next, next);
}

/** Sends a slider the arrow it takes from a keyboard. */
export function nudge(slider: Element, to: "left" | "right"): void {
  slider.dispatchEvent(new KeyboardEvent("keydown", { key: to === "right" ? "ArrowRight" : "ArrowLeft", bubbles: true, cancelable: true }));
}

/** Scrolls what the pad is on, else the scroller under the window's middle. */
export function scrollPage(x: number, y: number): void {
  const middle = document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2);
  const scroller = scrollerOf(current()) ?? (middle !== null && scrolls(middle) ? middle : scrollerOf(middle));
  scroller?.scrollBy({ left: x, top: y, behavior: "instant" });
}

/** A direction with nothing more that way: the list goes on scrolling, so a long list draws its next rows. */
export function scrollOn(from: Element | null, to: Direction): void {
  const scroller = scrollerOf(from);
  if (scroller === null) return;
  const by = to === "up" || to === "left" ? -0.6 : 0.6;
  scroller.scrollBy(to === "up" || to === "down" ? { top: by * scroller.clientHeight } : { left: by * scroller.clientWidth });
}
