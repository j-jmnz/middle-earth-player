/**
 * Fog as data (docs/design-system.md, Backdrops): the screens' backdrop scenes (src/screens/art/backdrop-scenes.ts) and the combat
 * spotlight's black fog (src/play/spotlight/fog.ts) both draw it. Coordinates are fractions of the box the fog fills.
 *
 * Fog is fractal noise (the SVG feTurbulence algorithm, which Skia's FractalNoise shares) turned into a colour by a matrix that keeps
 * one hue and takes its alpha from the noise's own alpha, so the clouds are the noise and the hue is the fog's. A bank of fog is three
 * layers of it: a soft haze, the banks themselves (a steep alpha, so they have edges), and their lit crests (the same noise, paler, a
 * steeper alpha and nudged up). The banks keep to three octaves, since their steep alpha turns finer octaves into grain (user
 * request, 2026-10-29). Each layer is faded out at its edges by an elliptical mask, or, inverted, faded in toward them.
 */

/** A fog texture: the noise and the colour it is mapped to. `freq` is cycles per point across and down. */
export type FogTexture = {
  freq: readonly [x: number, y: number];
  octaves: number;
  seed: number;
  rgb: readonly [number, number, number];
  // alpha = gain × noise alpha + bias (the noise alpha is about 0.5 on average), clamped to 0..1 by the renderer
  gain: number;
  bias: number;
  // The size of one tile on the web, where the noise is an SVG baked into a picture and drawn as a repeating background (its tiles are stitched).
  tile: readonly [w: number, h: number];
  // Points the noise is moved by: a crest sits a little above the bank it lights.
  offset?: readonly [dx: number, dy: number];
  // Points a second it drifts across (negative is leftward); 0 holds it still.
  drift: number;
  // Pixels per point the phone draws its tile at once, before it drifts: the haze is soft enough for half.
  bake?: number;
};

export type Ellipse = { cx: number; cy: number; rx: number; ry: number };

/**
 * One fog layer: a texture, how strong, and the ellipse it fades out from (rx and ry as fractions of width and height). `invert` turns
 * the mask inside out: clear inside the ellipse and dense toward its rim and beyond (the spotlight's fog closing in from the edges).
 */
export type FogLayer = {
  texture: FogTexture;
  opacity: number;
  mask: Ellipse | null;
  blend?: "multiply";
  invert?: boolean;
};

/** A bank's three textures. */
export type FogSet = { haze: FogTexture; bank: FogTexture; crest: FogTexture };

/** A bank of fog in one ellipse: its haze, the banks and their crests, at `opacity` and in proportion to it. */
export function banks(fog: FogSet, opacity: number, mask: Ellipse, invert?: boolean): FogLayer[] {
  const flip = invert ? { invert } : {};
  return [
    { texture: fog.haze, opacity: opacity * 0.6, mask, ...flip },
    { texture: fog.bank, opacity, mask, ...flip },
    { texture: fog.crest, opacity: opacity * 0.7, mask, ...flip },
  ];
}

/**
 * Layers drawn as one: the layers next to each other that share a mask (a bank's haze, banks and crests), each at its own opacity, cut
 * by the mask together. The textures that drift together (a bank and its crest are one noise) are one `mover`. The web draws a group
 * in one masked box and moves each mover (src/screens/art/backdrop.tsx), so a bank costs it one mask, not three. Where the mask is
 * full or gone that is what the layers give one by one; in the fade between, the group is a little thinner.
 */
export type FogGroup = {
  mask: Ellipse | null;
  blend?: "multiply";
  invert?: boolean;
  movers: { drift: number; span: number; parts: { texture: FogTexture; opacity: number }[] }[];
};

export function fogGroups(layers: readonly FogLayer[]): FogGroup[] {
  const runs: FogLayer[][] = [];
  for (const layer of layers) {
    const run = runs[runs.length - 1];
    const first = run?.[0];
    if (run && first && layer.mask !== null && first.mask === layer.mask && first.blend === layer.blend && first.invert === layer.invert) run.push(layer);
    else runs.push([layer]);
  }
  return runs.map((run) => {
    const first = run[0] as FogLayer;
    const movers: FogGroup["movers"] = [];
    for (const layer of run) {
      const { drift } = layer.texture;
      const span = layer.texture.tile[0];
      const part = { texture: layer.texture, opacity: layer.opacity };
      const mover = movers[movers.length - 1];
      if (mover && mover.drift === drift && mover.span === span) mover.parts.push(part);
      else movers.push({ drift, span, parts: [part] });
    }
    return { mask: first.mask, ...(first.blend ? { blend: first.blend } : {}), ...(first.invert ? { invert: first.invert } : {}), movers };
  });
}

// The fog moves this many times a second: its banks drift 5 points a second at most, so a step is a third of a point, and what draws
// the fog (the phone's canvas, the page's compositor) works on 15 frames a second, not on every one the screen shows.
export const DRIFT_HZ = 15;

/**
 * One loop of a drift across `span` points at `drift` points a second and a scene's `rate`, in whole steps of 1 / DRIFT_HZ: every
 * drift then steps at the same moments, so layers at different speeds still make one frame a step between them.
 */
export function driftLoop(span: number, drift: number, rate: number): { seconds: number; steps: number } {
  const steps = Math.max(1, Math.round((span / Math.abs(drift) / rate) * DRIFT_HZ));
  return { seconds: steps / DRIFT_HZ, steps };
}

/** The mask's gradient stops, as (position, alpha): opaque in the middle and gone at 85% of the radius, or inverted, clear to 30% and full at the rim. */
export function maskStops(invert: boolean | undefined): { positions: number[]; alphas: number[] } {
  return invert ? { positions: [0.3, 1], alphas: [0, 1] } : { positions: [0.1, 0.85], alphas: [1, 0] };
}

/**
 * The box a layer draws in, in points of a `width` × `height` box: the whole box, or for a mask that fades out, only its ellipse's bounds
 * at the radius where it is gone (`maskStops`), since the layer draws nothing outside it. Rounded out to whole points plus one, so no
 * edge pixel the mask would still touch is cut; the shader and the gradient keep the whole box's coordinates, so the pixels are the same.
 */
export function layerBox(layer: FogLayer, width: number, height: number): { x: number; y: number; width: number; height: number } {
  const { mask } = layer;
  if (!mask || layer.invert) return { x: 0, y: 0, width, height };
  const gone = maskStops(false).positions[1] ?? 1;
  // The gradient's radius is at least 1 point across (EllipseGradient, fog.native.tsx); its height is the ellipse's own.
  const rx = Math.max(mask.rx * width, 1) * gone;
  const ry = mask.ry * height * gone;
  const x0 = Math.max(0, Math.floor(mask.cx * width - rx) - 1);
  const y0 = Math.max(0, Math.floor(mask.cy * height - ry) - 1);
  const x1 = Math.min(width, Math.ceil(mask.cx * width + rx) + 1);
  const y1 = Math.min(height, Math.ceil(mask.cy * height + ry) + 1);
  return { x: x0, y: y0, width: Math.max(0, x1 - x0), height: Math.max(0, y1 - y0) };
}

/** Fine grey noise laid over a whole scene. */
export const gritTexture: FogTexture = { freq: [0.85, 0.85], octaves: 2, seed: 2, rgb: [128, 128, 128], gain: 0, bias: 1, tile: [260, 260], drift: 0 };

/**
 * A fog texture's colour matrix, row by row (feColorMatrix's values and Skia's ColorMatrix alike): the hue in the first three rows
 * as constant offsets, the alpha from the noise's alpha. Offsets are fractions of 1.
 */
export function fogMatrix(texture: FogTexture): number[] {
  const [r, g, b] = texture.rgb.map((channel) => channel / 255) as [number, number, number];
  if (texture === gritTexture) {
    // Grit is grey noise: each channel the noise's red, fully opaque.
    return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1];
  }
  return [0, 0, 0, 0, r, 0, 0, 0, 0, g, 0, 0, 0, 0, b, 0, 0, 0, texture.gain, texture.bias];
}

/**
 * The grit as a veil of its own over a finished scene, for a phone, whose scene is drawn at fewer pixels than the grit needs
 * (src/screens/art/backdrop.native.tsx): the scene made `lift` times as bright, then black laid over it at `alpha` × (1 - noise).
 * Multiplied grit is that with no lift. Overlaid grit on a dark scene (each channel under a half) is scene × (1 + opacity × (2 × noise - 1)),
 * which is the scene lifted by 1 + opacity under black at 2 × opacity / (1 + opacity) of (1 - noise).
 */
export function gritVeil(grit: { opacity: number; blend: "overlay" | "multiply" }): { lift: number; alpha: number } {
  if (grit.blend === "multiply") return { lift: 1, alpha: grit.opacity };
  return { lift: 1 + grit.opacity, alpha: (2 * grit.opacity) / (1 + grit.opacity) };
}

/** The veil's colour matrix: black, its alpha `alpha` × (1 - the noise's red). */
export function gritVeilMatrix(alpha: number): number[] {
  return [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -alpha, 0, 0, 0, alpha];
}

/** "r,g,b" for a CSS or Skia rgba(). */
export const rgbOf = (rgb: readonly [number, number, number]) => rgb.join(",");
