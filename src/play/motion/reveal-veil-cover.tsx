// The night veil of a revealed card over the table's header (motion/reveal-veil.ts): the canvas draws the veil over the rows, and this view
// carries it, at the same darkness on the same clock, over the views above the canvas. It takes no touch.
import Animated, { useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import { useStore } from "zustand";

import { revealVeilStore } from "./reveal-veil.ts";

/** Over the top of the screen, down to `bottom` points above its foot (where the canvas starts). */
export function RevealVeilCover({ bottom, color }: { bottom: number; color: string }) {
  const veil = useStore(revealVeilStore, (state) => state.veil);
  return veil ? <Cover veil={veil} bottom={bottom} color={color} /> : null;
}

function Cover({ veil, bottom, color }: { veil: SharedValue<number>; bottom: number; color: string }) {
  const style = useAnimatedStyle(() => ({ opacity: veil.get() }));
  return <Animated.View pointerEvents="none" style={[{ position: "absolute", top: 0, left: 0, right: 0, bottom, backgroundColor: color }, style]} />;
}
