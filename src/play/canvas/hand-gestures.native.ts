// The table canvas's gestures (docs/design-system-table.md, Gestures; phase 25), moved out of table-canvas.native.tsx with the hand
// scrub. They race: a drag (a pan from `dragMinDistance`) plays a card, a tap picks, a long press (350 ms) previews a card on the table, and a
// pan that activates after a 150 ms hold on the hand scrubs through it. A longer move before the 150 ms is a drag, so the drag-to-play path
// is never delayed; the scrub is a gesture of its own that fails at once for a press that is not on the hand. All of it runs on the
// UI thread: the finger is read there, the canvas draws from the shared values, and only a change of the card under the finger
// (for the selection tick, the preview at the release, and the pick-up on a forward push) crosses to JavaScript.
//
// The first touch of the drag pan is the hurry and the spotlight's skip (finishMotions, `swallow`); a touch that skipped a spotlight
// does nothing else, and its hold never starts a scrub. While a run of revealed cards waits for taps (motion/reveal-steps.ts) the table
// under the veil takes no touch: a tap or a press on the card that waits opens its preview, and only the Continue moves the run on. A scrub sends no intent and picks nothing: a forward push picks the lifted
// card up into the drag, which follows the finger and, as any drag, picks only when dropped on a target. A card that cannot be
// played is carried too, and let go it shakes and goes home. Any card of the player's own hand can be dragged along it to another place (hand-gap.native.ts): that orders the
// hand, sends no intent, and gives way to a drop target under the finger.
import { useCallback, useEffect, useLayoutEffect, useMemo } from "react";
import { Platform } from "react-native";
import { Gesture } from "react-native-gesture-handler";
import { cancelAnimation, useDerivedValue, useSharedValue, withDelay, withSequence, withTiming, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { finishMotions, type Hurry } from "../motion/card-motion.native.tsx";
import { onRevealed, type RevealHit } from "../motion/reveal.ts";
import { dragMinDistance, HOLD_DRIFT, heldPick, NO_SPREAD, NOT_HELD, pushed, pushing, pushMove, SCRUB_HOLD_MS, slide, spreadLayout, startCard, startsScrub, type Held, type Push, type Spread } from "./hand-scrub.ts";
import { useHandGap, type HandGap } from "./hand/hand-gap.native.ts";
import type { HandRow } from "./hand/hand-row.ts";
import { tickArmed } from "../../ui/haptics.ts";
import { refusedFeedback } from "../../ui/sound/feedback.ts";
import { playSound } from "../../ui/sound/sound.ts";
import { type CardSlot, type TableLayout } from "../layout/layout.ts";
import { hitDrop, hitSlot, hitZone, holdsPlace, type DropRect, type ZoneRect } from "../layout/hits.ts";
import { inHand } from "../layout/slots.ts";
import { timing } from "../../ui/motion-run.ts";
import { MOTION } from "../../ui/motion-tokens.ts";
import { onScrubCancel, scrubMoved, setScrubOpen } from "./scrub-open.ts";
import { dropRects, type DropTarget } from "../store/selection.ts";

/**
 * What the canvas draws the scrub from: the clocks (0 to 1), the card under the finger (-1 for none), the card the finger left and
 * its settling clock (1 to 0), the spread it reads, and the gap a card dragged along the hand opens.
 */
export type Scrub = { rise: SharedValue<number>; apart: SharedValue<number>; lift: SharedValue<number>; index: SharedValue<number>; left: SharedValue<number>; drop: SharedValue<number>; spread: Spread; gap: HandGap };

type Args = {
  layout: TableLayout;
  canvas: { width: number; height: number; bottom: number };
  draggable: readonly string[];
  targets: readonly DropTarget[];
  // The zones the open moment asks about: a tap in one picks it.
  asked: readonly ZoneRect[];
  // The hand the player may order by dragging, as a row of places (hand-row.ts): NO_ROW while they may not. Its cards are lifted even when they cannot be played.
  row: HandRow;
  // The motion scale (0 under reduced motion).
  k: number;
  hurry: Hurry;
  // The revealed card that waits for a tap, as drawn large, or null.
  revealed: SharedValue<RevealHit | null>;
  // The spotlight's: playing now, and the touch that skipped it.
  live: SharedValue<boolean>;
  swallow: SharedValue<boolean>;
  select: (cardId: string | null) => void;
  onTap: (cardId: string) => void;
  // A tap that hits no slot (the table's empty ground, the covered band under the command column): the screen folds an open tray for it.
  onEmptyTap?: () => void;
  onPreview: (cardId: string) => void;
  /** An online table: a long press on empty ground or a pile, at a point of the canvas, asks for the place menu (the menu offers a pile's list). */
  onHoldAt?: (x: number, y: number) => void;
  onDrop: (cardId: string, target: string) => void;
  // A card let go on a drop target, where it was let go: its offset from its slot's centre and its scale. Its copy glides home after it
  // (`onHomed` once there), and a state that plays it at once starts its motion from that point (card-motion.native.tsx, LetGo).
  onLetGo?: (cardId: string, dx: number, dy: number, scale: number) => void;
  onHomed?: (cardId: string) => void;
  // A hand card let go over another place in the hand, and where it was let go, as `onLetGo` has it.
  onPlaced: (cardId: string, to: number, dx: number, dy: number, scale: number) => void;
  // A hand card moved to another place by a key (hand-gestures.canvaskit.ts); a finger only drags one.
  onOrder?: (cardId: string, to: number) => void;
  // An online table only (docs/design-system-table.md, Live signals): the card under a finger that rests (null when it lifts), and the point a dragged card is at, as a share of the canvas, about ten times a second ("" for the card when the drag ended). Absent in local play: nothing crosses to JavaScript for them.
  onRest?: (cardId: string | null) => void;
  onDragAt?: (cardId: string, x: number, y: number) => void;
};

// The gap between two reports of a drag's point, in ms: the sender throttles to about the same, so the worklet need not cross to JavaScript for every frame.
const DRAG_REPORT_MS = 90;

// A card lifted to drag makes the pick-up sound (docs/design-system-table.md, Sound).
function pickedFeedback(): void {
  playSound("card.pick");
}

export function useTableGestures({ layout, canvas, draggable, targets, asked, row, k, hurry, revealed, live, swallow, select, onTap, onEmptyTap, onPreview, onHoldAt, onDrop, onLetGo, onHomed, onPlaced, onRest, onDragAt }: Args) {
  const { progress: hurryProgress, stepping: hurryStepping, clear: hurryClear } = hurry;
  const liftTiming = useMemo(() => timing(MOTION.dragLift, k), [k]);
  const returnTiming = useMemo(() => timing(MOTION.dragReturn, k), [k]);
  const riseTiming = useMemo(() => timing(MOTION.scrubRise, k), [k]);
  const apartTiming = useMemo(() => timing(MOTION.scrubSpread, k), [k]);
  const scrubLiftTiming = useMemo(() => timing(MOTION.scrubLift, k), [k]);
  const fallTiming = useMemo(() => timing(MOTION.scrubFall, k), [k]);
  const refuseTiming = useMemo(() => timing(MOTION.dragRefuse, k), [k]);
  // How far the refusal shake swings each way: 6 pt at Medium, with the layout's UI scale.
  const swing = 6 * (layout.scale ?? 1);

  // What the worklets read: the slots, which of them can be picked up, the selected card's drop rectangles and the spread hand.
  const slots = useSharedValue<readonly CardSlot[]>(layout.slots);
  const lifts = useSharedValue<readonly boolean[]>([]);
  const playable = useSharedValue<readonly boolean[]>([]);
  const drops = useSharedValue<readonly DropRect[]>([]);
  const zones = useSharedValue<readonly ZoneRect[]>([]);
  const spreadNow = useSharedValue<Spread>(NO_SPREAD);
  const { gap, lifted, over, landing, shut, onHand } = useHandGap(row, k);
  // Where the finger's current forward run started during the scrub.
  const push = useSharedValue<Push>({ x: 0, y: 0 });
  // Where the finger came down, which names the card pressed (the finger has drifted by the time a drag or the hold starts), and the card the scrub holds.
  const press = useSharedValue({ x: 0, y: 0 });
  const held = useSharedValue<Held>(NOT_HELD);
  const dragging = useSharedValue(-1);
  const reportedAt = useSharedValue(0);
  const dx = useSharedValue(0);
  const dy = useSharedValue(0);
  const lift = useSharedValue(1);
  const rise = useSharedValue(0);
  const apart = useSharedValue(0);
  const scrubLift = useSharedValue(0);
  const index = useSharedValue(-1);
  const left = useSharedValue(-1);
  const drop = useSharedValue(0);
  const scrubbing = useSharedValue(false);
  // The scrub handed its card to the drag (a forward push): the rest of this touch moves and drops it. Where the finger would be
  // over the card's resting centre, so the card is drawn centred under the finger.
  const carrying = useSharedValue(false);
  const grabX = useSharedValue(0);
  const grabY = useSharedValue(0);
  // A scrub started and JavaScript has not yet been told it closed.
  const begun = useSharedValue(false);

  // The canvas is its three numbers, so a caller's fresh object with the same ones does not spread the hand again.
  const { width: canvasWidth, height: canvasHeight, bottom: canvasBottom } = canvas;
  const spread = useMemo(() => spreadLayout(layout, { width: canvasWidth, height: canvasHeight, bottom: canvasBottom }), [layout, canvasWidth, canvasHeight, canvasBottom]);
  const draggableSet = useMemo(() => new Set(draggable), [draggable]);
  // Set in a layout effect, which runs before the frame is drawn and before a touch can be handled, so a flick that starts right after a
  // render already finds its slots, lifts and drop targets (a passive effect could run a frame later).
  useLayoutEffect(() => {
    slots.set(layout.slots);
    const plays = layout.slots.map((slot) => slot.kind === "card" && draggableSet.has(slot.id));
    playable.set(plays);
    lifts.set(layout.slots.map((slot, at) => plays[at] === true || (inHand(slot) && row.ids.includes(slot.id))));
  }, [layout, draggableSet, row, slots, lifts, playable]);
  useLayoutEffect(() => {
    drops.set(dropRects(layout, targets));
  }, [layout, targets, drops]);
  useLayoutEffect(() => {
    zones.set(asked);
  }, [asked, zones]);
  useLayoutEffect(() => {
    spreadNow.set(spread);
  }, [spread, spreadNow]);

  // The hand goes back down: at once under reduced motion, else over the scrub's fall.
  const settle = useCallback(() => {
    "worklet";
    scrubbing.set(false);
    index.set(-1);
    cancelAnimation(scrubLift);
    scrubLift.set(0);
    cancelAnimation(drop);
    drop.set(0);
    left.set(-1);
    rise.set(k === 0 ? 0 : withTiming(0, fallTiming));
    apart.set(k === 0 ? 0 : withTiming(0, fallTiming));
  }, [scrubbing, index, scrubLift, drop, left, rise, apart, k, fallTiming]);

  // The card under the finger lifts over the lift token (at once under reduced motion); the one it left settles back over the same.
  const lifting = useCallback(
    (next: number) => {
      "worklet";
      const before = index.get();
      index.set(next);
      cancelAnimation(drop);
      left.set(before);
      drop.set(before >= 0 && k !== 0 ? scrubLift.get() : 0);
      if (before >= 0 && k !== 0) drop.set(withTiming(0, scrubLiftTiming));
      cancelAnimation(scrubLift);
      scrubLift.set(0);
      if (next >= 0) scrubLift.set(k === 0 ? 1 : withTiming(1, scrubLiftTiming));
    },
    [index, left, drop, scrubLift, k, scrubLiftTiming],
  );

  // JavaScript hears of the scrub only when the card under the finger changes, to tick, and when it opens and closes (Android Back).
  const onScrub = useCallback((next: number, open: boolean, start = false) => {
    if (scrubMoved(next, open, start)) tickArmed();
  }, []);
  useEffect(() => {
    onScrubCancel(settle);
    return () => {
      onScrubCancel(null);
      setScrubOpen(false);
    };
  }, [settle]);

  // The dragged card is let go at a point: on one of its drop targets the drop picks (the dock asks to confirm it) and the card is
  // drawn where the next state puts it; over another place in the hand it takes that place; anywhere else it goes back and nothing is
  // asked. A card that cannot be played, let go off the hand, plays the reject haptic and first shakes there (not under reduced motion),
  // saying the move is not legal. A touch cut short (`ended` false: a call, a system gesture) asks and moves nothing. The drag pan and a carried scrub card end here.
  const release = useCallback(
    (x: number, y: number, ended: boolean) => {
      "worklet";
      const at = dragging.get();
      const slot = slots.get()[at];
      if (at < 0 || !slot) return;
      const target = ended ? hitDrop(drops.get(), x, y) : "";
      const scale = lift.get();
      lift.set(1);
      const placed = ended && target === "" ? landing() : null;
      if (placed) {
        // The copy starts for its new place until the new order is drawn, which moves the card on from the point it was let go.
        dragging.set(-1);
        scheduleOnRN(onPlaced, slot.id, placed.to, dx.get(), dy.get(), scale);
        if (k === 0) {
          dx.set(0);
          dy.set(0);
          return;
        }
        lift.set(scale);
        lift.set(withTiming(1, returnTiming));
        dx.set(withTiming(placed.dx, returnTiming, () => dx.set(0)));
        dy.set(
          withTiming(placed.dy, returnTiming, () => {
            dy.set(0);
            if (onHomed) scheduleOnRN(onHomed, slot.id);
          }),
        );
        return;
      }
      shut();
      const refused = ended && target === "" && !playable.get()[at] && !onHand(y);
      if (refused) scheduleOnRN(refusedFeedback);
      if (refused && k !== 0) {
        const from = dx.get();
        const shake = refuseTiming.duration * 4;
        dx.set(withSequence(withTiming(from + swing, refuseTiming), withTiming(from - swing, refuseTiming), withTiming(from + swing / 2, refuseTiming), withTiming(from, refuseTiming), withTiming(0, returnTiming)));
        dy.set(
          withDelay(
            shake,
            withTiming(0, returnTiming, () => {
              dragging.set(-1);
              scheduleOnRN(select, null);
            }),
          ),
        );
        return;
      }
      // On a target the drop picks, and the copy glides home from where it was let go (it no longer snaps there): the table keeps drawing it
      // until it is home, and a state that plays the card at once moves it on from the point it was let go.
      if (target !== "" && k !== 0) {
        dragging.set(-1);
        if (onLetGo) scheduleOnRN(onLetGo, slot.id, dx.get(), dy.get(), scale);
        scheduleOnRN(onDrop, slot.id, target);
        lift.set(scale);
        lift.set(withTiming(1, returnTiming));
        dx.set(withTiming(0, returnTiming));
        dy.set(
          // Home, or cut short by a new touch (which puts it home at once).
          withTiming(0, returnTiming, () => {
            if (onHomed) scheduleOnRN(onHomed, slot.id);
          }),
        );
        return;
      }
      if (target !== "" || k === 0) {
        dx.set(0);
        dy.set(0);
        dragging.set(-1);
        if (target !== "") scheduleOnRN(onDrop, slot.id, target);
        else scheduleOnRN(select, null);
        return;
      }
      dx.set(withTiming(0, returnTiming));
      dy.set(
        // Finished or cut short by a new touch, the lifted card is put down.
        withTiming(0, returnTiming, () => {
          dragging.set(-1);
          scheduleOnRN(select, null);
        }),
      );
    },
    [slots, playable, dragging, drops, lift, dx, dy, k, returnTiming, refuseTiming, swing, landing, shut, onHand, onDrop, onLetGo, onHomed, onPlaced, select],
  );

  // The dragged card's point goes to the online table's sender a few times a second; the end of the drag clears it.
  const { width: canvasW, height: canvasH } = canvas;
  const reportDrag = useCallback(
    (x: number, y: number) => {
      "worklet";
      if (!onDragAt) return;
      const at = Date.now();
      const slot = slots.get()[dragging.get()];
      if (!slot || at - reportedAt.get() < DRAG_REPORT_MS) return;
      reportedAt.set(at);
      scheduleOnRN(onDragAt, slot.id, Math.min(1, Math.max(0, x / canvasW)), Math.min(1, Math.max(0, y / canvasH)));
    },
    [onDragAt, slots, dragging, reportedAt, canvasW, canvasH],
  );
  const endReport = useCallback(() => {
    "worklet";
    if (onRest) scheduleOnRN(onRest, null);
    if (onDragAt && reportedAt.get() !== 0) scheduleOnRN(onDragAt, "", 0, 0);
    reportedAt.set(0);
  }, [onRest, onDragAt, reportedAt]);

  const liftTransform = useDerivedValue(() => [{ translateX: dx.get() }, { translateY: dy.get() }, { scale: lift.get() }]);

  // Built once per set of callbacks, not on every render. The worklets read the shared values, never React state.
  const gesture = useMemo(() => {
    const dragAt = dragMinDistance(Platform.OS);
    const drag = Gesture.Pan();
    if (dragAt != null) drag.minDistance(dragAt);
    const pan = drag
      // A new touch cancels a return still in progress: the card snaps home.
      .onBegin((event) => {
        press.set({ x: event.x, y: event.y });
        cancelAnimation(dx);
        cancelAnimation(dy);
        cancelAnimation(lift);
        finishMotions(hurryProgress, hurryStepping, hurryClear);
        swallow.set(live.get());
        dx.set(0);
        dy.set(0);
        lift.set(1);
        if (dragging.get() >= 0) scheduleOnRN(select, null);
        dragging.set(-1);
        if (onRest) {
          const rested = slots.get()[hitSlot(slots.get(), event.x, event.y)];
          scheduleOnRN(onRest, rested ? rested.id : null);
        }
      })
      // The drag starts once the finger has moved; a tap never lifts a card. The card is the one under the first touch.
      .onStart((event) => {
        const at = hitSlot(slots.get(), press.get().x, press.get().y);
        const slot = slots.get()[at];
        if (at < 0 || !slot || !lifts.get()[at] || swallow.get() || hurryStepping.get()) {
          dragging.set(-1);
          return;
        }
        dragging.set(at);
        lifted(slot.id);
        dx.set(event.translationX);
        dy.set(event.translationY);
        lift.set(k === 0 ? 1.08 : withTiming(1.08, liftTiming));
        scheduleOnRN(select, slot.id);
        scheduleOnRN(pickedFeedback);
      })
      .onUpdate((event) => {
        if (dragging.get() < 0) return;
        dx.set(event.translationX);
        dy.set(event.translationY);
        over(event.translationX, event.y, hitDrop(drops.get(), event.x, event.y) !== "");
        reportDrag(event.x, event.y);
      })
      .onEnd((event, success) => release(event.x, event.y, success))
      .onFinalize(endReport);

    // While revealed cards wait for taps, a tap opens the card that waits and nothing else.
    const onShown = (x: number, y: number): boolean => {
      "worklet";
      if (!hurryStepping.get()) return false;
      const hit = revealed.get();
      if (hit && onRevealed(hit, x, y)) scheduleOnRN(onPreview, hit.cardId);
      return true;
    };

    // A tap and a long press read the card that was pressed, as the drag and the scrub do.
    const tap = Gesture.Tap().onEnd(() => {
      const { x, y } = press.get();
      const slot = slots.get()[hitSlot(slots.get(), x, y)];
      if (swallow.get() || onShown(x, y)) return;
      const zone = hitZone(zones.get(), slot, x, y);
      if (zone !== "") scheduleOnRN(onTap, zone);
      else if (slot) scheduleOnRN(onTap, slot.id);
      else if (onEmptyTap) scheduleOnRN(onEmptyTap);
    });

    // Held still past the press delay, a face-up card on the table opens large; a discard pile opens its list. On the hand the
    // scrub gets there first (150 ms), and its release opens the same preview.
    const hold = Gesture.LongPress()
      .minDuration(350)
      .onStart(() => {
        const { x, y } = press.get();
        const slot = slots.get()[hitSlot(slots.get(), x, y)];
        if (swallow.get() || onShown(x, y)) return;
        if (onHoldAt && holdsPlace(slot)) return void scheduleOnRN(onHoldAt, x, y);
        if (!slot) return;
        if (slot.kind === "pile") scheduleOnRN(onTap, slot.id);
        // A facedown card of The Steward's Fear's underworld stack opens the location it lies under, as its tap does.
        else if (slot.opens !== undefined) scheduleOnRN(onPreview, slot.opens);
        else if (!slot.faceDown || slot.held || slot.dead) scheduleOnRN(onPreview, slot.id);
      });

    // A press on the hand held for 150 ms (a move past the platform's own limit before it fails this, and is a drag: `dragMinDistance`) raises and
    // spreads the hand; the finger then slides along it. A press anywhere else fails here at once, so the 350 ms press and the tap
    // are untouched. A scrub never starts for the touch that skipped a spotlight.
    const scrub = Gesture.Pan()
      .activateAfterLongPress(SCRUB_HOLD_MS)
      .minDistance(HOLD_DRIFT)
      .maxPointers(1)
      .onTouchesDown((event, manager) => {
        const touch = event.allTouches[0];
        if (!touch || hurryStepping.get() || !startsScrub(spreadNow.get(), slots.get(), touch.x, touch.y, hitSlot(slots.get(), touch.x, touch.y))) return void manager.fail();
        press.set({ x: touch.x, y: touch.y });
      })
      .onStart((event) => {
        carrying.set(false);
        const first = startCard(spreadNow.get(), slots.get(), press.get().x, press.get().y);
        if (swallow.get() || first < 0) return;
        held.set({ x: press.get().x, card: first, side: 0, peak: press.get().x });
        scrubbing.set(true);
        cancelAnimation(rise);
        cancelAnimation(apart);
        rise.set(k === 0 ? 1 : withTiming(1, riseTiming));
        apart.set(k === 0 ? 1 : withTiming(1, apartTiming));
        lifting(first);
        push.set({ x: event.x, y: event.y });
        begun.set(true);
        scheduleOnRN(onScrub, first, true, true);
      })
      .onUpdate((event) => {
        if (carrying.get()) {
          dx.set(event.x - grabX.get());
          dy.set(event.y - grabY.get());
          over(event.x - grabX.get(), event.y, hitDrop(drops.get(), event.x, event.y) !== "");
          reportDrag(event.x, event.y);
          return;
        }
        if (!scrubbing.get()) return;
        const now = spreadNow.get();
        const under = index.get();
        const moved = pushMove(push.get(), event.x, event.y);
        push.set(moved);
        // Pushed forward: the hand settles and the lifted card is picked up, as a drag from the hand picks it up, centred under the
        // finger. Its drop targets come with the selection, as a drag's do (none for a card that cannot be played).
        const pickedUp = pushed(moved, now, event.x, event.y) ? now.ids[under] : undefined;
        const at = pickedUp === undefined ? -1 : slots.get().findIndex((slot) => slot.id === pickedUp && slot.kind === "card");
        const home = slots.get()[at];
        if (home && pickedUp !== undefined) {
          settle();
          scheduleOnRN(onScrub, -1, false);
          carrying.set(true);
          grabX.set(home.x + home.w / 2);
          grabY.set(home.y + home.h / 2);
          cancelAnimation(dx);
          cancelAnimation(dy);
          dragging.set(at);
          lifted(pickedUp);
          dx.set(event.x - grabX.get());
          dy.set(event.y - grabY.get());
          lift.set(k === 0 ? 1.08 : withTiming(1.08, liftTiming));
          scheduleOnRN(select, pickedUp);
          scheduleOnRN(pickedFeedback);
          return;
        }
        // While a push is under way the lifted card stays lifted, though the finger drifts toward a neighbour.
        if (pushing(moved, event.x, event.y)) return;
        const next = heldPick(now, held.get(), event.x, event.y);
        held.set(slide(now, held.get(), event.x));
        if (next === under) return;
        lifting(next);
        scheduleOnRN(onScrub, next, true);
      })
      .onEnd((event, success) => {
        // A carried card is dropped like a dragged one; a touch cut short (success false) puts it back.
        if (carrying.get()) {
          carrying.set(false);
          release(event.x, event.y, success);
          return;
        }
        if (!scrubbing.get()) return;
        const now = spreadNow.get();
        // Let go in the middle of a push, the card that is lifted opens.
        const id = success ? now.ids[pushing(push.get(), event.x, event.y) ? index.get() : heldPick(now, held.get(), event.x, event.y)] : undefined;
        settle();
        if (id !== undefined) scheduleOnRN(onPreview, id);
      })
      // However the scrub ended (released, cancelled, or cut short by Back), JavaScript is told it closed, after any move still in flight.
      .onFinalize(() => {
        endReport();
        if (!begun.get()) return;
        begun.set(false);
        scheduleOnRN(onScrub, -1, false);
      });

    return Gesture.Race(pan, scrub, hold, tap);
  }, [slots, lifts, drops, zones, lifted, over, spreadNow, push, carrying, grabX, grabY, press, held, dragging, dx, dy, lift, rise, apart, index, scrubbing, begun, k, liftTiming, riseTiming, apartTiming, hurryProgress, hurryStepping, hurryClear, revealed, swallow, live, settle, lifting, release, reportDrag, endReport, select, onTap, onEmptyTap, onPreview, onHoldAt, onScrub, onRest]);

  const scrub: Scrub = useMemo(() => ({ rise, apart, lift: scrubLift, index, left, drop, spread, gap }), [rise, apart, scrubLift, index, left, drop, spread, gap]);
  return { gesture, liftTransform, scrub };
}
