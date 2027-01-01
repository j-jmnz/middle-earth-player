// The two swipes of the card shown large (card-preview.tsx; docs/design-system-table.md, Gestures and The hand in the large view; user request, issue #786):
// sideways and up, racing. A hand card keeps both on even where they have nothing to do, so a swipe never ends as a tap on the backdrop, which closes the
// view; the release decides (preview-swipe.ts, previewSwipe). Their callbacks run on the JS thread.
import { Gesture } from "react-native-gesture-handler";

import { tickRefused } from "../../../ui/haptics.ts";
import { previewSwipe, type SwipeOffers } from "../preview-swipe.ts";

export type CardSwipes = Omit<SwipeOffers, "play"> & { s: number; onStep: (by: number) => void; onPlay: (() => void) | null };

type Released = { translationX: number; translationY: number; velocityX: number; velocityY: number };

export function cardSwipes(card: CardSwipes) {
  const { s } = card;
  const release = (way: "across" | "up", event: Released) => {
    const end = { dx: event.translationX, dy: event.translationY, vx: event.velocityX, vy: event.velocityY };
    const swiped = previewSwipe(way, end, { at: card.at, count: card.count, hand: card.hand, play: card.onPlay != null, scrolls: card.scrolls }, s);
    if (swiped?.kind === "step") card.onStep(swiped.by);
    else if (swiped?.kind === "play") card.onPlay?.();
    else if (swiped?.kind === "refused") tickRefused();
  };
  const across = Gesture.Pan()
    .runOnJS(true)
    .enabled(card.hand || card.count > 1)
    .activeOffsetX([-12 * s, 12 * s])
    .failOffsetY([-12 * s, 12 * s])
    .onEnd((event) => release("across", event));
  const up = Gesture.Pan()
    .runOnJS(true)
    .enabled(card.hand && !card.scrolls)
    .activeOffsetY(-12 * s)
    .failOffsetY(12 * s)
    .failOffsetX([-12 * s, 12 * s])
    .onEnd((event, success) => {
      if (success) release("up", event);
    });
  return Gesture.Race(across, up);
}
