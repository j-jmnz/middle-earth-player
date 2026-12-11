// The Mordor stage on the layer's canvas (spotlight/lens.ts; docs/design-system-table.md, Spotlight): the dark beyond a lens with a rim of
// fire, and the bed of embers where the black fog bank lies on the other themes. It has the fog's draw's timing and its inputs: the run's
// `dark` ramp, the attack's own fog clock (`frame.fogT`) and the Moving background setting (`drift`). Per frame it draws one clipped
// rect, three stroked paths (the halo and the band blurred by Skia's mask blur on the one fixed path), the bed's glow and
// `BED.count` small gradient dots moved by one worklet each; nothing is built in a worklet but the dots' two small arrays.
import { BlurMask, Circle, Group, Path, RadialGradient, Rect, vec } from "@shopify/react-native-skia";
import { useDerivedValue, type SharedValue } from "react-native-reanimated";

import { FogDark } from "./fog.native.tsx";
import type { ThemeName } from "../../ui/theme.ts";
import { emberAt, type Ember } from "../../ui/fog/embers.ts";
import { EllipseGradient } from "../../ui/fog/fog.native.tsx";
import { withAlphaHex, type TableTokens } from "../../ui/tokens.ts";
import type { Frame } from "./beats.ts";
import { SPOT_FOG, type Feet } from "./fog.ts";
import type { ClashPlan } from "./plan.ts";
import { BED, bedEmbers, LENS, lensForPlan, lensPath, usesLens } from "./lens.ts";

function bytes(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

/** The dark of the Mordor stage: a flat night, the night beyond the lens, and the lens's rim of fire, all at `dark` (0..1, the run's ramp). */
export function LensDark({ width, height, dark, clashes, t, s }: { width: number; height: number; dark: SharedValue<number>; clashes: readonly ClashPlan[]; t: TableTokens; s: number }) {
  const flat = useDerivedValue(() => SPOT_FOG.flat.mordor * dark.get());
  const path = lensPath(lensForPlan(width, height, clashes));
  const { halo, band, core } = LENS;
  return (
    <>
      <Rect x={0} y={0} width={width} height={height} color={t.night} opacity={flat} />
      <Group opacity={dark}>
        <Group clip={path} invertClip>
          <Rect x={0} y={0} width={width} height={height} color={t.night} opacity={LENS.dark} />
        </Group>
        <Path path={path} style="stroke" strokeWidth={halo.width * s} color={t.threat} opacity={halo.alpha} blendMode="plus">
          <BlurMask blur={halo.blur * s} style="normal" />
        </Path>
        <Path path={path} style="stroke" strokeWidth={band.width * s} color={t.accent} opacity={band.alpha} blendMode="plus">
          <BlurMask blur={band.blur * s} style="normal" />
        </Path>
        <Path path={path} style="stroke" strokeWidth={core.width * s} color={t.accentHigh} opacity={core.alpha} />
      </Group>
    </>
  );
}

// A dot's glow reaches this many times its size.
const GLOW = 3;

function Dot({ ember, seconds, width, height }: { ember: Ember; seconds: SharedValue<number>; width: number; height: number }) {
  const transform = useDerivedValue(() => {
    const at = emberAt(ember, seconds.get(), width, height);
    return [{ translateX: at.x }, { translateY: at.y }];
  });
  const opacity = useDerivedValue(() => emberAt(ember, seconds.get(), width, height).alpha / ember.alpha);
  const rgb = ember.rgb.join(",");
  const r = ember.size * GLOW;
  return (
    <Group transform={transform} opacity={opacity}>
      <Circle cx={0} cy={0} r={r} blendMode="plus">
        <RadialGradient c={vec(0, 0)} r={r} positions={[0, 1 / GLOW, 1]} colors={[`rgba(${rgb},${ember.alpha})`, `rgba(${rgb},${ember.alpha * 0.45})`, `rgba(${rgb},0)`]} />
      </Circle>
    </Group>
  );
}

/**
 * The bed of embers along one attack's feet, where the black bank lies on the other themes: an orange-red glow and small embers rising
 * from it, all lying, rising and swelling as the bank does and fading with the dark. The embers move on the attack's fog clock
 * (`frame.fogT`, which holds through the hit stop) put back in real ms from the attack's `start`, as `FeetFog` does, and stand still
 * with the Moving background setting off.
 */
export function EmberBed({ at, width, height, frame, dark, drift, start, k, t }: { at: Feet; width: number; height: number; frame: SharedValue<Frame>; dark: SharedValue<number>; drift: boolean; start: number; k: number; t: TableTokens }) {
  const embers = bedEmbers(at, width, height, [bytes(t.accentHigh), bytes(t.accent), bytes(t.accentDeep), bytes(t.accent)]);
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
        <Dot key={index} ember={ember} seconds={seconds} width={width} height={height} />
      ))}
    </Group>
  );
}

/** The stage's dark for the theme: the lens on Mordor, the black fog on the others (`FogDark`). */
export function StageDark({ width, height, dark, now, drift, theme, t, s, clashes }: { width: number; height: number; dark: SharedValue<number>; now: SharedValue<number>; drift: boolean; theme: ThemeName; t: TableTokens; s: number; clashes: readonly ClashPlan[] }) {
  if (usesLens(theme)) return <LensDark width={width} height={height} dark={dark} clashes={clashes} t={t} s={s} />;
  return <FogDark width={width} height={height} dark={dark} now={now} drift={drift} theme={theme} t={t} />;
}
