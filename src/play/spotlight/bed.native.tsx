// The Mordor stage on the layer's canvas (spotlight/bed.ts; docs/design-system-table.md, Spotlight): an even night over the whole stage, and the
// bed of embers where the black fog bank lies on the other themes. The night follows the fog's draw's ramp (the run's `dark`); the bed has its
// timing and inputs: the attack's own fog clock (`frame.fogT`) and the Moving background setting (`drift`). Per frame the bed draws
// its glow rect and `BED.count` small embers, all in the middle layer, so some are dots, some streaks and some cinders; each runs a few worklets (its place in its life, its light and its place, and a cinder's turn: src/ui/fog/embers.native.tsx).
import { Group, Rect, vec } from "@shopify/react-native-skia";
import { useDerivedValue, type SharedValue } from "react-native-reanimated";

import { FogDark } from "./fog.native.tsx";
import type { ThemeName } from "../../ui/theme.ts";
import { Grain } from "../../ui/fog/embers.native.tsx";
import { EllipseGradient } from "../../ui/fog/fog.native.tsx";
import { hexBytes, withAlphaHex, type TableTokens } from "../../ui/tokens.ts";
import type { Frame } from "./beats.ts";
import { SPOT_FOG, type Feet } from "./fog.ts";
import { BED, bedEmbers, usesEmbers } from "./bed.ts";

/** The dark of the Mordor stage: an even night over the whole stage, the same at every point, at `SPOT_FOG.flat.mordor` of `dark` (0..1, the run's ramp). */
export function EvenDark({ width, height, dark, t }: { width: number; height: number; dark: SharedValue<number>; t: TableTokens }) {
  const flat = useDerivedValue(() => SPOT_FOG.flat.mordor * dark.get());
  return <Rect x={0} y={0} width={width} height={height} color={t.night} opacity={flat} />;
}

/**
 * The bed of embers along one attack's feet, where the black bank lies on the other themes: an orange-red glow and small embers rising
 * from it, all lying, rising and swelling as the bank does and fading with the dark. The embers move on the attack's fog clock
 * (`frame.fogT`, which holds through the hit stop) put back in real ms from the attack's `start`, as `FeetFog` does, and stand still
 * with the Moving background setting off.
 */
export function EmberBed({ at, width, height, frame, dark, drift, start, k, t }: { at: Feet; width: number; height: number; frame: SharedValue<Frame>; dark: SharedValue<number>; drift: boolean; start: number; k: number; t: TableTokens }) {
  const embers = bedEmbers(at, width, height, [hexBytes(t.accentHigh), hexBytes(t.accent), hexBytes(t.accentDeep), hexBytes(t.accent)]);
  const seconds = useDerivedValue(() => (drift ? (start + Math.max(0, frame.get().fogT) * k) / 1000 : 0));
  const transform = useDerivedValue(() => {
    const d = dark.get();
    return [{ translateY: -SPOT_FOG.feetRise * at.cardH * d }, { scaleY: 1 + SPOT_FOG.feetSwell * d }];
  });
  const cx = (at.left + at.right) / 2;
  const cy = at.feet + SPOT_FOG.feetDrop * at.cardH;
  const rx = SPOT_FOG.feetWidth * (at.right - at.left);
  const ry = SPOT_FOG.feetHeight * at.cardH;
  return (
    <Group opacity={dark} transform={transform} origin={vec(width / 2, at.feet)}>
      <Rect x={cx - rx} y={cy - ry} width={rx * 2} height={ry * 2} blendMode="plus">
        <EllipseGradient cx={cx} cy={cy} rx={rx} ry={ry} positions={[0, 0.45, 1]} colors={[withAlphaHex(t.accentDeep, BED.glow), withAlphaHex(t.threat, BED.glow * 0.4), withAlphaHex(t.threat, 0)]} />
      </Rect>
      {embers.map((ember, index) => (
        <Grain key={index} ember={ember} seconds={seconds} width={width} height={height} blendMode="plus" />
      ))}
    </Group>
  );
}

/** The stage's dark for the theme: the even night on Mordor, the black fog on the others (`FogDark`). */
export function StageDark({ width, height, dark, now, drift, theme, t }: { width: number; height: number; dark: SharedValue<number>; now: SharedValue<number>; drift: boolean; theme: ThemeName; t: TableTokens }) {
  if (usesEmbers(theme)) return <EvenDark width={width} height={height} dark={dark} t={t} />;
  return <FogDark width={width} height={height} dark={dark} now={now} drift={drift} theme={theme} t={t} />;
}
