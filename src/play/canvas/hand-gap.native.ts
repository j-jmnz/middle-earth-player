// The gap a card dragged along the hand opens (docs/design-system-table.md, Order the hand), for the phone's gesture (hand-gestures.native.ts): shared values the finger sets on
// the UI thread and the hand's cards are posed from (hand-scrub.native.tsx). The gap names the row it was opened over (`key`), so the frame that draws the new order draws every
// card at rest, whichever thread is ahead.
import { useCallback, useLayoutEffect, useMemo } from "react";
import { cancelAnimation, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { placeOver, type HandRow } from "./hand-row.ts";
import { tickArmed } from "../../ui/haptics.ts";
import { timing } from "../../ui/motion-run.ts";
import { MOTION } from "../../ui/motion-tokens.ts";

/** What the canvas poses the hand's cards from: the dragged card's place (-1 for none), where the gap is now (a fraction on its way from one place to the next), and the row it is open over. */
export type HandGap = { row: HandRow; from: SharedValue<number>; at: SharedValue<number>; key: SharedValue<string> };

/** `lifted` and `over` follow the finger; `landing` answers the place the card is let go at, or -1 when its order does not change. */
export function useHandGap(row: HandRow, k: number) {
  const apart = useMemo(() => timing(MOTION.scrubLift, k), [k]);
  const rowNow = useSharedValue<HandRow>(row);
  const from = useSharedValue(-1);
  const at = useSharedValue(-1);
  const to = useSharedValue(-1);
  const key = useSharedValue("");
  // Before the frame is drawn, as the gesture's own slots are. A row that is not the gap's any more (the card landed, another card came or left) ends it.
  useLayoutEffect(() => {
    rowNow.set(row);
    if (key.get() === row.key) return;
    from.set(-1);
    to.set(-1);
    key.set("");
  }, [row, rowNow, from, to, key]);

  // A card is lifted: the gap opens at its own place. A card that is not the hand's (the deck's top) opens none.
  const lifted = useCallback(
    (cardId: string) => {
      "worklet";
      const place = rowNow.get().ids.indexOf(cardId);
      cancelAnimation(at);
      from.set(place);
      to.set(place);
      at.set(place);
      key.set(rowNow.get().key);
    },
    [rowNow, from, to, at, key],
  );

  // The dragged card is `dx` from its place with the finger at `y`: the gap goes to the place it is over, and back to its own above the hand or on a drop target (`taken`).
  const over = useCallback(
    (dx: number, y: number, taken: boolean) => {
      "worklet";
      const home = from.get();
      const now = rowNow.get();
      const own = now.places[home];
      if (home < 0 || !own) return;
      const place = taken ? -1 : placeOver(now, own.x + dx, y);
      const next = place < 0 ? home : place;
      if (next === to.get()) return;
      to.set(next);
      at.set(k === 0 ? next : withTiming(next, apart));
      scheduleOnRN(tickArmed);
    },
    [rowNow, from, to, at, k, apart],
  );

  // Where the card is let go: its new place and how far that is from its own, or null when it goes home.
  const landing = useCallback((): { to: number; dx: number; dy: number } | null => {
    "worklet";
    const now = rowNow.get();
    const own = now.places[from.get()];
    const place = now.places[to.get()];
    if (!own || !place || to.get() === from.get() || key.get() !== now.key) return null;
    return { to: to.get(), dx: place.x - own.x, dy: place.y - own.y };
  }, [rowNow, from, to, key]);

  // Whether the finger is over the hand: a card let go there goes back to its place, and nothing refuses it.
  const onHand = useCallback(
    (y: number) => {
      "worklet";
      return from.get() >= 0 && y >= rowNow.get().top;
    },
    [rowNow, from],
  );

  const gap = useMemo((): HandGap => ({ row, from, at, key }), [row, from, at, key]);
  return { gap, lifted, over, landing, onHand };
}
