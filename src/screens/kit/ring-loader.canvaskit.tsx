// The loading mark on the web and the desktop (metro.config.js serves this file in place of ring-loader.tsx on the web platform only). A page has one thread, and a screen that waits is often the one whose
// script is busy (a table opening), so the pulse and the breath are CSS animations, which the browser's compositor runs, as the splash's are (splash-glow.canvaskit.tsx). Under reduced motion the ring
// holds still with a steady halo.
import { Image, View, type ViewStyle } from "react-native";

import { MOTION, ms } from "../../ui/motion-tokens";
import { useMotionScale } from "../../ui/motion-run";
import { useTableTokens } from "../../ui/use-table-tokens";
import { HALO_HIGH, HALO_LOW, LOADER_GROW, LOADER_SIZE, RING, haloBlur, type RingLoaderProps } from "./ring-loader";

// react-native-web's animation styles, which React Native's style types do not list.
const web = (style: Record<string, unknown>): ViewStyle => style as ViewStyle;

// The two keyframes rules, added to the page once, when a loader first draws.
const HALO = "ring-loader-halo";
const PULSE = "ring-loader-pulse";
let keyframesWritten = false;
function writeKeyframes(): void {
  if (keyframesWritten || typeof document === "undefined") return;
  keyframesWritten = true;
  const style = document.createElement("style");
  style.textContent =
    `@keyframes ${HALO} { from { opacity: ${HALO_LOW}; transform: scale(1); } to { opacity: ${HALO_HIGH}; transform: scale(${1 + 2 * LOADER_GROW}); } }\n` +
    `@keyframes ${PULSE} { from { opacity: 0.75; transform: scale(${1 - LOADER_GROW / 2}); } to { opacity: 1; transform: scale(${1 + LOADER_GROW / 2}); } }`;
  document.head.appendChild(style);
}

const loop = (name: string, scale: number): ViewStyle =>
  web({ animationName: name, animationDuration: `${ms(MOTION.splashBreath, scale)}ms`, animationTimingFunction: "cubic-bezier(0.37, 0, 0.63, 1)", animationIterationCount: "infinite", animationDirection: "alternate" });

export function RingLoader({ size, label, testID }: RingLoaderProps) {
  const width = size ?? LOADER_SIZE;
  const t = useTableTokens();
  const scale = useMotionScale();
  const moving = scale > 0;
  if (moving) writeKeyframes();
  const layer = { position: "absolute", left: 0, top: 0, width, height: width } as const;
  const picture = { ...layer, tintColor: t.bone } as const;
  return (
    <View testID={testID ?? "ring-loader"} accessible accessibilityRole="progressbar" accessibilityLabel={label ?? "Loading"} style={{ width, height: width, alignSelf: "center" }}>
      <View style={[layer, moving ? loop(HALO, scale) : { opacity: (HALO_LOW + HALO_HIGH) / 2 }]}>
        <Image source={RING} blurRadius={haloBlur(width)} accessible={false} style={picture} />
      </View>
      <View style={[layer, moving ? loop(PULSE, scale) : null]}>
        <Image source={RING} accessible={false} style={picture} />
      </View>
    </View>
  );
}
