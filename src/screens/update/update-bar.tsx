// The bar of a download (docs/design-system.md, Updates for installed apps). It has a length when the source says how much is in (the desktop's shell does); otherwise it sweeps a part of the track from end to end
// on the `sweep` token (docs/design-system-table.md, Motion), so it never looks stuck. Under reduced motion the track alone shows and the "Downloading the update" label says the rest.
import { useEffect, useState } from "react";
import { View, type LayoutChangeEvent } from "react-native";
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";

import { MOTION } from "../../ui/motion-tokens";
import { timing, useMotionScale } from "../../ui/motion-run";
import { useTableTokens } from "../../ui/use-table-tokens";
import { useWords } from "../../ui/words";

/** The part of the track the sweep covers. */
const PART = 0.35;

export function UpdateBar({ fraction, night }: { fraction: number | null; night: boolean }) {
  const w = useWords();
  const t = useTableTokens();
  const scale = useMotionScale();
  const [track, setTrack] = useState(0);
  const run = useSharedValue(0);
  const sweeping = fraction === null && scale > 0;
  useEffect(() => {
    if (!sweeping) return;
    run.set(0);
    run.set(withRepeat(withTiming(1, timing(MOTION.sweep, scale)), -1, false));
    return () => cancelAnimation(run);
  }, [sweeping, scale, run]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: (run.get() * (1 + PART) - PART) * track }] }));
  const onLayout = (event: LayoutChangeEvent) => setTrack(event.nativeEvent.layout.width);
  return (
    <View
      testID="update-needed-bar"
      onLayout={onLayout}
      accessibilityRole="progressbar"
      accessibilityLabel={w.updNeededProgressLabel}
      {...(fraction !== null ? { accessibilityValue: { min: 0, max: 100, now: Math.round(fraction * 100) } } : {})}
      className={`h-1.5 overflow-hidden rounded-full ${night ? "bg-hairline" : "bg-inkLine/30"}`}
    >
      {fraction !== null ? <View style={{ width: `${Math.round(fraction * 100)}%`, height: "100%", backgroundColor: t.accent }} /> : null}
      {sweeping ? <Animated.View testID="update-needed-sweep" style={[{ width: PART * track, height: "100%", backgroundColor: t.accent }, style]} /> : null}
    </View>
  );
}
