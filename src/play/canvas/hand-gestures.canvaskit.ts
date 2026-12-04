// The table's gestures on the web and the desktop (docs/design-system-table.md, Pointer and keys): the phone's (hand-gestures.native.ts), unchanged and
// returned as they are, plus a mouse's. metro.config.js serves this file in place of the phone's on the web platform only, and it imports the phone's without the
// file extension (Metro keeps one answer for a specifier a folder asks twice), so the phone's bundle never sees it. The mouse adds three things to what a press
// already does (the drag, the tap, the 350 ms hold and the 150 ms scrub stay):
//   - a pointer resting over the hand raises and spreads it as the scrub does and lifts the card under it, with no haptic (hand-hover.ts), over the resting hand
//     (hand-scrub.canvaskit.ts); the hand stays risen while the pointer is inside it as drawn, settles after a grace outside it (web/hand-pointer.ts), and a click on a
//     risen card leaves it risen; after a press that was not on a risen card it does not rise again until the pointer has left the hand (its strip and its cards);
//   - the cursor over the canvas: a pointer over what a left click acts on, grabbing during a drag, set on the element so the canvas does not render again;
//   - the wheel over the open hand steps the lifted card (hand-hover.ts);
//   - a right click opens the preview the hold opens (a pile opens its list, as the hold does); the browser's own menu is off for it, and a finger's long press,
//     which Chromium also sends as a `contextmenu`, does nothing more than the hold did (web/touch-press.ts);
//   - the keys (web/hand-keys.ts): Left and Right raise the hand as the hover does and lift the next card along, Enter does what a click on the lifted card does, Up
//     shows it large, and Down or Escape lowers the hand.
// They read the page's own pointer events, not a gesture: a gesture composed beside the phone's race would make its drag, scrub, hold and tap run together, and a
// hover that stayed active would cancel a drag. The table's canvas is the event's target only where nothing covers it, so the command column and a sheet shut the
// mouse out as they do a touch; the spotlight's canvas takes no pointer, so while a spotlight plays each handler checks `live` and does nothing. A press on the risen hand is a press on the card it is drawn on, not on the resting hand under it: the
// phone's gesture never sees it, a click taps that card and leaves the hand risen, and a move past the slop hands the press to the phone's drag from a point on that card's resting place (a pointer press
// the gesture reads as its own), so a drag plays what a drag from the hand plays. A press outside the risen hand closes it and goes to the phone's gesture as it
// is. A touch never opens the hover, nor does the mouse move Windows sends at a finger's point (web/touch-press.ts). Nothing here sends an intent but the tap the press is.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { cancelAnimation, useAnimatedReaction, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { GRAB_STEP, grabPoint, hoverCard, stepCard, wheelAdvance } from "./hand-hover.ts";
import { SCRUB_SLOP } from "./hand-scrub.ts";
import { useTableGestures as usePhoneGestures, type Scrub } from "./hand-gestures.native";
import { hitSlot } from "../layout/hits.ts";
import { arrowLift, registerHand, type HandAct } from "./web/hand-keys.ts";
import { createGrace, cursorFor, GRACE_MS, hoverAct, holdsHover, liftAfter } from "./web/hand-pointer.ts";
import { setScrubUnder } from "./web/scrub-under.ts";
import { menuByTouch, moveByTouch, touchMarkAfter, type TouchMark } from "./web/touch-press.ts";
import { timing } from "../../ui/motion-run.ts";
import { MOTION } from "../../ui/motion-tokens.ts";

export type { Scrub };

type Args = Parameters<typeof usePhoneGestures>[0];

// A press on the risen hand: the card it is on, where it started and the canvas it was on; `drag` once the phone's drag has it.
type Press = { id: string; x: number; y: number; target: HTMLCanvasElement; pointerId: number; drag: boolean };

// Where a point is on the table's canvas, or null when the table's canvas is not what is there (the canvas is the one as tall as the table's, and as wide or wider:
// it draws under the command column too).
function onTable(target: EventTarget | null, clientX: number, clientY: number, canvas: { width: number; height: number }): { x: number; y: number } | null {
  if (!(target instanceof HTMLCanvasElement)) return null;
  const box = target.getBoundingClientRect();
  if (Math.abs(box.height - canvas.height) > 1 || box.width < canvas.width - 1) return null;
  return { x: clientX - box.left, y: clientY - box.top };
}

// The hover's state and its page events, driving the phone's scrub values (the canvas draws the pose from them).
function useMouse({ layout, canvas, k, live, draggable, onTap, onPreview }: Args, scrub: Scrub) {
  const { rise, apart, lift: lifted, index, left, drop, spread } = scrub;
  const riseTiming = useMemo(() => timing(MOTION.scrubRise, k), [k]);
  const apartTiming = useMemo(() => timing(MOTION.scrubSpread, k), [k]);
  const liftTiming = useMemo(() => timing(MOTION.scrubLift, k), [k]);
  const fallTiming = useMemo(() => timing(MOTION.scrubFall, k), [k]);
  // The hand is open because of the pointer; the wheel's unspent distance.
  const open = useSharedValue(false);
  const rest = useSharedValue(0);
  // After a press on the hand the hover waits for the pointer to leave it (a card the press picked is drawn whole above the strip, so leaving the strip is not enough);
  // it lives here, not in the page events below, because a press changes the table and the events are bound again.
  const held = useSharedValue(false);
  // The hand is open because of a key: Enter, Up, Down and Escape act on it only then (web/hand-keys.ts).
  const keyed = useSharedValue(false);
  const pressed = useRef<Press | null>(null);
  // The grace before a pointer outside the risen hand lowers it; where the last left press that a drag could start began (the cursor); the canvas the cursor was set on;
  // the card ids the lift was last placed among (the hand's cards change under an open hand).
  const grace = useMemo(() => createGrace(GRACE_MS), []);
  const grab = useRef<{ x: number; y: number } | null>(null);
  const painted = useRef<HTMLCanvasElement | null>(null);
  const frame = useRef(0);
  const placed = useRef<readonly string[]>(spread.ids);
  // The type of the last press on the page, for a `contextmenu` that does not say its own (web/touch-press.ts).
  const lastPress = useRef("");
  // Where the last finger was, so the hover leaves alone the mouse move Windows sends at a finger's point (web/touch-press.ts).
  const touch = useRef<TouchMark>(null);
  const { width: canvasWidth, height: canvasHeight } = canvas;

  // The card under the pointer lifts over the lift token (at once under reduced motion); the one it left settles back over the same.
  const lifting = useCallback(
    (next: number) => {
      const before = index.get();
      index.set(next);
      setScrubUnder(next);
      cancelAnimation(drop);
      left.set(before);
      drop.set(before >= 0 && k !== 0 ? lifted.get() : 0);
      if (before >= 0 && k !== 0) drop.set(withTiming(0, liftTiming));
      cancelAnimation(lifted);
      lifted.set(0);
      if (next >= 0) lifted.set(k === 0 ? 1 : withTiming(1, liftTiming));
    },
    [index, left, drop, lifted, k, liftTiming],
  );

  // The hand goes back down, at once under reduced motion.
  const close = useCallback(() => {
    grace.cancel();
    if (!open.get()) return;
    open.set(false);
    keyed.set(false);
    rest.set(0);
    index.set(-1);
    setScrubUnder(-1);
    cancelAnimation(lifted);
    lifted.set(0);
    cancelAnimation(drop);
    drop.set(0);
    left.set(-1);
    rise.set(k === 0 ? 0 : withTiming(0, fallTiming));
    apart.set(k === 0 ? 0 : withTiming(0, fallTiming));
  }, [grace, open, keyed, rest, index, lifted, drop, left, rise, apart, k, fallTiming]);

  // The hand rises and spreads as the scrub raises it, at once under reduced motion.
  const raise = useCallback(() => {
    if (open.get()) return;
    open.set(true);
    cancelAnimation(rise);
    cancelAnimation(apart);
    rise.set(k === 0 ? 1 : withTiming(1, riseTiming));
    apart.set(k === 0 ? 1 : withTiming(1, apartTiming));
  }, [open, rise, apart, k, riseTiming, apartTiming]);

  // A key's act on the hand: an arrow raises it on its first card (Right) or its last (Left) and then moves the lift along; the others need a hand a key raised.
  const onKey = useCallback(
    (act: HandAct) => {
      const count = spread.ids.length;
      if (live.get() || count === 0) return;
      if (act === "prev" || act === "next") {
        const next = arrowLift(act, count, open.get(), index.get());
        raise();
        keyed.set(true);
        if (next !== index.get()) lifting(next);
        return;
      }
      // A hand the pointer opened takes Up only (the card it has lifted, shown large); a key's takes them all.
      if (!keyed.get() && !(act === "look" && open.get())) return;
      const id = spread.ids[index.get()];
      close();
      if (id === undefined || act === "close") return;
      if (act === "play") onTap(id);
      else onPreview(id);
    },
    [spread, live, open, index, keyed, raise, lifting, close, onTap, onPreview],
  );
  useEffect(() => registerHand({ ready: () => !live.get() && spread.ids.length > 0, keyed: () => keyed.get() && open.get(), open: () => open.get(), run: onKey }), [live, spread, keyed, open, onKey]);

  // The hand's cards change under an open hand (the tapped card becomes the raised one, a card is played): the lift stays on the same card, else the nearest place, and
  // an emptied hand goes down. Before the frame is drawn, so the lifted copy never shows another card.
  useLayoutEffect(() => {
    const before = placed.current;
    placed.current = spread.ids;
    if (!open.get() || before === spread.ids) return;
    if (spread.ids.length === 0) {
      close();
      return;
    }
    const next = liftAfter(before, index.get(), spread.ids);
    if (next !== index.get()) lifting(next);
  }, [spread, open, index, lifting, close]);
  // A spotlight that starts lowers the hand, the pointer moving or not.
  useAnimatedReaction(
    () => live.get(),
    (now) => {
      if (now) scheduleOnRN(close);
    },
    [live, close],
  );
  // The hand goes down when the table goes (an Activity hides it) or the motion scale changes, not when a layout change binds the events again below.
  useEffect(
    () => () => {
      grace.cancel();
      close();
    },
    [grace, close],
  );

  // The page's own events. Removed when the table goes, and bound again when it shows (an Activity) and when the layout changes.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const here = { width: canvasWidth, height: canvasHeight };
    const instant = k === 0;
    // The cursor over the canvas, set on its element so the canvas does not render again for a move: a pointer over what a left click acts on, grabbing during a drag.
    const paint = (target: EventTarget | null, over: boolean, dragging: boolean) => {
      if (!(target instanceof HTMLCanvasElement)) return;
      target.style.cursor = cursorFor(over, dragging);
      painted.current = target;
    };
    const overSlot = (x: number, y: number) => hitSlot(layout.slots, x, y) >= 0;
    // The pointer moved with no button down: open the hand on a hand card, follow the pointer while open, close it after the grace outside the drawn hand (at once off the
    // table's canvas). A finger's move, and a mouse move Windows sends for a finger, do nothing to the hover: the phone's gesture has the finger.
    const move = (event: PointerEvent) => {
      if (!event.isTrusted) return;
      const press = pressed.current;
      if (press) {
        if (!press.drag && Math.hypot(event.clientX - press.x, event.clientY - press.y) > SCRUB_SLOP) startDrag(press, event);
        if (press.drag) paint(press.target, false, true);
        return;
      }
      const byTouch = moveByTouch(event, touch.current);
      touch.current = touchMarkAfter(event, touch.current);
      if (byTouch) return;
      const where = onTable(event.target, event.clientX, event.clientY, here);
      const grabbing = event.buttons !== 0 && grab.current !== null && Math.hypot(event.clientX - grab.current.x, event.clientY - grab.current.y) > SCRUB_SLOP;
      const at = event.buttons !== 0 || live.get() ? null : where;
      const next = at ? hoverCard(spread, layout.slots, at.x, at.y, open.get(), index.get()) : -1;
      if (where) paint(event.target, !live.get() && (next >= 0 || overSlot(where.x, where.y)), grabbing);
      if (held.get()) {
        if (next >= 0) return;
        held.set(false);
      }
      const act = hoverAct({ onCanvas: at !== null, next, open: open.get(), instant });
      if (act === "close") close();
      else if (act === "grace") grace.start(close);
      else if (act === "raise") {
        grace.cancel();
        raise();
        if (next !== index.get()) lifting(next);
      }
    };
    // The drag: the phone's gesture is handed a press on the card's resting place (`grabPoint`), a first move past the slop that is still on the card (its pan picks the card
    // up where it has gone past the slop, and counts the pointer's travel from there) and a move to where the pointer is, so the card is picked up and follows the pointer.
    // The hand goes down as a drag from it does, and stays down until the pointer has left it.
    const startDrag = (press: Press, event: PointerEvent) => {
      const home = grabPoint(layout.slots, press.id);
      press.drag = true;
      held.set(true);
      close();
      if (!home) return;
      const box = press.target.getBoundingClientRect();
      const common = { pointerId: press.pointerId, pointerType: event.pointerType, button: 0, buttons: 1, bubbles: true, cancelable: true, composed: true, isPrimary: event.isPrimary };
      const at = (x: number, y: number) => ({ ...common, clientX: box.left + x, clientY: box.top + y });
      press.target.dispatchEvent(new PointerEvent("pointerdown", at(home.x, home.y)));
      press.target.dispatchEvent(new PointerEvent("pointermove", at(home.x, home.y + GRAB_STEP)));
      press.target.dispatchEvent(new PointerEvent("pointermove", { ...common, clientX: event.clientX, clientY: event.clientY }));
    };
    // A press on the risen hand is a press on the card drawn under the pointer; any other press closes the hand and goes on to the phone's gesture. A playing
    // spotlight's skip is a press too, so it is left alone.
    const down = (event: PointerEvent) => {
      if (event.isTrusted) lastPress.current = event.pointerType;
      if (event.isTrusted) touch.current = touchMarkAfter(event, touch.current);
      if (!event.isTrusted || event.button !== 0) return;
      grace.cancel();
      const place = onTable(event.target, event.clientX, event.clientY, here);
      const at = open.get() && !live.get() ? place : null;
      const card = at ? hoverCard(spread, layout.slots, at.x, at.y, true, index.get()) : -1;
      const id = spread.ids[card];
      // A press on the hand but not on a risen card (its strip, its cards, or an open hand's surroundings) holds the hand down until the pointer has left it; a click on a
      // risen card holds nothing.
      if (place && holdsHover({ card, open: open.get(), onHand: hoverCard(spread, layout.slots, place.x, place.y, false) >= 0 })) held.set(true);
      const under = place ? layout.slots[hitSlot(layout.slots, place.x, place.y)] : undefined;
      grab.current = place && (id !== undefined || (under !== undefined && draggable.includes(under.id))) ? { x: event.clientX, y: event.clientY } : null;
      if (id === undefined || !(event.target instanceof HTMLCanvasElement)) {
        close();
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      pressed.current = { id, x: event.clientX, y: event.clientY, target: event.target, pointerId: event.pointerId, drag: false };
    };
    // After a tap the table may have put a sheet, a preview or an overlay over the canvas: a frame later, a hand whose pointer is no longer over the canvas goes down.
    const settleAfterTap = (x: number, y: number) => {
      cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(() => {
        frame.current = requestAnimationFrame(() => {
          if (!onTable(document.elementFromPoint(x, y), x, y, here)) close();
        });
      });
    };
    // Let go without a move past the slop: a click on that card, which stays risen while the pointer stays in the hand.
    const up = (event: PointerEvent) => {
      if (event.isTrusted) touch.current = touchMarkAfter(event, touch.current);
      grab.current = null;
      const press = pressed.current;
      if (!event.isTrusted || !press) return;
      pressed.current = null;
      if (event.button !== 0) return;
      if (!press.drag) {
        onTap(press.id);
        settleAfterTap(event.clientX, event.clientY);
      }
    };
    const cancel = (event: PointerEvent) => {
      if (!event.isTrusted) return;
      pressed.current = null;
      grab.current = null;
      touch.current = touchMarkAfter(event, touch.current);
    };
    const leave = (event: PointerEvent) => {
      if (event.relatedTarget === null && !pressed.current) close();
    };
    // The wheel steps the lifted card; one card a notch of a mouse wheel.
    const wheel = (event: WheelEvent) => {
      if (!open.get() || event.ctrlKey || !onTable(event.target, event.clientX, event.clientY, here)) return;
      event.preventDefault();
      const along = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      const { steps, rest: kept } = wheelAdvance(rest.get(), along, event.deltaMode);
      rest.set(kept);
      const next = stepCard(index.get(), spread.ids.length, steps);
      if (steps !== 0 && next !== index.get()) lifting(next);
    };
    // A right click: the card the open hand has lifted when the pointer is on the risen hand, else what is under the pointer on the table (a face-up, held or dead
    // card the hold would open; a facedown card under a location opens the location; a pile opens its list). Not while a spotlight plays, whose skip is a left press, and not
    // for a finger's long press, whose hold the phone's gesture has already answered. The page's own menu is off over the table.
    const context = (event: MouseEvent) => {
      const at = onTable(event.target, event.clientX, event.clientY, here);
      if (!at) return;
      event.preventDefault();
      if (live.get() || menuByTouch(event, lastPress.current)) return;
      const under = open.get() ? spread.ids[hoverCard(spread, layout.slots, at.x, at.y, true, index.get())] : undefined;
      if (under !== undefined) {
        onPreview(under);
        return;
      }
      close();
      const slot = layout.slots[hitSlot(layout.slots, at.x, at.y)];
      if (!slot) return;
      if (slot.kind === "pile") onTap(slot.id);
      else if (slot.faceDown && slot.opens !== undefined) onPreview(slot.opens);
      else if (!slot.faceDown || slot.held || slot.dead) onPreview(slot.id);
    };
    window.addEventListener("pointermove", move, true);
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("pointerup", up, true);
    window.addEventListener("pointercancel", cancel, true);
    window.addEventListener("pointerout", leave, true);
    window.addEventListener("wheel", wheel, { capture: true, passive: false });
    window.addEventListener("contextmenu", context, true);
    return () => {
      window.removeEventListener("pointermove", move, true);
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointerup", up, true);
      window.removeEventListener("pointercancel", cancel, true);
      window.removeEventListener("pointerout", leave, true);
      window.removeEventListener("wheel", wheel, true);
      window.removeEventListener("contextmenu", context, true);
      touch.current = null;
    };
  }, [layout, spread, canvasWidth, canvasHeight, k, live, draggable, onTap, onPreview, open, held, pressed, touch, rest, index, grace, raise, lifting, close]);
  // The cursor goes back to the browser's own, and a check after a tap is dropped, when the table goes.
  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      if (painted.current) painted.current.style.cursor = "";
    },
    [],
  );
}

export function useTableGestures(args: Args) {
  const phone = usePhoneGestures(args);
  useMouse(args, phone.scrub);
  return phone;
}
