import { BlurMask, Canvas, FilterMode, Group, Image, LinearGradient, MipmapMode, Paint, Path, RadialGradient, Rect, vec } from "@shopify/react-native-skia";
import { PixelRatio, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSharedValue } from "react-native-reanimated";

import type { ReactNode } from "react";

import { gritTexture, gritVeil, gritVeilMatrix, rgbOf, type FogLayer } from "../../ui/fog/fog";
import { useSharedImage } from "../../play/canvas/table-assets.native";
import { EmberField } from "../../ui/fog/embers.native";
import { EllipseGradient, Fog, Tile, useDriftClock } from "../../ui/fog/fog.native";
import { useTheme } from "../../ui/theme";
import { useUiScale } from "../../ui/ui-scale";
import { useDriftRunning } from "./backdrop-drift";
import { PICTURES, pinnedAsset } from "./backdrop-pictures";
import { pictureShape, scenesByTheme, type SceneLight, type SceneName, type Wash } from "./backdrop-scenes";

// The grit is finer than a point, so its tile is drawn at the screen's own pixels.
const gritScale = () => Math.min(PixelRatio.get(), 3);

/** The morning light: the sun's glow and its beams, each beam lit at its top and gone at its foot, blurred soft, all screened. */
function Light({ light, width, height }: { light: SceneLight; width: number; height: number }) {
  const rgb = rgbOf(light.rgb);
  const { sun } = light;
  return (
    <Group layer={<Paint blendMode="screen" />}>
      <Rect x={0} y={0} width={width} height={height}>
        <RadialGradient c={vec(sun.cx * width, sun.cy * height)} r={sun.r * width} positions={[0, 0.5, 1]} colors={[`rgba(${rgb},0.95)`, `rgba(${rgb},0.35)`, `rgba(${rgb},0)`]} />
      </Rect>
      {light.beams.map((beam, index) => {
        const points = beam.points.map(([x, y]) => [x * width, y * height] as const);
        const ys = points.map(([, y]) => y);
        const path = `M ${points.map(([x, y]) => `${x} ${y}`).join(" L ")} Z`;
        return (
          <Path key={index} path={path} opacity={beam.opacity}>
            <LinearGradient start={vec(0, Math.min(...ys))} end={vec(0, Math.max(...ys))} positions={[0, 0.7, 1]} colors={[`rgba(${rgb},0.9)`, `rgba(${rgb},0.35)`, `rgba(${rgb},0)`]} />
            <BlurMask blur={light.blur} style="normal" />
          </Path>
        );
      })}
    </Group>
  );
}

/** A colour multiplied into the ground inside an ellipse (Light's rust where the enemy is). */
function WashLayer({ wash, width, height }: { wash: Wash; width: number; height: number }) {
  const rgb = rgbOf(wash.rgb);
  return (
    <Group layer={<Paint blendMode="multiply" />}>
      <Rect x={0} y={0} width={width} height={height}>
        <EllipseGradient cx={wash.cx * width} cy={wash.cy * height} rx={wash.rx * width} ry={wash.ry * height} positions={[0.1, 0.85]} colors={[`rgba(${rgb},${wash.alpha})`, `rgba(${rgb},0)`]} />
      </Rect>
    </Group>
  );
}

// The pictures are larger than most screens, so they are drawn shrunk: trilinear sampling (mipmaps) keeps the shrink from aliasing.
const PICTURE_SAMPLING = { filter: FilterMode.Linear, mipmap: MipmapMode.Linear } as const;

const HIDDEN = { accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" } as const;

/**
 * A canvas of `width` × `height` points drawn at one pixel for each point and stretched to its box by the view above it: fog is soft (its
 * tiles are baked at a pixel a point or less), so it looks the same, and a frame of it fills a ninth of the pixels on a 3× screen.
 * `soft` off draws it at the screen's pixels. The box is rounded up to whole pixels, so the stretched canvas never falls short of it.
 */
function SceneCanvas({ width, height, soft, children }: { width: number; height: number; soft: boolean; children: ReactNode }) {
  const k = soft ? PixelRatio.get() : 1;
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width: Math.ceil(width) / k, height: Math.ceil(height) / k, transformOrigin: "left top", transform: [{ scale: k }] }}>
      <Canvas style={StyleSheet.absoluteFill} {...HIDDEN}>
        <Group transform={[{ scale: 1 / k }]}>{children}</Group>
      </Canvas>
    </View>
  );
}

/**
 * Two Skia canvases behind the screen, never inside a list row (docs/design-system.md, Backdrops). The scene: the ground, the fog layers
 * each faded at its edges and drifting, Light's wash under them and its morning light over them, still, and the vignette falling to the
 * ground, at a pixel a point when it has fog (SceneCanvas), since only the fog moves and this canvas is what a frame draws. Over it the
 * grit, finer than a point, on a canvas at the screen's pixels that is drawn once: a canvas cannot blend into the one under it, so the
 * grit is black laid over the scene and the scene is lifted to match (gritVeil). On Light only the table has fog, so a Light page's
 * scene is drawn once per size too. Mordor has no fog: its scene is the ground and a bundled picture covering the screen (the render nearer its shape, or on the table one picture laid at its own size from the top edge,
 * decoded once for every screen, table-assets.native.ts), drawn once at the screen's pixels, and its embers are a canvas of their own over everything
 * (embers.native.tsx) that the drift clock moves, so a step never redraws the picture.
 */
export function Backdrop({ scene }: { scene: SceneName }) {
  const { width, height } = useWindowDimensions();
  const s = scenesByTheme[useTheme()][scene];
  const { ground, vignette, grit } = s;
  // The clock runs for the fog, or for the embers when a scene has no fog.
  const seconds = useDriftClock(s.fog.length > 0 ? (s.drift ?? 1) : s.embers ? 1 : 0, useDriftRunning());
  const picture = useSharedImage(s.picture ? PICTURES[s.picture][pictureShape(width, height)] : null);
  // The table's picture, at its own size (backdrop-scenes.ts, TABLE_PICTURE) times the table's UI scale.
  const scale = useUiScale();
  const pinned = useSharedImage(s.pinned ? pinnedAsset(s.pinned) : null);
  const still = useSharedValue(0);
  const veil = gritVeil(grit);
  // Colour dodge by a grey g gives scene / (1 - g): the lift.
  const dodge = Math.round(255 * (1 - 1 / veil.lift));
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: "hidden" }]}>
      <SceneCanvas width={width} height={height} soft={s.fog.length > 0}>
        {ground.kind === "solid" ? (
          <Rect x={0} y={0} width={width} height={height} color={ground.color} />
        ) : (
          <Rect x={0} y={0} width={width} height={height}>
            <EllipseGradient
              cx={ground.cx * width}
              cy={ground.cy * height}
              rx={ground.rx * width}
              ry={ground.ry * height}
              positions={ground.stops.map((stop) => stop[0])}
              colors={ground.stops.map((stop) => stop[1])}
            />
          </Rect>
        )}
        {picture ? <Image image={picture} x={0} y={0} width={width} height={height} fit="cover" sampling={PICTURE_SAMPLING} /> : null}
        {pinned && s.pinned ? <Image image={pinned} x={(width - s.pinned.width * scale) / 2} y={0} width={s.pinned.width * scale} height={s.pinned.height * scale} fit="fill" sampling={PICTURE_SAMPLING} /> : null}
        {s.wash ? <WashLayer wash={s.wash} width={width} height={height} /> : null}
        {s.fog.map((layer, index) => (
          <Fog key={index} layer={layer} width={width} height={height} seconds={seconds} />
        ))}
        {s.light ? <Light light={s.light} width={width} height={height} /> : null}
        <Rect x={0} y={0} width={width} height={height}>
          <EllipseGradient cx={width / 2} cy={height * 0.45} rx={width * 1.2} ry={height} positions={[vignette.from, 1]} colors={[`rgba(${vignette.rgb},0)`, `rgba(${vignette.rgb},${vignette.alpha})`]} />
        </Rect>
        {dodge > 0 ? <Rect x={0} y={0} width={width} height={height} color={`rgb(${dodge},${dodge},${dodge})`} blendMode="colorDodge" /> : null}
      </SceneCanvas>
      <Canvas style={StyleSheet.absoluteFill} {...HIDDEN}>
        <Rect x={0} y={0} width={width} height={height}>
          <Tile texture={gritTexture} scale={gritScale()} seconds={still} matrix={gritVeilMatrix(veil.alpha)} />
        </Rect>
      </Canvas>
      {s.embers ? <EmberField embers={s.embers} seconds={seconds} width={width} height={height} /> : null}
    </View>
  );
}

/** Fog layers in a box of their own, over a picture (HeroArt): one more canvas at a pixel a point, drifting as the backdrop's does, its masks in the box's fractions. */
export function FogVeil({ layers, width, height }: { layers: readonly FogLayer[]; width: number; height: number }) {
  const seconds = useDriftClock(1, useDriftRunning());
  return (
    <SceneCanvas width={width} height={height} soft>
      {layers.map((layer, index) => (
        <Fog key={index} layer={layer} width={width} height={height} seconds={seconds} />
      ))}
    </SceneCanvas>
  );
}

/** The morning light in a box of its own, over a picture (HeroArt, Light): the glow and the beams, in the box's fractions. */
export function LightVeil({ light, width, height }: { light: SceneLight; width: number; height: number }) {
  return (
    <Canvas pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: "absolute", left: 0, top: 0, width, height }}>
      <Light light={light} width={width} height={height} />
    </Canvas>
  );
}
