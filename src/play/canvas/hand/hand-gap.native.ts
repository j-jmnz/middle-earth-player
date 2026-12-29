// The gap a card dragged along the hand opens (docs/design-system-table.md, Order the hand), for the phone's gesture (hand-gestures.native.ts): shared values the finger sets on
// the UI thread and the hand's cards are posed from (hand-scrub.native.tsx). The gap names the row it was opened over (`key`), so the drawing of the new order draws every
// card at rest. The canvas draws that later than React commits it, so nothing here clears the gap when the row changes: the old drawing keeps its gap until the new one is up.
import { useCallback, useLayoutEffect, useMemo, useState } from "react";
import { cancelAnimation, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { placeOver, type HandRow } from "./hand-row.ts";
import { tickArmed } from "../../../ui/haptics.ts";
import { timing } from "../../../ui/motion-run.ts";
import { MOTION } from "../../../ui/motion-tokens.ts";

/** What the canvas poses the hand's cards from: the dragged card's place (-1 for none), where the gap is now (a fraction on its way from one place to the next), and the row it is open over. */
export type HandGap = { row: HandRow; from: SharedValue<number>; at: SharedValue<number>; key: SharedValue<string> };

/** `lifted` and `over` follow the finger; `landing` answers the place the card is let go at, or null when its order does not change; `shut` closes the gap of a card that goes home. */
export function useHandGap(drawn: HandRow, k: number) {
  // Each order the hand stands in has a name of its own, also one it stood in before, so a gap left open over an earlier row never fits a later one.
  const [turn, setTurn] = useState({ key: drawn.key, n: 0 });
  if (turn.key !== drawn.key) setTurn({ key: drawn.key, n: turn.n + 1 });
  const row = useMemo((): HandRow => ({ ...drawn, key: `${turn.n}:${drawn.key}` }), [drawn, turn.n]);
  const apart = useMemo(() => timing(MOTION.scrubLift, k), [k]);
  const rowNow = useSharedValue<HandRow>(row);
  const from = useSharedValue(-1);
  const at = useSharedValue(-1);
  const to = useSharedValue(-1);
  const key = useSharedValue("");
  // Before the frame is drawn, as the gesture's own slots are.
  useLayoutEffect(() => {
    rowNow.set(row);
  }, [row, rowNow]);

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
      // The hand changed under the finger (another card came or left): there is no gap to move.
      if (home < 0 || !own || key.get() !== now.key) return;
      const place = taken ? -1 : placeOver(now, own.x + dx, y);
      const next = place < 0 ? home : place;
      if (next === to.get()) return;
      to.set(next);
      at.set(k === 0 ? next : withTiming(next, apart));
      // A tick for each step along the hand, none as the card leaves it.
      if (place >= 0) scheduleOnRN(tickArmed);
    },
    [rowNow, from, to, at, key, k, apart],
  );

  // The card goes home: the gap closes over its own place.
  const shut = useCallback(() => {
    "worklet";
    const home = from.get();
    if (to.get() === home) return;
    to.set(home);
    at.set(k === 0 ? home : withTiming(home, apart));
  }, [from, to, at, k, apart]);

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
  return { gap, lifted, over, landing, shut, onHand };
}
