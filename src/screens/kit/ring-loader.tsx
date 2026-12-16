// The loading mark of every screen that waits (docs/design-system.md, Loading): the splash's ring, small, that pulses while a blurred copy behind it breathes, as the splash does while the app opens
// (splash-glow.tsx). The pulse runs on Reanimated's UI thread, so it keeps its pace while the JavaScript thread opens a table. The web serves ring-loader.canvaskit.tsx, which draws it with CSS. Under
// reduced motion the ring holds still with a steady halo. The ring takes the theme's text colour. A screen reader hears `label` once ("Loading" unless the screen says what loads).
import { useEffect } from "react";
import { Image, View } from "react-native";
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";

import { MOTION } from "../../ui/motion-tokens.ts";
import { timing, useMotionScale } from "../../ui/motion-run.ts";
import { useTableTokens } from "../../ui/use-table-tokens.ts";

// The splash's ring picture and its halo's strengths (splash-glow.tsx says them for the splash). Kept here, not imported: the web serves the splash's own variant for that file.
export const RING = require("../../../assets/images/splash-icon.png") as number;
export const HALO_LOW = 0.2;
export const HALO_HIGH = 0.9;
// The halo's blur at the splash's 120-point ring; a smaller ring blurs less.
const HALO_BLUR = 10;
export const haloBlur = (width: number): number => Math.max(3, Math.round((HALO_BLUR * width) / 120));

export type RingLoaderProps = { size?: number; label?: string; testID?: string };

/** The ring's width when a screen names none: large enough to read as the app's mark, small enough to sit over a line of text. */
export const LOADER_SIZE = 64;
// The pulse: the ring swells by this share and the halo by twice it over one breath.
export const LOADER_GROW = 0.06;

export function RingLoader({ size, label, testID }: RingLoaderProps) {
  const width = size ?? LOADER_SIZE;
  const t = useTableTokens();
  const scale = useMotionScale();
  const breath = useSharedValue(0.5);

  useEffect(() => {
    if (scale === 0) {
      breath.set(0.5);
      return;
    }
    breath.set(0);
    breath.set(withRepeat(withTiming(1, timing(MOTION.splashBreath, scale)), -1, true));
    return () => cancelAnimation(breath);
  }, [scale, breath]);

  const haloStyle = useAnimatedStyle(() => ({ opacity: HALO_LOW + (HALO_HIGH - HALO_LOW) * breath.get(), transform: [{ scale: 1 + 2 * LOADER_GROW * breath.get() }] }));
  const ringStyle = useAnimatedStyle(() => ({ opacity: 0.75 + 0.25 * breath.get(), transform: [{ scale: 1 - LOADER_GROW / 2 + LOADER_GROW * breath.get() }] }));
  // The picture is a white ring: tinted with the theme's text colour it reads on the light paper too, and its glow stays in the alpha.
  const picture = { position: "absolute", left: 0, top: 0, width, height: width, tintColor: t.bone } as const;

  return (
    <View testID={testID ?? "ring-loader"} accessible accessibilityRole="progressbar" accessibilityLabel={label ?? "Loading"} style={{ width, height: width, alignSelf: "center" }}>
      <Animated.Image source={RING} blurRadius={haloBlur(width)} accessible={false} style={[picture, haloStyle]} />
      <Animated.View style={[picture, ringStyle]}>
        <Image source={RING} accessible={false} style={picture} />
      </Animated.View>
    </View>
  );
}
