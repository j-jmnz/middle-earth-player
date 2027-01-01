// The table's gestures on the web and the desktop (docs/design-system-table.md, Pointer and keys): the phone's (hand-gestures.native.ts), returned with its scrub's
// refusal made to hold on the web (web/scrub-refuse.ts), plus a mouse's. metro.config.js serves this file in place of the phone's on the web platform only, and it imports the phone's without the file extension (Metro
// keeps one answer for a specifier a folder asks twice), so the phone's bundle never sees it. The mouse adds to what a press already does (the drag, the tap, the 350 ms
// hold and the 150 ms scrub stay):
//   - a pointer resting over a hand card lifts that card in place, with no haptic (hand-hover.ts); the hand never rises, spreads or slides under a mouse; the lift
//     stays while the pointer is on the card's resting place or on the lifted card, lowers after a grace outside (web/hand-pointer.ts), and a click that only picks
//     inside the hand leaves it up, while a click that starts a play lowers it and holds it down until the pointer has left the hand; after a press that was on no
//     card it does not lift again until the pointer has left the hand;
//   - the cursor over the canvas, set on the element so the canvas does not render again (web/hand-rig.ts);
//   - the wheel over a lifted card steps the lift (hand-hover.ts);
//   - a right click opens the preview the hold opens (a pile opens its list, as the hold does) and lowers the lift; the browser's own menu is off for it, and a finger's
//     long press, which Chromium also sends as a `contextmenu`, does nothing more than the hold did (web/touch-press.ts);
//   - the keys (web/hand-keys.ts): Left and Right lift a card as the hover does and move the lift along, Enter does what a click on the lifted card does, Up
//     shows it large (a pointer's lift takes Up too), and Down or Escape lowers it. Shift with Left or Right moves the lifted card itself along the hand.
// They read the page's own pointer events, not a gesture: a gesture composed beside the phone's race would make its drag, scrub, hold and tap run together, and a hover
// that stayed active would cancel a drag. The table's canvas is the event's target only where nothing covers it, so the command column and a sheet shut the mouse out as
// they do a touch; the spotlight's canvas takes no pointer, so while a spotlight plays, or revealed cards wait for taps, each handler checks `live` and does nothing. A press while a card is lifted is a press
// on the card the pointer is on: the phone's gesture never sees it, and a move past the slop and off that card hands the press to the phone's drag from a
// point on that card's resting place (web/hand-drag.ts, a pointer press the gesture reads as its own), so a drag plays what a drag from the hand plays. A press on
// no card lowers the lift and goes to the phone's gesture as it is. A touch never opens the hover, nor does the mouse move Windows sends at a finger's point
// (web/touch-press.ts). Nothing here sends an intent but the tap the press is.
// A gamepad's cursor reads the same slots and runs the same click and right click (web/pad-table.ts).
// Holding Alt (Option) over a card a right click would open shows it large beside it, across the middle of the table (web/alt-look-events.ts); it is its own layer and sends no intent.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { cancelAnimation, useAnimatedReaction, useDerivedValue, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { mouseHand, movedStep, type Stepped } from "./web/hand-hover.ts";
import { useTableGestures as usePhoneGestures, type Scrub } from "./hand-gestures.native";
import type { Press } from "./web/hand-drag.ts";
import { registerHand, type HandAct } from "./web/hand-keys.ts";
import { arrowStep, bindHandEvents } from "./web/hand-events.ts";
import { bindAltLookEvents, endAltLook, newAltLookState } from "./web/alt-look-events.ts";
import { altLookStore, type AltLookRequest } from "./web/alt-look-store.ts";
import { afterTap, followHand, GRACE_MS, liftAfter } from "./web/hand-pointer.ts";
import { createRig } from "./web/hand-rig.ts";
import { registerPadCanvas } from "./web/pad-table.ts";
import { setScrubUnder, type MouseLift } from "./web/scrub-under.ts";
import type { TouchMark } from "./web/touch-press.ts";
import { refusingScrub } from "./web/scrub-refuse.ts";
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

// The hover's state and its page events. Returns the lift the canvas draws (hand-scrub.canvaskit.tsx), on values of its own: the phone's scrub values stay the finger's.
function useMouse({ layout, canvas, k, live, draggable, asked, row, onOrder, onTap, onPreview, onHoldAt }: Args): MouseLift {
  const riseTiming = useMemo(() => timing(MOTION.scrubRise, k), [k]);
  const fallTiming = useMemo(() => timing(MOTION.scrubFall, k), [k]);
  // The lifted card (-1 for none) and its clock, the card the lift left and its way back down.
  const index = useSharedValue(-1);
  const lift = useSharedValue(0);
  const left = useSharedValue(-1);
  const drop = useSharedValue(0);
  const { width: canvasWidth, height: canvasHeight, bottom: canvasBottom } = canvas;
  const hand = useMemo(() => mouseHand(layout, { width: canvasWidth, height: canvasHeight, bottom: canvasBottom }), [layout, canvasWidth, canvasHeight, canvasBottom]);
  // The events read it through a ref, so they see the hand of the latest layout.
  const handNow = useRef(hand);
  useLayoutEffect(() => {
    handNow.current = hand;
  }, [hand]);
  // What a press can lift: the cards that can be played, and those the player may order (the cursor shows it).
  const grabbable = useMemo(() => [...draggable, ...row.ids], [draggable, row]);
  // The wheel's unspent distance, what a wheel or key step left behind, and where the pointer last was.
  const rest = useSharedValue(0);
  const stepped = useRef<Stepped | null>(null);
  const pointer = useRef<{ x: number; y: number } | null>(null);
  // After a press on the hand, or a click that started a play, the hover waits for the pointer to leave the hand; it lives here, not in the page events below, because a
  // press changes the table and the events are bound again.
  const held = useSharedValue(false);
  // The card is lifted because of a key: Enter, Down and Escape act on it only then (web/hand-keys.ts).
  const keyed = useSharedValue(false);
  const pressed = useRef<Press | null>(null);
  // The grace timer and the cursor; where the last left press that a drag could start began (the cursor); the click whose answer the table has not drawn yet; the card ids
  // the lift was last placed among (the hand's cards change under a lifted card).
  const rig = useMemo(() => createRig(GRACE_MS), []);
  const grab = useRef<{ x: number; y: number } | null>(null);
  const tapped = useRef<{ id: string; before: readonly CardSlot[] } | null>(null);
  const placed = useRef<readonly string[]>(hand.ids);
  // The type of the last press on the page, for a `contextmenu` that does not say its own (web/touch-press.ts).
  // The place a key moved the lifted card from, until the hand is laid out in its new order.
  const movedFrom = useRef<number | null>(null);
  const lastPress = useRef("");
  // Where the last finger was, so the hover leaves alone the mouse move Windows sends at a finger's point (web/touch-press.ts).
  const touch = useRef<TouchMark>(null);
  // The Alt look's held Alt and last pointer point, kept across the rebinds of the events below (web/alt-look-events.ts).
  const looking = useRef(newAltLookState());
  const { grace } = rig;

  // The card left falls back from where it is (at once under reduced motion).
  const falling = useCallback(() => {
    const before = index.get();
    cancelAnimation(drop);
    left.set(before);
    drop.set(before >= 0 && k !== 0 ? lift.get() : 0);
    if (before >= 0 && k !== 0) drop.set(withTiming(0, fallTiming));
  }, [index, left, drop, lift, k, fallTiming]);

  // The card under the pointer rises; the one it left falls back.
  const lifting = useCallback(
    (next: number) => {
      // A card still on its way down rises from where it is.
      const from = next >= 0 && next === left.get() ? drop.get() : 0;
      falling();
      index.set(next);
      setScrubUnder(next);
      cancelAnimation(lift);
      lift.set(from);
      if (next >= 0) lift.set(k === 0 ? 1 : withTiming(1, riseTiming));
    },
    [index, left, drop, lift, falling, k, riseTiming],
  );

  // The lift goes down, at once under reduced motion.
  const close = useCallback(() => {
    grace.cancel();
    stepped.current = null;
    if (index.get() < 0) return;
    keyed.set(false);
    rest.set(0);
    falling();
    index.set(-1);
    setScrubUnder(-1);
    cancelAnimation(lift);
    lift.set(0);
  }, [grace, keyed, rest, index, falling, lift]);

  // A key's act on the hand: an arrow lifts its first card (Right) or its last (Left) and then moves the lift along; the others need a card a key lifted.
  const onKey = useCallback(
    (act: HandAct) => {
      const count = handNow.current.ids.length;
      if (live.get() || count === 0) return;
      if (act === "prev" || act === "next") {
        keyed.set(true);
        arrowStep({ hand: handNow, index, held, stepped, pointer, rig, lifting }, act);
        return;
      }
      // The lifted card goes one place along the hand, and stays lifted there.
      if (act === "moveLeft" || act === "moveRight") {
        const at = index.get();
        const to = at + (act === "moveRight" ? 1 : -1);
        const moved = row.ids[at];
        if (at < 0 || moved === undefined || to < 0 || to >= row.ids.length) return;
        keyed.set(true);
        grace.cancel();
        movedFrom.current = at;
        onOrder?.(moved, to);
        return;
      }
      // A card the pointer lifted takes Up only (shown large); a key's takes them all.
      if (!keyed.get() && !(act === "look" && index.get() >= 0)) return;
      const id = handNow.current.ids[index.get()];
      close();
      if (id === undefined || act === "close") return;
      if (act === "play") onTap(id);
      else onPreview(id);
    },
    [live, index, keyed, held, rig, grace, row, lifting, close, onOrder, onTap, onPreview],
  );
  useEffect(() => registerHand({ ready: () => !live.get() && handNow.current.ids.length > 0, keyed: () => keyed.get() && index.get() >= 0, open: () => index.get() >= 0, run: onKey }), [live, keyed, index, onKey]);

  // The hand's cards change under a lifted card (a card is played or picked away): the lift stays on the same card, else the nearest place, and an emptied hand has none.
  // The same card moves its index with no animation. Before the frame is drawn, so the lifted copy never shows another card.
  useLayoutEffect(() => {
    const before = placed.current;
    placed.current = hand.ids;
    // A new layout of the same hand keeps what a step left behind; other cards end it.
    if (before.join() === hand.ids.join()) return;
    stepped.current = movedFrom.current === null ? null : movedStep(stepped.current, hand, pointer.current, movedFrom.current);
    movedFrom.current = null;
    cancelAnimation(drop);
    drop.set(0);
    left.set(-1);
    if (index.get() < 0) return;
    if (hand.ids.length === 0) {
      close();
      return;
    }
    const { index: next, kept } = liftAfter(before, index.get(), hand.ids);
    if (next !== index.get() && kept) {
      index.set(next);
      setScrubUnder(next);
    } else if (next !== index.get()) lifting(next);
    // The pointer may now be on another card, or on none: the lift follows it.
    const seen = followHand({ hand, at: pointer.current, index: next, keyed: keyed.get() });
    if (seen === null) return;
    if (seen < 0) grace.start(close);
    else {
      grace.cancel();
      if (seen !== next) lifting(seen);
    }
  }, [hand, index, left, drop, keyed, grace, lifting, close]);
  // The table's answer to a click on a lifted card: when it raised the card to be played (its sheet or its question is open over the table), the lift goes down and stays
  // down until the pointer has left the hand, so the rows the next choice needs are not covered; a pick inside the hand leaves it up.
  useLayoutEffect(() => {
    const tap = tapped.current;
    if (!tap || tap.before === layout.slots) return;
    tapped.current = null;
    if (afterTap(tap.before, layout.slots, tap.id) === "lowers" && index.get() >= 0) {
      held.set(true);
      close();
    }
  }, [layout, index, held, close]);
  // A spotlight that starts lowers the lift and puts the Alt look back, the pointer moving or not.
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
  // The lift goes down when the table goes (an Activity hides it) or the motion scale changes, not when a layout change binds the events again below.
  useEffect(() => close, [close]);
  // The grace timer is cleared and the cursor goes back to the browser's own when the table goes.
  useEffect(() => rig.dispose, [rig]);

  // The table as a gamepad's cursor finds it (web/pad-table.ts): the same slots, and the same click and right click.
  useEffect(() => registerPadCanvas({ slots: layout.slots, asked, width: canvasWidth, height: canvasHeight, shut: () => live.get(), onTap, onPreview, ...(onHoldAt ? { onHoldAt } : {}) }), [layout, asked, canvasWidth, canvasHeight, live, onTap, onPreview, onHoldAt]);

  // The page's own events. Removed when the table goes, and bound again when it shows (an Activity) and when the layout changes.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const here = { width: canvasWidth, height: canvasHeight };
    const unbindHand = bindHandEvents({ layout, hand: handNow, here, asked, draggable: grabbable, rig, live, index, held, rest, stepped, pointer, pressed, grab, tapped, lastPress, touch, close, lifting, onTap, onPreview, onHoldAt });
    // After the hand's events, so the hand has answered a move when the look reads where it stands.
    const unbindLook = bindAltLookEvents({
      layout,
      hand: handNow,
      stepped,
      here,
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
  }, [layout, asked, canvasWidth, canvasHeight, live, grabbable, onTap, onPreview, onHoldAt, held, pressed, touch, rest, index, rig, lifting, close]);
  return useMemo(() => ({ places: hand.places, index, lift, left, drop }), [hand, index, lift, left, drop]);
}

export function useTableGestures(args: Args) {
  const phone = usePhoneGestures(args);
  // While revealed cards wait for taps the mouse leaves the table alone, as it does while a spotlight plays: the phone's tap opens the card that waits.
  const { live, hurry } = args;
  const stepping = hurry.stepping;
  const shut = useDerivedValue(() => live.get() || stepping.get(), [live, stepping]);
  const mouse = useMouse({ ...args, live: shut });
  const scrub = useMemo(() => ({ ...phone.scrub, mouse }), [phone.scrub, mouse]);
  const gesture = useMemo(() => refusingScrub(phone.gesture), [phone.gesture]);
  return { ...phone, gesture, scrub };
}
