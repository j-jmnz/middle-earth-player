// The mouse's page events over the table on the web and the desktop (docs/design-system-table.md, Pointer and keys; hand-gestures.canvaskit.ts binds them): the hover's
// move, the press on a hand card, the click, the drag hand-off, the wheel, the right click and the end of a finger's touch, and an arrow key's step of the lift. Plain
// functions, not a hook: the hook passes what they share (the lift's values, the refs, the actions that lower and lift a card) and removes the events when the table
// goes. Nothing here sends an intent but the tap a press is.
import { grabPoint, onHandCard, pointedCard, restingCardAt, stepCard, stepHolds, steppedFrom, wheelAdvance, type MouseHand, type Stepped } from "./hand-hover.ts";
import { SCRUB_SLOP } from "../hand-scrub.ts";
import { handToDrag, type Press } from "./hand-drag.ts";
import { arrowLift } from "./hand-keys.ts";
import { hoverAct, holdsHover, leavesCanvas, underPointer } from "./hand-pointer.ts";
import type { Rig } from "./hand-rig.ts";
import { onTable } from "./on-table.ts";
import { menuByTouch, moveByTouch, touchMarkAfter, type TouchMark } from "./touch-press.ts";
import { hitSlot, hitZone, type ZoneRect } from "../../layout/hits.ts";
import type { CardSlot, TableLayout } from "../../layout/layout.ts";

// A shared value, or the part of one the events use.
type Box<T> = { get: () => T; set: (value: T) => void };
type Ref<T> = { current: T };

export type HandEvents = {
  layout: TableLayout;
  // The hand the pointer is tested against (hand-hover.ts).
  hand: Ref<MouseHand>;
  here: { width: number; height: number };
  // The zones the open moment asks about: a click in one picks it (hand-gestures.native.ts).
  asked: readonly ZoneRect[];
  // The cards a press can lift: the ones that can be played and the hand's own, which can be ordered.
  draggable: readonly string[];
  rig: Rig;
  // Playing now (a spotlight), the lifted card's index (-1 for none), the hover held down, the wheel's unspent distance.
  live: Box<boolean>;
  index: Box<number>;
  held: Box<boolean>;
  rest: Box<number>;
  // What the last wheel or key step left behind, and where the pointer last was on the table (null off it).
  stepped: Ref<Stepped | null>;
  pointer: Ref<{ x: number; y: number } | null>;
  pressed: Ref<Press | null>;
  grab: Ref<{ x: number; y: number } | null>;
  tapped: Ref<{ id: string; before: readonly CardSlot[] } | null>;
  lastPress: Ref<string>;
  touch: Ref<TouchMark>;
  close: () => void;
  lifting: (next: number) => void;
  onTap: (cardId: string) => void;
  onPreview: (cardId: string) => void;
  /** An online table: a right click on empty ground or a pile asks for the place menu at the point (the phone's long press does the same). */
  onHoldAt?: (x: number, y: number) => void;
};

/** An arrow key's step of the lift: the first or last card with none lifted, else the next along. */
export function arrowStep(d: Pick<HandEvents, "hand" | "index" | "held" | "stepped" | "pointer" | "rig" | "lifting">, act: "prev" | "next"): void {
  const now = d.index.get();
  const next = arrowLift(act, d.hand.current.ids.length, now >= 0, now);
  // The key takes the hand over, so a press that held the hover down holds it no longer.
  d.held.set(false);
  d.rig.grace.cancel();
  if (next === now) return;
  // The still pointer keeps the card stepped to, as after a wheel step.
  const at = d.pointer.current;
  if (at && !(d.stepped.current && stepHolds(d.stepped.current, d.hand.current, at.x, at.y))) d.stepped.current = steppedFrom(d.hand.current, at.x, at.y, now);
  d.lifting(next);
}

const isCanvas = (node: unknown): boolean => node instanceof HTMLCanvasElement;

/** Binds the page's pointer, wheel and context-menu events; returns their removal. */
export function bindHandEvents(d: HandEvents): () => void {
  const { layout, hand, here, asked, draggable, rig, live, index, held, rest, stepped, pointer, pressed, grab, tapped, lastPress, touch, close, lifting, onTap, onPreview, onHoldAt } = d;
  const { grace } = rig;
  const pointed = (x: number, y: number) => pointedCard(hand.current, stepped.current, x, y, index.get());
  // Whether a left click at a point of the table acts on something the pointer is over: a hand card, a card or a pile of the table, or an asked zone.
  const overSomething = (x: number, y: number) => !live.get() && (pointed(x, y) >= 0 || hitSlot(layout.slots, x, y) >= 0 || hitZone(asked, undefined, x, y) !== "");
  // The cursor after a press ends (a drop or a click): where the pointer is now, not a drag's.
  const paintAt = (event: PointerEvent) => {
    const where = onTable(event.target, event.clientX, event.clientY, here);
    if (where && event.target instanceof HTMLCanvasElement) rig.paint(event.target, overSomething(where.x, where.y), false);
  };
  // The pointer moved with no button down: lift the card under it, and lower the lifted one after the grace off the hand and that card (at once off the table's canvas). A finger's move, and a mouse move Windows sends for a finger, do nothing to the hover: the phone's gesture has the finger.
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
    pointer.current = where;
    if (stepped.current && !(at && stepHolds(stepped.current, hand.current, at.x, at.y))) stepped.current = null;
    const next = at ? pointed(at.x, at.y) : -1;
    if (where && event.target instanceof HTMLCanvasElement) rig.paint(event.target, next >= 0 || overSomething(where.x, where.y), grabbing);
    if (held.get()) {
      if (next >= 0) return;
      held.set(false);
    }
    const act = hoverAct({ onCanvas: at !== null, next, open: index.get() >= 0 });
    if (act === "close") close();
    else if (act === "grace") grace.start(close);
    else if (act === "lift") {
      grace.cancel();
      if (next !== index.get()) lifting(next);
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
  // A press while a card is lifted is a press on the card the pointer is on, above the hand's zone too; any other press lowers the lift and goes on to the phone's
  // gesture. A playing spotlight's skip is a press too, so it is left alone.
  const down = (event: PointerEvent) => {
    if (event.isTrusted) lastPress.current = event.pointerType;
    if (event.isTrusted) touch.current = touchMarkAfter(event, touch.current);
    if (!event.isTrusted || event.button !== 0) return;
    grace.cancel();
    tapped.current = null;
    const place = onTable(event.target, event.clientX, event.clientY, here);
    const open = index.get() >= 0;
    const card = open && place && !live.get() ? pointed(place.x, place.y) : -1;
    const id = hand.current.ids[card];
    // A press on the hand but on no lifted-hand card holds the lift down until the pointer has left the hand.
    if (place && holdsHover({ card, open, onHand: restingCardAt(hand.current, place.x, place.y) >= 0 })) held.set(true);
    const under = place ? layout.slots[hitSlot(layout.slots, place.x, place.y)] : undefined;
    grab.current = place && (id !== undefined || (under !== undefined && draggable.includes(under.id))) ? { x: event.clientX, y: event.clientY } : null;
    if (id === undefined || !(event.target instanceof HTMLCanvasElement)) {
      close();
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    const [pressedHand, lifted] = [hand.current, index.get()];
    const on = (x: number, y: number) => onHandCard(pressedHand, card, lifted, x, y);
    pressed.current = { id, x: event.clientX, y: event.clientY, target: event.target, pointerId: event.pointerId, on, drag: false };
  };
  // Let go before a drag started (no move past the slop that left the card): a click on that card. The table answers it (`tapped`): what it did to the card says whether the lift stays.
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
  // The pointer left the canvas for the window or for what slid over it (a sheet under a stationary pointer): the lift goes down without waiting for a move.
  const leave = (event: PointerEvent) => {
    if (!leavesCanvas(event.target, event.relatedTarget, isCanvas)) return;
    pointer.current = null;
    if (!pressed.current) close();
  };
  // The wheel steps the lifted card, which lifts in place as the hover's does; one card a notch of a mouse wheel.
  const wheel = (event: WheelEvent) => {
    const at = onTable(event.target, event.clientX, event.clientY, here);
    if (index.get() < 0 || event.ctrlKey || !at) return;
    event.preventDefault();
    const along = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    const { steps, rest: kept } = wheelAdvance(rest.get(), along, event.deltaMode);
    rest.set(kept);
    const next = stepCard(index.get(), hand.current.ids.length, steps);
    if (steps === 0 || next === index.get()) return;
    // Further notches keep the first step's record while it holds.
    if (!(stepped.current && stepHolds(stepped.current, hand.current, at.x, at.y))) stepped.current = steppedFrom(hand.current, at.x, at.y, index.get());
    grace.cancel();
    lifting(next);
  };
  // A right click lowers the lift and opens the hand card under the pointer, else what is under the pointer on the table (web/hand-pointer.ts,
  // `underPointer`). Not while a spotlight plays, whose skip is a left press, and not for a finger's long press, whose hold the phone's gesture has already answered.
  // The page's own menu is off over the table.
  const context = (event: MouseEvent) => {
    const at = onTable(event.target, event.clientX, event.clientY, here);
    if (!at) return;
    event.preventDefault();
    if (live.get() || menuByTouch(event, lastPress.current)) return;
    const { target } = underPointer(hand.current, stepped.current, at.x, at.y, index.get());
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
