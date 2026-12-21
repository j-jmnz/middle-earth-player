// The table's gestures on the web and the desktop (docs/design-system-table.md, Pointer and keys): the phone's (hand-gestures.native.ts), unchanged and returned as they
// are, plus a mouse's. metro.config.js serves this file in place of the phone's on the web platform only, and it imports the phone's without the file extension (Metro
// keeps one answer for a specifier a folder asks twice), so the phone's bundle never sees it. The mouse adds to what a press already does (the drag, the tap, the 350 ms
// hold and the 150 ms scrub stay):
//   - a pointer resting over the hand raises and spreads it as the scrub does and lifts the resting card under it, with no haptic (hand-hover.ts), the spread slid to
//     stand that card under the pointer (web/hand-anchor.ts); the hand stays risen while the pointer is inside it as drawn, settles after a grace outside it (web/hand-pointer.ts),
//     and a click on a risen card that only picks inside the hand leaves it risen, while a click that starts a play lowers it and holds it down until the pointer has left
//     the hand; after a press that was not on a risen card it does not rise again until the pointer has left the hand (its strip and its cards);
//   - the cursor over the canvas, set on the element so the canvas does not render again (web/hand-rig.ts);
//   - the wheel over the open hand steps the lifted card (hand-hover.ts);
//   - a right click opens the preview the hold opens (a pile opens its list, as the hold does) and lowers the hand; the browser's own menu is off for it, and a finger's
//     long press, which Chromium also sends as a `contextmenu`, does nothing more than the hold did (web/touch-press.ts);
//   - the keys (web/hand-keys.ts): Left and Right raise the hand as the hover does and lift the next card along, Enter does what a click on the lifted card does, Up
//     shows it large (a pointer-opened hand takes Up too), and Down or Escape lowers the hand.
// They read the page's own pointer events, not a gesture: a gesture composed beside the phone's race would make its drag, scrub, hold and tap run together, and a hover
// that stayed active would cancel a drag. The table's canvas is the event's target only where nothing covers it, so the command column and a sheet shut the mouse out as
// they do a touch; the spotlight's canvas takes no pointer, so while a spotlight plays, or revealed cards wait for taps, each handler checks `live` and does nothing. A press on the risen hand is a press
// on the card it is drawn on, not on the resting hand under it: the phone's gesture never sees it, and a move past the slop hands the press to the phone's drag from a
// point on that card's resting place (web/hand-drag.ts, a pointer press the gesture reads as its own), so a drag plays what a drag from the hand plays. A press outside the
// risen hand closes it and goes to the phone's gesture as it is. A touch never opens the hover, nor does the mouse move Windows sends at a finger's point
// (web/touch-press.ts). Nothing here sends an intent but the tap the press is.
// A gamepad's cursor reads the same slots and runs the same click and right click (web/pad-table.ts).
// Holding Alt (Option) over a card a right click would open shows it large beside it, across the middle of the table (web/alt-look-events.ts); it is its own layer and sends no intent.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { cancelAnimation, useAnimatedReaction, useDerivedValue, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import type { Spread } from "./hand-scrub.ts";
import { useTableGestures as usePhoneGestures, type Scrub } from "./hand-gestures.native";
import { restingStrip, shiftSpread } from "./web/hand-anchor.ts";
import type { Press } from "./web/hand-drag.ts";
import { arrowLift, registerHand, type HandAct } from "./web/hand-keys.ts";
import { bindHandEvents } from "./web/hand-events.ts";
import { bindAltLookEvents, endAltLook, newAltLookState } from "./web/alt-look-events.ts";
import { altLookStore, type AltLookRequest } from "./web/alt-look-store.ts";
import { afterTap, GRACE_MS, liftAfter } from "./web/hand-pointer.ts";
import { createRig } from "./web/hand-rig.ts";
import { registerPadCanvas } from "./web/pad-table.ts";
import { setScrubUnder } from "./web/scrub-under.ts";
import type { TouchMark } from "./web/touch-press.ts";
import type { CardSlot } from "../layout/layout.ts";
import { keyPrefs } from "../../ui/web/key-prefs.ts";
import { tableSettings } from "../../ui/table-settings.ts";
import { timing } from "../../ui/motion-run.ts";
import { MOTION } from "../../ui/motion-tokens.ts";

export type { Scrub };

type Args = Parameters<typeof usePhoneGestures>[0];

// The Alt look's card is set and put back through one setter (web/alt-look-store.ts).
const setLook = (request: AltLookRequest | null) => altLookStore.getState().set(request);
// A spotlight that starts puts the look back, the pointer moving or not.
function unlook() {
  setLook(null);
}

// The command column's left edge in the page's points (it draws over the canvas's right edge and over the look), or null when it is not drawn.
const commandLeft = () => document.querySelector('[data-testid="command"]')?.getBoundingClientRect().left ?? null;

// The hover's state and its page events, driving the phone's scrub values (the canvas draws the pose from them). Returns the spread the canvas draws: the phone's (anchored
// over the resting hand on the web), slid sideways as a hover opens the hand.
function useMouse({ layout, canvas, k, live, draggable, onTap, onPreview, onHoldAt }: Args, scrub: Scrub): Spread {
  const { rise, apart, lift: lifted, index, left, drop, spread: base } = scrub;
  const riseTiming = useMemo(() => timing(MOTION.scrubRise, k), [k]);
  const apartTiming = useMemo(() => timing(MOTION.scrubSpread, k), [k]);
  const liftTiming = useMemo(() => timing(MOTION.scrubLift, k), [k]);
  const fallTiming = useMemo(() => timing(MOTION.scrubFall, k), [k]);
  // The extra sideways move a hover gave the spread as it opened; it goes back to 0 once the hand has settled.
  const [slide, setSlide] = useState(0);
  const shown = shiftSpread(base, slide);
  // The spread the mouse tests against: the drawn one with its strip cut to the resting hand's width. The events read it through a ref, so a slide set by one move is the one
  // the next move tests before the table has drawn it.
  const aim = restingStrip(shown, layout);
  const aimed = useRef(aim);
  useLayoutEffect(() => {
    aimed.current = aim;
  }, [aim]);
  // The hand is open because of the pointer; the wheel's unspent distance.
  const open = useSharedValue(false);
  const rest = useSharedValue(0);
  // After a press on the hand, or a click that started a play, the hover waits for the pointer to leave the hand (a card the press picked is drawn whole above the strip, so
  // leaving the strip is not enough); it lives here, not in the page events below, because a press changes the table and the events are bound again.
  const held = useSharedValue(false);
  // The hand is open because of a key: Enter, Down and Escape act on it only then (web/hand-keys.ts).
  const keyed = useSharedValue(false);
  const pressed = useRef<Press | null>(null);
  // The grace timer and the cursor; where the last left press that a drag could start began (the cursor); the click whose answer the table has not drawn yet; the card ids
  // the lift was last placed among (the hand's cards change under an open hand).
  const rig = useMemo(() => createRig(GRACE_MS), []);
  const grab = useRef<{ x: number; y: number } | null>(null);
  const tapped = useRef<{ id: string; before: readonly CardSlot[] } | null>(null);
  const placed = useRef<readonly string[]>(shown.ids);
  // The type of the last press on the page, for a `contextmenu` that does not say its own (web/touch-press.ts).
  const lastPress = useRef("");
  // Where the last finger was, so the hover leaves alone the mouse move Windows sends at a finger's point (web/touch-press.ts).
  const touch = useRef<TouchMark>(null);
  // The Alt look's held Alt and last pointer point, kept across the rebinds of the events below (web/alt-look-events.ts).
  const looking = useRef(newAltLookState());
  const { width: canvasWidth, height: canvasHeight } = canvas;
  const { grace } = rig;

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

  // The spread stands `shift` sideways of the phone's: the next test and the next draw use it.
  const slideTo = useCallback(
    (shift: number) => {
      aimed.current = restingStrip(shiftSpread(base, shift), layout);
      setSlide(shift);
    },
    [base, layout],
  );
  // Once the hand has settled the spread goes back to where the keys and the finger's scrub find it.
  useAnimatedReaction(
    () => rise.get() === 0 && !open.get(),
    (settled, was) => {
      if (settled && !was) scheduleOnRN(setSlide, 0);
    },
    [rise, open],
  );

  // A key's act on the hand: an arrow raises it on its first card (Right) or its last (Left) and then moves the lift along; the others need a hand a key raised.
  const onKey = useCallback(
    (act: HandAct) => {
      const count = aimed.current.ids.length;
      if (live.get() || count === 0) return;
      if (act === "prev" || act === "next") {
        const next = arrowLift(act, count, open.get(), index.get());
        if (!open.get()) slideTo(0);
        raise();
        keyed.set(true);
        if (next !== index.get()) lifting(next);
        return;
      }
      // A hand the pointer opened takes Up only (the card it has lifted, shown large); a key's takes them all.
      if (!keyed.get() && !(act === "look" && open.get())) return;
      const id = aimed.current.ids[index.get()];
      close();
      if (id === undefined || act === "close") return;
      if (act === "play") onTap(id);
      else onPreview(id);
    },
    [live, open, index, keyed, slideTo, raise, lifting, close, onTap, onPreview],
  );
  useEffect(() => registerHand({ ready: () => !live.get() && aimed.current.ids.length > 0, keyed: () => keyed.get() && open.get(), open: () => open.get(), run: onKey }), [live, keyed, open, onKey]);

  // The hand's cards change under an open hand (a card is played or picked away): the lift stays on the same card, else the nearest place, and an emptied hand goes down.
  // The same card moves its index with no animation. Before the frame is drawn, so the lifted copy never shows another card.
  useLayoutEffect(() => {
    const before = placed.current;
    placed.current = shown.ids;
    if (!open.get() || before === shown.ids) return;
    if (shown.ids.length === 0) {
      close();
      return;
    }
    const { index: next, kept } = liftAfter(before, index.get(), shown.ids);
    if (next === index.get()) return;
    if (!kept) {
      lifting(next);
      return;
    }
    cancelAnimation(drop);
    drop.set(0);
    left.set(-1);
    index.set(next);
    setScrubUnder(next);
  }, [shown, open, index, left, drop, lifting, close]);
  // The table's answer to a click on a risen card: when it raised the card to be played (its sheet or its question is open over the table), the hand goes down and stays
  // down until the pointer has left the hand's strip, so the rows the next choice needs are not covered; a pick inside the hand leaves it risen.
  useLayoutEffect(() => {
    const tap = tapped.current;
    if (!tap || tap.before === layout.slots) return;
    tapped.current = null;
    if (afterTap(tap.before, layout.slots, tap.id) === "lowers" && open.get()) {
      held.set(true);
      close();
    }
  }, [layout, open, held, close]);
  // A spotlight that starts lowers the hand and puts the Alt look back, the pointer moving or not.
  useAnimatedReaction(
    () => live.get(),
    (now) => {
      if (now) {
        scheduleOnRN(close);
        scheduleOnRN(unlook);
      }
    },
    [live, close],
  );
  // The Alt look is put back, and Alt forgotten, when the table goes (an Activity hides it, an unmount).
  useEffect(() => {
    const state = looking.current;
    return () => endAltLook(state, setLook);
  }, []);
  // The hand goes down when the table goes (an Activity hides it) or the motion scale changes, not when a layout change binds the events again below.
  useEffect(() => close, [close]);
  // The grace timer is cleared and the cursor goes back to the browser's own when the table goes.
  useEffect(() => rig.dispose, [rig]);

  // The table as a gamepad's cursor finds it (web/pad-table.ts): the same slots, and the same click and right click.
  useEffect(() => registerPadCanvas({ slots: layout.slots, width: canvasWidth, height: canvasHeight, shut: () => live.get(), onTap, onPreview, ...(onHoldAt ? { onHoldAt } : {}) }), [layout, canvasWidth, canvasHeight, live, onTap, onPreview, onHoldAt]);

  // The page's own events. Removed when the table goes, and bound again when it shows (an Activity) and when the layout changes.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const here = { width: canvasWidth, height: canvasHeight };
    const unbindHand = bindHandEvents({ layout, base, aimed, here, draggable, rig, live, open, index, held, rest, pressed, grab, tapped, lastPress, touch, close, raise, lifting, slideTo, onTap, onPreview, onHoldAt });
    // After the hand's events, so the hand has answered a move when the look reads where it stands.
    const unbindLook = bindAltLookEvents({
      layout,
      aimed,
      here,
      open: () => open.get(),
      index: () => index.get(),
      live: () => live.get(),
      touch,
      shortcuts: () => keyPrefs.getState().prefs.shortcuts,
      hover: () => tableSettings.getState().settings.fullCardWith === "hover",
      state: looking.current,
      show: setLook,
      commandLeft,
      elementAt: (x, y) => document.elementFromPoint(x, y),
      viewport: () => ({ width: window.innerWidth, height: window.innerHeight }),
    });
    return () => {
      unbindLook();
      unbindHand();
    };
  }, [layout, base, canvasWidth, canvasHeight, live, draggable, onTap, onPreview, onHoldAt, open, held, pressed, touch, rest, index, rig, raise, lifting, close, slideTo]);
  return shown;
}

export function useTableGestures(args: Args) {
  const phone = usePhoneGestures(args);
  // While revealed cards wait for taps the mouse leaves the table alone, as it does while a spotlight plays: the phone's tap opens the card that waits.
  const { live, hurry } = args;
  const stepping = hurry.stepping;
  const shut = useDerivedValue(() => live.get() || stepping.get(), [live, stepping]);
  const spread = useMouse({ ...args, live: shut }, phone.scrub);
  const scrub = spread === phone.scrub.spread ? phone.scrub : { ...phone.scrub, spread };
  return scrub === phone.scrub ? phone : { ...phone, scrub };
}
