// The mouse's page events over the table on the web and the desktop (docs/design-system-table.md, Pointer and keys; hand-gestures.canvaskit.ts binds them): the hover's
// move, the press on the risen hand, the click, the drag hand-off, the wheel, the right click and the end of a finger's touch, over the phone's scrub values. A plain
// function, not a hook: the hook passes what the events share (the scrub's values, the refs, the actions that raise, lower and lift the hand) and removes the events when
// the table goes. Nothing here sends an intent but the tap a press is.
import { grabPoint, hoverCard, nearRisenCard, onRisenCard, stepCard, steppedFrom, wheelAdvance } from "../hand-hover.ts";
import { SCRUB_SLOP, type Spread } from "../hand-scrub.ts";
import { openingAt } from "./hand-open.ts";
import { handToDrag, type Press } from "./hand-drag.ts";
import { hoverAct, holdsHover, leavesCanvas, underPointer } from "./hand-pointer.ts";
import type { Rig } from "./hand-rig.ts";
import { onTable } from "./on-table.ts";
import { menuByTouch, moveByTouch, touchMarkAfter, type TouchMark } from "./touch-press.ts";
import { contains, hitSlot } from "../../layout/hits.ts";
import type { CardSlot, Rect, TableLayout } from "../../layout/layout.ts";

// A shared value, or the part of one the events use.
type Box<T> = { get: () => T; set: (value: T) => void };
type Ref<T> = { current: T };

export type HandEvents = {
  layout: TableLayout;
  // The phone's spread (anchored over the resting hand), and the spread the mouse tests against, which a slide changes.
  base: Spread;
  aimed: Ref<Spread>;
  here: { width: number; height: number };
  draggable: readonly string[];
  rig: Rig;
  // Playing now (a spotlight), the hand open because of the pointer, the lifted card's index, the hover held down, the wheel's unspent distance.
  live: Box<boolean>;
  open: Box<boolean>;
  index: Box<number>;
  held: Box<boolean>;
  rest: Box<number>;
  pressed: Ref<Press | null>;
  grab: Ref<{ x: number; y: number } | null>;
  tapped: Ref<{ id: string; before: readonly CardSlot[] } | null>;
  lastPress: Ref<string>;
  touch: Ref<TouchMark>;
  close: () => void;
  raise: () => void;
  lifting: (next: number) => void;
  slideTo: (shift: number) => void;
  onTap: (cardId: string) => void;
  onPreview: (cardId: string) => void;
  /** An online table: a right click on empty ground or a pile asks for the place menu at the point (the phone's long press does the same). */
  onHoldAt?: (x: number, y: number) => void;
};

const isCanvas = (node: unknown): boolean => node instanceof HTMLCanvasElement;

/** Binds the page's pointer, wheel and context-menu events; returns their removal. */
export function bindHandEvents(d: HandEvents): () => void {
  const { layout, base, aimed, here, draggable, rig, live, open, index, held, rest, pressed, grab, tapped, lastPress, touch, close, raise, lifting, slideTo, onTap, onPreview, onHoldAt } = d;
  const { grace } = rig;
  // The lifted card's area a wheel step left the still pointer in (`steppedFrom`), until the pointer leaves it or the hand lowers.
  let stepped: Rect | null = null;
  // Whether a left click at a point of the table acts on something the pointer is over: a card of the open or resting hand, a card or a pile of the table.
  const overSomething = (x: number, y: number) => !live.get() && (hoverCard(aimed.current, layout.slots, x, y, open.get(), index.get()) >= 0 || hitSlot(layout.slots, x, y) >= 0);
  // The cursor after a press ends (a drop or a click): where the pointer is now, not a drag's.
  const paintAt = (event: PointerEvent) => {
    const where = onTable(event.target, event.clientX, event.clientY, here);
    if (where && event.target instanceof HTMLCanvasElement) rig.paint(event.target, overSomething(where.x, where.y), false);
  };
  // The pointer moved with no button down: open the hand on a hand card, follow the pointer while open, close it after the grace outside the drawn hand and the margin
  // around its cards (at once off the table's canvas). A finger's move, and a mouse move Windows sends for a finger, do nothing to the hover: the phone's gesture has the finger.
  const move = (event: PointerEvent) => {
    if (!event.isTrusted) return;
    tapped.current = null;
    const press = pressed.current;
    if (press) {
      // A press that slips but stays on the pressed card is still its click: the drag starts once the pointer is past the slop and off that card.
      const on = onTable(press.target, event.clientX, event.clientY, here);
      if (!press.drag && Math.hypot(event.clientX - press.x, event.clientY - press.y) > SCRUB_SLOP && !(on && press.on(on.x, on.y))) startDrag(press, event);
      if (press.drag) rig.paint(press.target, false, true);
      return;
    }
    const byTouch = moveByTouch(event, touch.current);
    touch.current = touchMarkAfter(event, touch.current);
    if (byTouch) return;
    const where = onTable(event.target, event.clientX, event.clientY, here);
    const grabbing = event.buttons !== 0 && grab.current !== null && Math.hypot(event.clientX - grab.current.x, event.clientY - grab.current.y) > SCRUB_SLOP;
    const at = event.buttons !== 0 || live.get() ? null : where;
    const next = at ? hoverCard(aimed.current, layout.slots, at.x, at.y, open.get(), index.get()) : -1;
    if (where && event.target instanceof HTMLCanvasElement) rig.paint(event.target, next >= 0 || overSomething(where.x, where.y), grabbing);
    if (held.get()) {
      if (next >= 0) return;
      held.set(false);
    }
    if (stepped && !(at && open.get() && contains(stepped, at.x, at.y))) stepped = null;
    // On no risen card, an open hand still holds close to one, where a wheel step left the pointer, and on the resting hand, so every point that opens it holds it.
    const near =
      at !== null && next < 0 && open.get() && (stepped !== null || nearRisenCard(aimed.current, at.x, at.y, index.get(), layout.scale) || hoverCard(aimed.current, layout.slots, at.x, at.y, false) >= 0);
    const act = hoverAct({ onCanvas: at !== null, next, open: open.get(), near });
    if (act === "close") close();
    else if (act === "hold") grace.cancel();
    else if (act === "grace") grace.start(close);
    else if (act === "raise" && at) {
      grace.cancel();
      // Opening: the spread slides so the resting card under the pointer is the spread card under it; while the hand stays open it does not slide again.
      let card = next;
      if (!open.get()) {
        const opening = openingAt(base, layout, at.x, at.y);
        slideTo(opening.shift);
        card = opening.card;
      }
      raise();
      if (card !== index.get()) lifting(card);
    }
  };
  // The drag: the hand goes down as a drag from it does, and stays down until the pointer has left it.
  const startDrag = (press: Press, event: PointerEvent) => {
    const home = grabPoint(layout.slots, press.id);
    press.drag = true;
    held.set(true);
    close();
    if (home) handToDrag(press, home, event);
  };
  // A press on the risen hand is a press on the card drawn under the pointer, above the hand's zone too; any other press (the margin around the cards included) closes
  // the hand and goes on to the phone's gesture. A playing spotlight's skip is a press too, so it is left alone.
  const down = (event: PointerEvent) => {
    if (event.isTrusted) lastPress.current = event.pointerType;
    if (event.isTrusted) touch.current = touchMarkAfter(event, touch.current);
    if (!event.isTrusted || event.button !== 0) return;
    grace.cancel();
    tapped.current = null;
    const place = onTable(event.target, event.clientX, event.clientY, here);
    const at = open.get() && !live.get() ? place : null;
    const card = at ? hoverCard(aimed.current, layout.slots, at.x, at.y, true, index.get()) : -1;
    const id = aimed.current.ids[card];
    // A press on the hand but not on a risen card (its strip, its cards, or an open hand's surroundings) holds the hand down until the pointer has left it.
    if (place && holdsHover({ card, open: open.get(), onHand: hoverCard(aimed.current, layout.slots, place.x, place.y, false) >= 0 })) held.set(true);
    const under = place ? layout.slots[hitSlot(layout.slots, place.x, place.y)] : undefined;
    grab.current = place && (id !== undefined || (under !== undefined && draggable.includes(under.id))) ? { x: event.clientX, y: event.clientY } : null;
    if (id === undefined || !(event.target instanceof HTMLCanvasElement)) {
      close();
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    const [spread, lifted] = [aimed.current, index.get()];
    const on = (x: number, y: number) => onRisenCard(spread, card, lifted, x, y);
    pressed.current = { id, x: event.clientX, y: event.clientY, target: event.target, pointerId: event.pointerId, on, drag: false };
  };
  // Let go before a drag started (no move past the slop that left the card): a click on that card. The table answers it (`tapped`): what it did to the card says whether the hand stays risen.
  const up = (event: PointerEvent) => {
    if (event.isTrusted) touch.current = touchMarkAfter(event, touch.current);
    grab.current = null;
    if (event.isTrusted && event.button === 0) paintAt(event);
    const press = pressed.current;
    if (!event.isTrusted || !press) return;
    pressed.current = null;
    if (event.button !== 0 || press.drag) return;
    tapped.current = { id: press.id, before: layout.slots };
    onTap(press.id);
  };
  const cancel = (event: PointerEvent) => {
    if (!event.isTrusted) return;
    pressed.current = null;
    grab.current = null;
    touch.current = touchMarkAfter(event, touch.current);
    paintAt(event);
  };
  // A finger's touch that began on the table's canvas ended: the browser follows the touch with the mouse events it makes for it (mousedown, mouseup, click) where
  // the finger lifted. The phone's gesture has already answered the touch, and a preview or a sheet it opened would take that click on its backdrop and close at once.
  // Stopping the touchend's default stops those mouse events; the pointer events, which the gesture and the handlers above read, came before it. A touchend's target
  // is the element its touchstart hit, wherever the finger lifts, so only the target counts and the point is not read. A touchend that ends a scroll cannot be stopped.
  const touchEnd = (event: TouchEvent) => {
    if (!event.isTrusted || !event.cancelable) return;
    if (onTable(event.target, 0, 0, here)) event.preventDefault();
  };
  // The pointer left the canvas for the window or for what slid over it (a sheet under a stationary pointer): the hand goes down without waiting for a move.
  const leave = (event: PointerEvent) => {
    if (leavesCanvas(event.target, event.relatedTarget, isCanvas) && !pressed.current) close();
  };
  // The wheel steps the lifted card; one card a notch of a mouse wheel.
  const wheel = (event: WheelEvent) => {
    const at = onTable(event.target, event.clientX, event.clientY, here);
    if (!open.get() || event.ctrlKey || !at) return;
    event.preventDefault();
    const along = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    const { steps, rest: kept } = wheelAdvance(rest.get(), along, event.deltaMode);
    rest.set(kept);
    const next = stepCard(index.get(), aimed.current.ids.length, steps);
    if (steps === 0 || next === index.get()) return;
    // Further notches keep the first area while the pointer is in it.
    if (!(stepped && contains(stepped, at.x, at.y))) stepped = steppedFrom(aimed.current, at.x, at.y, index.get(), layout.scale);
    lifting(next);
  };
  // A right click lowers the hand and opens the card the open hand had lifted under the pointer, else what is under the pointer on the table (web/hand-pointer.ts,
  // `underPointer`). Not while a spotlight plays, whose skip is a left press, and not for a finger's long press, whose hold the phone's gesture has already answered.
  // The page's own menu is off over the table.
  const context = (event: MouseEvent) => {
    const at = onTable(event.target, event.clientX, event.clientY, here);
    if (!at) return;
    event.preventDefault();
    if (live.get() || menuByTouch(event, lastPress.current)) return;
    const { target } = underPointer(aimed.current, layout.slots, at.x, at.y, open.get(), index.get());
    close();
    if (onHoldAt && (target.kind === "none" || target.kind === "pile")) onHoldAt(at.x, at.y);
    else if (target.kind === "pile") onTap(target.id);
    else if (target.kind === "preview") onPreview(target.id);
  };
  window.addEventListener("pointermove", move, true);
  window.addEventListener("pointerdown", down, true);
  window.addEventListener("pointerup", up, true);
  window.addEventListener("pointercancel", cancel, true);
  window.addEventListener("pointerout", leave, true);
  window.addEventListener("touchend", touchEnd, { capture: true, passive: false });
  window.addEventListener("wheel", wheel, { capture: true, passive: false });
  window.addEventListener("contextmenu", context, true);
  return () => {
    window.removeEventListener("pointermove", move, true);
    window.removeEventListener("pointerdown", down, true);
    window.removeEventListener("pointerup", up, true);
    window.removeEventListener("pointercancel", cancel, true);
    window.removeEventListener("pointerout", leave, true);
    window.removeEventListener("touchend", touchEnd, true);
    window.removeEventListener("wheel", wheel, true);
    window.removeEventListener("contextmenu", context, true);
    touch.current = null;
  };
}
