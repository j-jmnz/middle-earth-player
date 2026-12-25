import { useSyncExternalStore } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";

import { assetUri } from "../../ui/skia/asset-uri";
import { useUiScale } from "../../ui/ui-scale";
import { useDriftRunning } from "./backdrop-drift";
import { driftLoop, fogGroups, fogMatrix, gritTexture, maskStops, rgbOf, type FogGroup, type FogLayer, type FogTexture } from "../../ui/fog/fog";
import { PICTURES, pinnedAsset } from "./backdrop-pictures";
import { pictureShape, type PinnedPicture, type SceneLight, type SceneName, type Wash } from "./backdrop-scenes";
import { useScene } from "./playmat";
import { browserBake, tileStore } from "./web/baked-tiles";
import { EmberField } from "./web/embers";

// The web and the desktop draw the scene with CSS, not Skia: each fog texture is an SVG feTurbulence tile (stitched, so it repeats without a
// seam), baked once into a picture (web/baked-tiles.ts) and drawn as a repeating background, faded out by a CSS mask; the morning light is
// gradients, each beam a clipped gradient inside a blurred box. react-native-web forwards these CSS properties to the DOM. The drift is a CSS
// animation of a transform, one tile's width per loop, so it repeats without a jump: the tiles are on a layer one tile wider than the
// box (a mover), which moves inside a box that holds the mask and blend still. A bank's three layers share one such box (fogGroups),
// and the textures that drift together one mover. A transform runs on the compositor, so the drift repaints nothing, and it moves in steps
// (DRIFT_HZ), so the compositor draws the page that many times a second; animating the tiles' background-position instead repainted every
// masked, blended fog layer on the main thread in every frame, under the table too. Mordor's scenes have no fog: a bundled picture covers the ground as a
// background (the render nearer the window's shape) and the embers (web/embers.tsx) rise over it, on the same gate.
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
  return useSyncExternalStore(baked?.subscribe ?? never, baked ? () => baked.read(tileSvg(texture), Math.round(texture.tile[0] * tileScale(texture)), Math.round(texture.tile[1] * tileScale(texture)), texture === gritTexture ? undefined : texture.rgb) : none, none);
}

const pct = (value: number) => `${Math.round(value * 100)}%`;

const drifts = new Map<number, string>();

/** A drift as a keyframes rule, added to the page once for each distance: the mover moved one tile's width along, in the drift's direction. */
function driftName(drift: number, span: number): string {
  const to = Math.sign(drift) * span;
  const cached = drifts.get(to);
  if (cached) return cached;
  const name = `fog-drift-${drifts.size}`;
  const style = document.createElement("style");
  style.textContent = `@keyframes ${name} { from { transform: translateX(0px); } to { transform: translateX(${to}px); } }`;
  document.head.appendChild(style);
  drifts.set(to, name);
  return name;
}

/** The still box of a fog group: its blend and elliptical mask (fractions of the box it fills); it clips the moving tiles to itself. */
function fogBoxStyle(group: FogGroup): WebStyle {
  const stops = maskStops(group.invert);
  const stop = (n: number) => `rgba(0,0,0,${stops.alphas[n] ?? 0}) ${pct(stops.positions[n] ?? 0)}`;
  const mask = group.mask ? `radial-gradient(${pct(group.mask.rx)} ${pct(group.mask.ry)} at ${pct(group.mask.cx)} ${pct(group.mask.cy)}, ${stop(0)}, ${stop(1)})` : undefined;
  return {
    overflow: "hidden",
    ...(group.blend ? { mixBlendMode: group.blend } : {}),
    ...(mask ? { maskImage: mask, WebkitMaskImage: mask } : {}),
  };
}

type Mover = FogGroup["movers"][number];

// A mover that drifts is one tile wider than the box on the side it moves away from, so a loop never uncovers the box, and no wider: it is held as a
// texture while it moves.
const before = (mover: Mover, rate: number): number => (mover.drift > 0 && rate > 0 ? mover.span : 0);
const after = (mover: Mover, rate: number): number => (mover.drift < 0 && rate > 0 ? mover.span : 0);

/**
 * The layer a mover's tiles sit on, drifting at `rate` by a transform, in steps (driftLoop): the page's compositor then draws the fog DRIFT_HZ times
 * a second and not on every frame of the screen.
 */
function moverStyle(mover: Mover, rate: number, running: boolean): WebStyle {
  const drifting = mover.drift !== 0 && rate > 0;
  const loop = drifting ? driftLoop(mover.span, mover.drift, rate) : null;
  return {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: -before(mover, rate),
    right: -after(mover, rate),
    ...(loop
      ? {
          animationName: driftName(mover.drift, mover.span),
          animationDuration: `${loop.seconds}s`,
          animationTimingFunction: `steps(${loop.steps})`,
          animationIterationCount: "infinite",
          animationPlayState: running ? "running" : "paused",
        }
      : {}),
  };
}

/** One texture's tiles on its mover, repeated and moved by the texture's offset, at the layer's opacity. A tile at the box's x shows texture point (x - offset - shift) whatever the mover's extra width. */
function Tiles({ texture, opacity, lead }: { texture: FogTexture; opacity: number; lead: number }) {
  const tile = useTile(texture);
  const [tw, th] = texture.tile;
  const [dx, dy] = texture.offset ?? [0, 0];
  const style: WebStyle = {
    ...(tile ? { backgroundImage: tile } : {}),
    backgroundSize: `${tw}px ${th}px`,
    backgroundRepeat: "repeat",
    // A mover that starts left of the box takes as much more position: the pattern sits where the box's own did.
    backgroundPosition: `${dx + lead}px ${dy}px`,
    opacity,
  };
  return <View style={[StyleSheet.absoluteFill, style as object]} />;
}

/** One fog group: the still box, and inside it each mover with its textures' tiles. */
function Fog({ group, rate, running }: { group: FogGroup; rate: number; running: boolean }) {
  return (
    <View style={[StyleSheet.absoluteFill, fogBoxStyle(group) as object]}>
      {group.movers.map((mover, at) => (
        <View key={at} style={moverStyle(mover, rate, running) as object}>
          {mover.parts.map((part, index) => (
            <Tiles key={index} texture={part.texture} opacity={part.opacity} lead={before(mover, rate)} />
          ))}
        </View>
      ))}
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

/** A bundled picture covering the window: a scene's own, or the playmat under the table. */
function Picture({ asset }: { asset: number }) {
  const uri = assetUri(asset);
  if (!uri) return null;
  const style: WebStyle = { backgroundImage: `url("${uri}")`, backgroundSize: "cover", backgroundPosition: "center", backgroundRepeat: "no-repeat" };
  return <View style={[StyleSheet.absoluteFill, style as object]} />;
}

/** A picture laid at its own size (in points at Medium, times the table's UI scale) from the top edge, centred on the window; the ground shows beside and under it. */
function PinnedLayer({ picture, scale, width }: { picture: PinnedPicture; scale: number; width: number }) {
  const asset = pinnedAsset(picture);
  const uri = asset === null ? null : assetUri(asset);
  if (!uri) return null;
  const w = picture.width * scale;
  const style: WebStyle = { left: (width - w) / 2, top: 0, width: w, height: picture.height * scale, backgroundImage: `url("${uri}")`, backgroundSize: "100% 100%", backgroundRepeat: "no-repeat" };
  return <View style={[{ position: "absolute" }, style as object]} />;
}

export function Backdrop({ scene }: { scene: SceneName }) {
  const { width, height } = useWindowDimensions();
  const { scene: s, mat } = useScene(scene);
  // The scene's own picture is the portrait or the landscape render, whichever is nearer the window's shape.
  const picture = mat ?? (s.picture ? PICTURES[s.picture][pictureShape(width, height)] : null);
  const { ground, vignette, grit } = s;
  const running = useDriftRunning();
  const scale = useUiScale();
  const gritTile = useTile(gritTexture);
  const groundStyle: WebStyle =
    ground.kind === "solid"
      ? { backgroundColor: ground.color }
      : { backgroundImage: `radial-gradient(${pct(ground.rx)} ${pct(ground.ry)} at ${pct(ground.cx)} ${pct(ground.cy)}, ${ground.stops.map(([at, color]) => `${color} ${pct(at)}`).join(", ")})` };
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: "hidden" }]}>
      <View style={[StyleSheet.absoluteFill, groundStyle as object]} />
      {picture === null ? null : <Picture asset={picture} />}
      {s.pinned ? <PinnedLayer picture={s.pinned} scale={scale} width={width} /> : null}
      {s.wash ? <View style={[StyleSheet.absoluteFill, washStyle(s.wash) as object]} /> : null}
      {fogGroups(s.fog).map((group, index) => (
        <Fog key={index} group={group} rate={s.drift ?? 1} running={running} />
      ))}
      {s.light ? <Light light={s.light} width={width} /> : null}
      {s.embers ? <EmberField embers={s.embers} height={height} running={running} /> : null}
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
  const running = useDriftRunning();
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width, height }}>
      {fogGroups(layers).map((group, index) => (
        <Fog key={index} group={group} rate={1} running={running} />
      ))}
    </View>
  );
}

/** The morning light in a box of its own, over a picture (HeroArt, Light). */
export function LightVeil({ light, width, height }: { light: SceneLight; width: number; height: number }) {
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width, height, overflow: "hidden" }}>
      <Light light={light} width={width} />
    </View>
  );
}
