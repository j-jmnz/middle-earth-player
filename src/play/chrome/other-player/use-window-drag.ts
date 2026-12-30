// The drag of the other player's window (window.tsx): from any point of it, a card too, after 6 points of movement, and never past the screen's edge (window-plan.ts, keptInside). The place is a pair of
// shared values, so the window follows the finger without a render, and it is kept for the next time the window opens (window-store.ts). A press that ends a drag does nothing: `pressed` runs the
// others, since a browser sends a click after a drag that ends on the same card.
import { useEffect, useEffectEvent } from "react";
import { Gesture, type GestureType } from "react-native-gesture-handler";
import { useAnimatedStyle, useSharedValue, type AnimatedStyle } from "react-native-reanimated";
import type { ViewStyle } from "react-native";
import { scheduleOnRN } from "react-native-worklets";

import { keptInside, nextCorner, type Bounds, type Place, type Size } from "./window-plan.ts";
import { otherWindow, placeOtherWindow } from "./window-store.ts";

const DRAG_FROM = 6;
/** A press this soon after a drag, in milliseconds, is the drag's own release. */
const AFTER_DRAG = 250;

function now(): number {
  "worklet";
  return Date.now();
}

export type WindowDrag = {
  gesture: GestureType;
  style: AnimatedStyle<ViewStyle>;
  /** Runs `act` unless the press is the end of a drag. */
  pressed: (act: () => void) => void;
  /** To the next corner, for a click or a key on the grab bar. */
  toCorner: () => void;
};

/** `start`: where the window stands until it is moved. `corners`: the room the grab bar's corners are taken from. */
export function useWindowDrag({ start, size, bounds, corners }: { start: Place; size: Size; bounds: Bounds; corners: Bounds }): WindowDrag {
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const fromX = useSharedValue(0);
  const fromY = useSharedValue(0);
  const downX = useSharedValue(0);
  const downY = useSharedValue(0);
  // Drawn only once it has its place, so the first frame does not flash in the corner.
  const seen = useSharedValue(0);
  const dragging = useSharedValue(false);
  const ended = useSharedValue(0);
  const { width, height } = size;
  const { left, top, right, bottom } = bounds;
  const put = (place: Place) => {
    x.set(place.x);
    y.set(place.y);
    seen.set(1);
  };
  // The place the window was left at, or where it opens until it is moved: again when it grows, the screen turns or shrinks, or the dock under it grows, so it stays whole and off the buttons.
  // Never under a finger: the drag's own place is kept when it ends.
  const settle = useEffectEvent(() => {
    if (!dragging.get()) put(keptInside(otherWindow.getState().place ?? start, size, bounds));
  });
  useEffect(() => {
    settle();
  }, [width, height, left, top, right, bottom, start.x, start.y]);
  // Measured from where the finger came down on the screen: the gesture's own translation starts again when the drag does, and a fast drag would lose what came before it.
  const follow = (atX: number, atY: number) => {
    "worklet";
    const place = keptInside({ x: fromX.get() + atX - downX.get(), y: fromY.get() + atY - downY.get() }, { width, height }, { left, top, right, bottom });
    x.set(place.x);
    y.set(place.y);
  };
  const gesture = Gesture.Pan()
    .minDistance(DRAG_FROM)
    .onBegin((event) => {
      fromX.set(x.get());
      fromY.set(y.get());
      downX.set(event.absoluteX);
      downY.set(event.absoluteY);
    })
    .onStart((event) => {
      dragging.set(true);
      follow(event.absoluteX, event.absoluteY);
    })
    .onUpdate((event) => follow(event.absoluteX, event.absoluteY))
    .onFinalize(() => {
      if (!dragging.get()) return;
      dragging.set(false);
      ended.set(now());
      scheduleOnRN(placeOtherWindow, { x: x.get(), y: y.get() });
    });
  const style = useAnimatedStyle(() => ({ opacity: seen.get(), transform: [{ translateX: x.get() }, { translateY: y.get() }] }));
  return {
    gesture,
    style,
    pressed: (act) => {
      if (dragging.get() || now() - ended.get() < AFTER_DRAG) return;
      act();
    },
    toCorner: () => {
      const place = nextCorner({ x: x.get(), y: y.get() }, size, corners);
      put(place);
      placeOtherWindow(place);
    },
  };
}
