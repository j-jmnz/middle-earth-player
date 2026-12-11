// Embers on a phone (src/ui/fog/embers.ts; docs/design-system.md, Backdrops): each ember is moved, lit and cooled on the drift clock
// (fog.native.tsx, useDriftClock), so they run under the same gate as the fog and stand still when it does. A dot is two gradient circles (the
// cooled body with its glow, the hot body over it that fades away as it cools), a streak a thin gradient bar turned along its path, a cinder a
// flake that fakes its turn in depth with a scale that swings through nothing and back (a negative scale shows its other side). They are
// the whole of their canvas, so a step redraws a few dozen grains and never the picture under them. A worklet allocates only the one
// transform array Skia takes, written as one literal; a cinder has a second worklet for its turn, and every ember one for its place in its life and one for its light.
import { Blur, Canvas, Circle, Group, LinearGradient, Path, RadialGradient, RoundedRect, vec } from "@shopify/react-native-skia";
import type { ComponentProps } from "react";
import { StyleSheet } from "react-native";
import { useDerivedValue, type SharedValue } from "react-native-reanimated";

import { BODY, CINDER_SHAPE, cinderAngle, cinderHeight, cinderWidth, COOLED, emberDx, emberDy, emberGlow, emberHeading, emberHot, emberLight, emberList, emberSize, emberU, FLAKE, GLOW_RIM, HEAT, STREAK, type Ember, type Embers, type Stops } from "./embers.ts";

// The names of Skia's blend modes a component takes as a prop.
type SkiaBlendMode = ComponentProps<typeof Circle>["blendMode"];

const positionsOf = (stops: Stops): number[] => stops.map(([place]) => place);
const colorsOf = (stops: Stops): string[] => stops.map(([, color]) => color);

type Props = { ember: Ember; seconds: SharedValue<number>; width: number; height: number; blendMode?: SkiaBlendMode };

// The ember's place in its life and its light, the same for every form.
function useLife({ ember, seconds }: Props) {
  const u = useDerivedValue(() => emberU(ember, seconds.get()));
  const light = useDerivedValue(() => ember.alpha * emberLight(ember, u.get()));
  return { u, light };
}

// Where the ember is on the screen, as a transform.
function useMove({ ember, width, height }: Props, u: SharedValue<number>) {
  return useDerivedValue(() => [{ translateX: ember.x * width + emberDx(ember, u.get()) }, { translateY: (ember.y + emberDy(ember, u.get())) * height }]);
}

// Where a streak is, turned along its path.
function useMoveTurned({ ember, width, height }: Props, u: SharedValue<number>) {
  return useDerivedValue(() => [{ translateX: ember.x * width + emberDx(ember, u.get()) }, { translateY: (ember.y + emberDy(ember, u.get())) * height }, { rotate: emberHeading(ember, u.get(), height) }]);
}

function Dot(props: Props) {
  const { ember, blendMode } = props;
  const { u, light } = useLife(props);
  const move = useMove(props, u);
  const hot = useDerivedValue(() => emberHot(ember, u.get()));
  const { glow, body } = emberSize(ember);
  const cooled: Stops = [...COOLED, [BODY, emberGlow(ember, GLOW_RIM)], [1, emberGlow(ember, 0)]];
  return (
    <Group transform={move} opacity={light}>
      {ember.blur > 0 ? <Blur blur={ember.blur} /> : null}
      <Circle cx={0} cy={0} r={glow} blendMode={blendMode}>
        <RadialGradient c={vec(0, 0)} r={glow} positions={positionsOf(cooled)} colors={colorsOf(cooled)} />
      </Circle>
      <Circle cx={0} cy={0} r={glow} opacity={hot} blendMode={blendMode}>
        <RadialGradient c={vec(-0.16 * body, -0.24 * body)} r={glow} positions={positionsOf(HEAT)} colors={colorsOf(HEAT)} />
      </Circle>
    </Group>
  );
}

function Streak(props: Props) {
  const { ember, blendMode } = props;
  const { u, light } = useLife(props);
  const move = useMoveTurned(props, u);
  const { width, length } = emberSize(ember);
  return (
    <Group transform={move} opacity={light}>
      {ember.blur > 0 ? <Blur blur={ember.blur} /> : null}
      <Circle cx={0} cy={0} r={length * 0.55} blendMode={blendMode}>
        <RadialGradient c={vec(0, 0)} r={length * 0.55} positions={[0, 1]} colors={[emberGlow(ember, GLOW_RIM), emberGlow(ember, 0)]} />
      </Circle>
      <RoundedRect x={-width / 2} y={-length / 2} width={width} height={length} r={width / 2} blendMode={blendMode}>
        <LinearGradient start={vec(0, -length / 2)} end={vec(0, length / 2)} positions={positionsOf(STREAK)} colors={colorsOf(STREAK)} />
      </RoundedRect>
    </Group>
  );
}

function Cinder(props: Props) {
  const { ember, seconds, blendMode } = props;
  const { u, light } = useLife(props);
  const move = useMove(props, u);
  const { glow, flake } = emberSize(ember);
  const turn = useDerivedValue(() => {
    const clock = seconds.get();
    return [{ rotate: cinderAngle(ember, clock) }, { scaleX: cinderWidth(ember, clock) }, { scaleY: cinderHeight(ember, clock) }];
  });
  const outline = `${CINDER_SHAPE.map(([x, y], index) => `${index === 0 ? "M" : "L"}${x * flake} ${y * flake}`).join("")}Z`;
  return (
    <Group transform={move} opacity={light}>
      <Circle cx={0} cy={0} r={glow} blendMode={blendMode}>
        <RadialGradient c={vec(0, 0)} r={glow} positions={[0, 1]} colors={[emberGlow(ember, GLOW_RIM), emberGlow(ember, 0)]} />
      </Circle>
      <Group transform={turn}>
        <Path path={outline} blendMode={blendMode}>
          <LinearGradient start={vec(-flake, -flake)} end={vec(flake, flake)} positions={positionsOf(FLAKE)} colors={colorsOf(FLAKE)} />
        </Path>
      </Group>
    </Group>
  );
}

/** One ember: a glowing dot, a streak or a tumbling cinder, moved on `seconds`; `blendMode` adds its light to what is under it (the spotlight's bed). */
export function Grain(props: Props) {
  if (props.ember.form === "streak") return <Streak {...props} />;
  if (props.ember.form === "cinder") return <Cinder {...props} />;
  return <Dot {...props} />;
}

/** A scene's embers over its picture, on a canvas of their own that takes no touches. */
export function EmberField({ embers, seconds, width, height }: { embers: Embers; seconds: SharedValue<number>; width: number; height: number }) {
  const list = emberList(embers);
  return (
    <Canvas pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
      {list.map((ember, index) => (
        <Grain key={index} ember={ember} seconds={seconds} width={width} height={height} />
      ))}
    </Canvas>
  );
}
