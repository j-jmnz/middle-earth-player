import { useIsFocused } from "expo-router";
import { useSyncExternalStore } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";

import { useTheme } from "../../ui/theme";
import { useDriftRunning } from "./backdrop-drift";
import { fogMatrix, gritTexture, maskStops, rgbOf, type FogLayer, type FogTexture } from "../../ui/fog/fog";
import { scenesByTheme, type SceneLight, type SceneName, type Wash } from "./backdrop-scenes";
import { browserBake, tileStore } from "./web/baked-tiles";

// The web and the desktop draw the scene with CSS, not Skia: each fog texture is an SVG feTurbulence tile (stitched, so it repeats without a
// seam), baked once into a picture (web/baked-tiles.ts) and drawn as a repeating background, faded out by a CSS mask; the morning light is
// gradients, each beam a clipped gradient inside a blurred box. react-native-web forwards these CSS properties to the DOM. The drift is a CSS
// animation of a transform, one tile's width per loop, so it repeats without a jump: the tiles are on a layer one tile wider than the
// box, which moves inside a box that holds the layer's mask, blend and opacity still. A transform runs on the compositor, so the drift
// repaints nothing; animating the tiles' background-position instead repainted every masked, blended fog layer on the main thread in
// every frame, under the table too.
//
// Only the screen in front draws its scene. The dock keeps every hub mounted and laid out (routes/(tabs)/_layout.tsx), so each hidden hub's fog,
// light and grit stayed composited under the shown one: a few dozen layers the size of the window. In a large desktop window that is more than
// Chromium's GPU tile memory, and it left parts of the screen undrawn or stale after a resize or a maximize (issue #325). A screen out of focus
// draws none of it, so the page holds one scene's layers; the tiles stay baked, so a screen coming back draws its scene at once.
type WebStyle = Record<string, string | number>;

const svgs = new Map<FogTexture, string>();

/** A texture as a tileable SVG, built once per texture. */
function tileSvg(texture: FogTexture): string {
  const cached = svgs.get(texture);
  if (cached) return cached;
  const [w, h] = texture.tile;
  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'>` +
    `<filter id='f' x='0' y='0' width='100%' height='100%' color-interpolation-filters='sRGB'>` +
    `<feTurbulence type='fractalNoise' baseFrequency='${texture.freq[0]} ${texture.freq[1]}' numOctaves='${texture.octaves}' seed='${texture.seed}' stitchTiles='stitch'/>` +
    `<feColorMatrix type='matrix' values='${fogMatrix(texture).join(" ")}'/>` +
    `</filter><rect width='100%' height='100%' filter='url(#f)'/></svg>`;
  svgs.set(texture, svg);
  return svg;
}

// The static render has no page, so it draws no tiles.
const baked = typeof document === "undefined" ? null : tileStore(browserBake(document));
const never = () => () => undefined;
const none = () => null;

// Pixels for each point of a tile: a fog texture's own (the haze is soft enough for half, as on the phone), and for the grit, which is
// finer than a point, the screen's.
function tileScale(texture: FogTexture): number {
  if (texture !== gritTexture) return texture.bake ?? 1;
  return Math.min(Math.max(1, Math.round(window.devicePixelRatio || 1)), 3);
}

/** A texture's tile as a CSS image, or null until its picture is made (a moment after the first screen that shows it). */
function useTile(texture: FogTexture): string | null {
  return useSyncExternalStore(baked?.subscribe ?? never, baked ? () => baked.read(tileSvg(texture), Math.round(texture.tile[0] * tileScale(texture)), Math.round(texture.tile[1] * tileScale(texture))) : none, none);
}

const pct = (value: number) => `${Math.round(value * 100)}%`;

const drifts = new Map<FogTexture, string>();

/** A texture's drift as a keyframes rule, added to the page once per texture: the tile layer moved one tile's width along, in the drift's direction. */
function driftName(texture: FogTexture): string {
  const cached = drifts.get(texture);
  if (cached) return cached;
  const name = `fog-drift-${drifts.size}`;
  const to = Math.sign(texture.drift) * texture.tile[0];
  const style = document.createElement("style");
  style.textContent = `@keyframes ${name} { from { transform: translateX(0px); } to { transform: translateX(${to}px); } }`;
  document.head.appendChild(style);
  drifts.set(texture, name);
  return name;
}

/** The still box of a fog layer: its opacity, blend and elliptical mask (fractions of the box it fills); it clips the moving tiles to itself. */
function fogBoxStyle(layer: FogLayer): WebStyle {
  const stops = maskStops(layer.invert);
  const stop = (n: number) => `rgba(0,0,0,${stops.alphas[n] ?? 0}) ${pct(stops.positions[n] ?? 0)}`;
  const mask = layer.mask ? `radial-gradient(${pct(layer.mask.rx)} ${pct(layer.mask.ry)} at ${pct(layer.mask.cx)} ${pct(layer.mask.cy)}, ${stop(0)}, ${stop(1)})` : undefined;
  return {
    overflow: "hidden",
    opacity: layer.opacity,
    ...(layer.blend ? { mixBlendMode: layer.blend } : {}),
    ...(mask ? { maskImage: mask, WebkitMaskImage: mask } : {}),
  };
}

/**
 * A fog layer's tiles: repeated (moved by the texture's offset) on a layer that drifts at `rate` by a transform. A drifting layer is one tile wider
 * than the box on the side it moves away from, so a loop never uncovers the box, and no wider: the layer is held as a texture while it moves. A
 * tile at the box's x shows texture point (x - offset - shift) whatever the layer's extra width, as the background-position drift did.
 */
function fogTilesStyle(layer: FogLayer, rate: number, running: boolean, tile: string | null): WebStyle {
  const [tw, th] = layer.texture.tile;
  const [dx, dy] = layer.texture.offset ?? [0, 0];
  const drifting = layer.texture.drift !== 0 && rate > 0;
  const before = drifting && layer.texture.drift > 0 ? tw : 0;
  const after = drifting && layer.texture.drift < 0 ? tw : 0;
  return {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: -before,
    right: -after,
    ...(tile ? { backgroundImage: tile } : {}),
    backgroundSize: `${tw}px ${th}px`,
    backgroundRepeat: "repeat",
    // A layer that starts left of the box takes as much more position: the pattern sits where the box's own did.
    backgroundPosition: `${dx + before}px ${dy}px`,
    ...(drifting
      ? {
          animationName: driftName(layer.texture),
          animationDuration: `${tw / Math.abs(layer.texture.drift) / rate}s`,
          animationTimingFunction: "linear",
          animationIterationCount: "infinite",
          animationPlayState: running ? "running" : "paused",
        }
      : {}),
  };
}

/** One fog layer: the still box and the tiles drifting inside it. */
function Fog({ layer, rate, running }: { layer: FogLayer; rate: number; running: boolean }) {
  const tile = useTile(layer.texture);
  return (
    <View style={[StyleSheet.absoluteFill, fogBoxStyle(layer) as object]}>
      <View style={fogTilesStyle(layer, rate, running, tile) as object} />
    </View>
  );
}

/** The morning light: the sun's glow, and each beam a gradient clipped to its shape inside a blurred box, all screened. */
function Light({ light, width }: { light: SceneLight; width: number }) {
  const rgb = rgbOf(light.rgb);
  const { sun } = light;
  // The glow is a circle whose radius is a share of the box's width, as on the native canvas.
  const glow: WebStyle = {
    backgroundImage: `radial-gradient(circle ${Math.round(sun.r * width)}px at ${pct(sun.cx)} ${pct(sun.cy)}, rgba(${rgb},0.95) 0%, rgba(${rgb},0.35) 50%, rgba(${rgb},0) 100%)`,
    mixBlendMode: "screen",
  };
  return (
    <>
      <View style={[StyleSheet.absoluteFill, glow as object]} />
      <View style={[StyleSheet.absoluteFill, { filter: `blur(${light.blur}px)`, mixBlendMode: "screen" } as object]}>
        {light.beams.map((beam, index) => {
          const ys = beam.points.map(([, y]) => y);
          const top = Math.min(...ys);
          const bottom = Math.max(...ys);
          const style: WebStyle = {
            clipPath: `polygon(${beam.points.map(([x, y]) => `${pct(x)} ${pct(y)}`).join(", ")})`,
            backgroundImage: `linear-gradient(180deg, rgba(${rgb},0.9) ${pct(top)}, rgba(${rgb},0.35) ${pct(top + (bottom - top) * 0.7)}, rgba(${rgb},0) ${pct(bottom)})`,
            opacity: beam.opacity,
          };
          return <View key={index} style={[StyleSheet.absoluteFill, style as object]} />;
        })}
      </View>
    </>
  );
}

/** A colour multiplied into the ground inside an ellipse (Light's rust where the enemy is). */
function washStyle(wash: Wash): WebStyle {
  const rgb = rgbOf(wash.rgb);
  return {
    backgroundImage: `radial-gradient(${pct(wash.rx)} ${pct(wash.ry)} at ${pct(wash.cx)} ${pct(wash.cy)}, rgba(${rgb},${wash.alpha}) 10%, rgba(${rgb},0) 85%)`,
    mixBlendMode: "multiply",
  };
}

export function Backdrop({ scene }: { scene: SceneName }) {
  const focused = useIsFocused();
  const { width } = useWindowDimensions();
  const s = scenesByTheme[useTheme()][scene];
  const { ground, vignette, grit } = s;
  const running = useDriftRunning();
  const gritTile = useTile(gritTexture);
  const groundStyle: WebStyle =
    ground.kind === "solid"
      ? { backgroundColor: ground.color }
      : { backgroundImage: `radial-gradient(${pct(ground.rx)} ${pct(ground.ry)} at ${pct(ground.cx)} ${pct(ground.cy)}, ${ground.stops.map(([at, color]) => `${color} ${pct(at)}`).join(", ")})` };
  if (!focused) return null;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: "hidden" }]}>
      <View style={[StyleSheet.absoluteFill, groundStyle as object]} />
      {s.wash ? <View style={[StyleSheet.absoluteFill, washStyle(s.wash) as object]} /> : null}
      {s.fog.map((layer, index) => (
        <Fog key={index} layer={layer} rate={s.drift ?? 1} running={running} />
      ))}
      {s.light ? <Light light={s.light} width={width} /> : null}
      <View style={[StyleSheet.absoluteFill, { backgroundImage: `radial-gradient(120% 100% at 50% 45%, rgba(${vignette.rgb},0) ${pct(vignette.from)}, rgba(${vignette.rgb},${vignette.alpha}) 100%)` } as object]} />
      <View
        style={[
          StyleSheet.absoluteFill,
          { ...(gritTile ? { backgroundImage: gritTile } : {}), backgroundSize: `${gritTexture.tile[0]}px ${gritTexture.tile[1]}px`, opacity: grit.opacity, mixBlendMode: grit.blend } as object,
        ]}
      />
    </View>
  );
}

/** Fog layers in a box of their own, over a picture (HeroArt), as the native canvas draws them. */
export function FogVeil({ layers, width, height }: { layers: readonly FogLayer[]; width: number; height: number }) {
  const focused = useIsFocused();
  const running = useDriftRunning();
  if (!focused) return null;
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width, height }}>
      {layers.map((layer, index) => (
        <Fog key={index} layer={layer} rate={1} running={running} />
      ))}
    </View>
  );
}

/** The morning light in a box of its own, over a picture (HeroArt, Light). */
export function LightVeil({ light, width, height }: { light: SceneLight; width: number; height: number }) {
  const focused = useIsFocused();
  if (!focused) return null;
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width, height, overflow: "hidden" }}>
      <Light light={light} width={width} />
    </View>
  );
}
