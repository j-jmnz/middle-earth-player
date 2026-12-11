// Embers on a phone (src/ui/fog/embers.ts; docs/design-system.md, Backdrops): one small glowing dot for each ember, moved and faded on the drift
// clock (fog.native.tsx, useDriftClock), so they run under the same gate as the fog and stand still when it does. They are the whole of their canvas,
// so a step redraws a few dozen dots and never the picture under them.
import { Canvas, Circle, Group, RadialGradient, vec } from "@shopify/react-native-skia";
import { StyleSheet } from "react-native";
import { useDerivedValue, type SharedValue } from "react-native-reanimated";

import { emberAt, emberList, type Ember, type Embers } from "./embers.ts";

// A dot's glow reaches this many times its size.
const GLOW = 3;

function Dot({ ember, seconds, width, height }: { ember: Ember; seconds: SharedValue<number>; width: number; height: number }) {
  const transform = useDerivedValue(() => {
    const at = emberAt(ember, seconds.value, width, height);
    return [{ translateX: at.x }, { translateY: at.y }];
  });
  const opacity = useDerivedValue(() => emberAt(ember, seconds.value, width, height).alpha / ember.alpha);
  const rgb = ember.rgb.join(",");
  const r = ember.size * GLOW;
  return (
    <Group transform={transform} opacity={opacity}>
      <Circle cx={0} cy={0} r={r}>
        <RadialGradient c={vec(0, 0)} r={r} positions={[0, 1 / GLOW, 1]} colors={[`rgba(${rgb},${ember.alpha})`, `rgba(${rgb},${ember.alpha * 0.45})`, `rgba(${rgb},0)`]} />
      </Circle>
    </Group>
  );
}

/** A scene's embers over its picture, on a canvas of their own that takes no touches. */
export function EmberField({ embers, seconds, width, height }: { embers: Embers; seconds: SharedValue<number>; width: number; height: number }) {
  const list = emberList(embers);
  return (
    <Canvas pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
      {list.map((ember, index) => (
        <Dot key={index} ember={ember} seconds={seconds} width={width} height={height} />
      ))}
    </Canvas>
  );
}
