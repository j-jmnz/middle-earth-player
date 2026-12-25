/**
 * Backdrop scenes (docs/design-system.md, Backdrops): the ground, the fog or the light over it, the vignette and the grit, as data both
 * backdrops draw (Skia on a phone, CSS on the web). Coordinates are fractions of the screen (x of width, y of height). These and the
 * combat spotlight's black fog (src/play/spotlight/fog.ts) are the only colour values outside palette.js, because they are scene art. Screens pick a scene by name, and the theme picks its Dark or Light
 * art (user request, 2026-10-29: Dark's fog as rolling banks in Morgul's light, Light as Rivendell's morning light). Light has fog on
 * the table only: gold mist over the fellowship and umber smoke over the encounter (user decision, 2026-11-10).
 *
 * The fog itself (its textures, layers and colour matrix) is src/ui/fog/fog.ts. Ember fog, the red one, goes only where the enemy
 * lives.
 *
 * Fog drifts sideways, very slowly, like a bank in a light wind (user request, 2026-10-30): each texture moves at its own speed (the
 * haze slower than the banks, so they part a little; the ember the other way), its mask stays put, and a scene can slow it all
 * (`drift`). Reduced motion holds it still.
 *
 * Mordor has no fog (user decision, 2026-12-11): its scenes lay a bundled picture over the ground (`picture`) and the app moves small embers over
 * it (`embers`), under the fog's gate. The pictures are generated, graded to the theme's night and held to the reading contrast by
 * src/screens/art/backdrop-contrast.test.ts.
 */
import type { Embers } from "../../ui/fog/embers";
import type { MatTone } from "../../ui/playmats/playmats";
import { banks, type Ellipse, type FogLayer, type FogSet, type FogTexture } from "../../ui/fog/fog";

export type SceneName = "moon" | "hero" | "path" | "ember" | "calm" | "victory" | "table";

/** Mordor's pictures: the plain of black rock under a red glow, the angry ember and the victory's pale light. */
export type PictureName = "plain" | "ember" | "victory";

/** The files of each picture, a portrait and a landscape render (WebP, graded; backdrop-pictures.ts requires them). */
export const PICTURE_FILES: Readonly<Record<PictureName, { portrait: string; landscape: string }>> = {
  plain: { portrait: "assets/images/mordor/plain-portrait.webp", landscape: "assets/images/mordor/plain-landscape.webp" },
  ember: { portrait: "assets/images/mordor/ember-portrait.webp", landscape: "assets/images/mordor/ember-landscape.webp" },
  victory: { portrait: "assets/images/mordor/victory-portrait.webp", landscape: "assets/images/mordor/victory-landscape.webp" },
};

/**
 * The table's picture (docs/design-system-table.md, Canvas): black rock with the Eye half out of the frame at the top. It is one render, laid at its own size
 * from the table's top edge and centred, in points at Medium (the table's UI scale multiplies them, so the Eye keeps its size beside the phase rail's words at every
 * Text size and window fit). `eye` is the Eye's centre and width as fractions of the picture's width, from the file. The picture's sides and foot are faded into the
 * ground's night in the file, so wherever the window is wider or taller than the picture the felt shows with no seam.
 */
export const TABLE_PICTURE = {
  file: "assets/images/mordor/table.webp",
  width: 610,
  height: Math.round((610 * 1433) / 1920),
  eye: { x: 0.499, width: 0.0976 },
} as const;
export type PinnedPicture = typeof TABLE_PICTURE;

// The shapes of the two renders (width over height), from the files.
const PORTRAIT_SHAPE = 1809 / 3200;
const LANDSCAPE_SHAPE = 2800 / 2090;

/** The render a screen takes: the one nearer its own shape (by the ratio of the shapes), which then covers the screen. */
export function pictureShape(width: number, height: number): "portrait" | "landscape" {
  const shape = Math.max(width, 1) / Math.max(height, 1);
  return Math.abs(Math.log(shape / PORTRAIT_SHAPE)) <= Math.abs(Math.log(shape / LANDSCAPE_SHAPE)) ? "portrait" : "landscape";
}

/** A shaft of light: a quadrilateral in fractions of the box, lit at its top and gone at its foot, blurred soft. */
export type Beam = { points: readonly (readonly [x: number, y: number])[]; opacity: number };

/**
 * Light falling on the ground instead of fog (Light: Rivendell's morning): a sun's glow in a corner, its beams slanting from it, both
 * screened over the ground. `rgb` is the light's colour, `r` the glow's radius as a fraction of the width, `blur` the beams' softness.
 */
export type SceneLight = { sun: { cx: number; cy: number; r: number }; rgb: readonly [number, number, number]; beams: readonly Beam[]; blur: number };

/** A colour multiplied into the ground inside an ellipse: Light's pale rust where the enemy is on a page, or the deeper parchment under the table's mist. */
export type Wash = Ellipse & { rgb: readonly [number, number, number]; alpha: number };

export type Scene = {
  // The ground under everything: a solid colour, or a radial light in the middle.
  ground: { kind: "solid"; color: string } | { kind: "radial"; cx: number; cy: number; rx: number; ry: number; stops: readonly (readonly [number, string])[] };
  fog: readonly FogLayer[];
  light?: SceneLight;
  wash?: Wash;
  // The rim falling to the ground colour: clear inside `from` (a fraction of the radius), `alpha` of `rgb` at the edge.
  vignette: { rgb: string; alpha: number; from: number };
  // Fine noise over everything, overlaid on Dark and multiplied on Light.
  grit: { opacity: number; blend: "overlay" | "multiply" };
  // How fast the fog drifts, a share of each texture's own speed (1 when left out).
  drift?: number;
  // A bundled picture that covers the screen over the ground, under everything else (Mordor).
  picture?: PictureName;
  // A picture laid at its own size from the top edge, centred, the rest falling to the ground (Mordor's table).
  pinned?: PinnedPicture;
  // Embers the app draws and moves over the picture (Mordor); they run on the fog's clock and under its gate.
  embers?: Embers;
};

const GROUND = "#030405";

// Dark: Ringwraiths. Moonlight gone pale and sickly green, as Minas Morgul's corrupted moonlight is told ("paler indeed than the moon
// ailing in some slow eclipse"), only a shade off its old teal; and a deep red ember where the enemy is.
const moonHaze: FogTexture = { freq: [0.003, 0.004], octaves: 2, seed: 5, rgb: [102, 143, 125], gain: 1.4, bias: -0.3, tile: [1200, 900], drift: 2, bake: 0.5 };
const moonBank: FogTexture = { freq: [0.009, 0.012], octaves: 3, seed: 7, rgb: [102, 143, 125], gain: 3, bias: -1.12, tile: [900, 900], drift: 5 };
const moonCrest: FogTexture = { ...moonBank, rgb: [201, 222, 204], gain: 6, bias: -3.75, offset: [0, -3] };
const emberHaze: FogTexture = { freq: [0.003, 0.004], octaves: 2, seed: 9, rgb: [150, 38, 22], gain: 1.4, bias: -0.3, tile: [1200, 900], drift: -1.7, bake: 0.5 };
const emberBank: FogTexture = { freq: [0.008, 0.012], octaves: 3, seed: 11, rgb: [150, 38, 22], gain: 3, bias: -1.18, tile: [1000, 700], drift: -4 };
const emberCrest: FogTexture = { ...emberBank, rgb: [219, 107, 77], gain: 6, bias: -3.8, offset: [0, -3] };

const MOON = { haze: moonHaze, bank: moonBank, crest: moonCrest };
const EMBER = { haze: emberHaze, bank: emberBank, crest: emberCrest };

const darkVignette = { rgb: "3,4,5", alpha: 0.92, from: 0.45 };
const darkGrit = { opacity: 0.18, blend: "overlay" } as const;
// A band through the middle of a screen.
const MIDDLE: Ellipse = { cx: 0.5, cy: 0.52, rx: 0.95, ry: 0.32 };

export const scenes: Record<SceneName, Scene> = {
  // The hubs (Scenarios, Campaigns with nothing open) and the briefing: moonlight high on the right, a bank through the middle.
  moon: {
    ground: { kind: "solid", color: GROUND },
    fog: [...banks(MOON, 0.9, { cx: 0.7, cy: 0.25, rx: 0.65, ry: 0.55 }), ...banks(MOON, 0.4, MIDDLE)],
    vignette: darkVignette,
    grit: darkGrit,
  },
  // A hub over its scene (HeroArt draws the fog under the title itself): fog only below the picture, so none meets its foot.
  hero: {
    ground: { kind: "solid", color: GROUND },
    fog: banks(MOON, 0.5, { cx: 0.5, cy: 0.86, rx: 0.85, ry: 0.16 }),
    vignette: darkVignette,
    grit: darkGrit,
  },
  // The campaign path: moonlight high on the right, an ember low on the left where the road leads.
  path: {
    ground: { kind: "solid", color: GROUND },
    fog: [...banks(MOON, 0.9, { cx: 0.75, cy: 0.25, rx: 0.6, ry: 0.45 }), ...banks(EMBER, 0.7, { cx: 0.2, cy: 0.82, rx: 0.5, ry: 0.4 }), ...banks(MOON, 0.35, MIDDLE)],
    vignette: darkVignette,
    grit: darkGrit,
  },
  // The campaign log and a defeat: the ember high on the left, a little moon low on the right.
  ember: {
    ground: { kind: "solid", color: GROUND },
    fog: [...banks(MOON, 0.6, { cx: 0.8, cy: 0.85, rx: 0.6, ry: 0.4 }), ...banks(EMBER, 0.8, { cx: 0.3, cy: 0.28, rx: 0.6, ry: 0.5 }), ...banks(MOON, 0.35, MIDDLE)],
    vignette: darkVignette,
    grit: darkGrit,
  },
  // Decks, cards, rules, settings and every reading screen: a quiet bank in the middle.
  calm: {
    ground: { kind: "solid", color: GROUND },
    fog: banks(MOON, 0.62, { cx: 0.5, cy: 0.4, rx: 0.7, ry: 0.6 }),
    vignette: darkVignette,
    grit: darkGrit,
  },
  // A won scenario: the moon full behind the outcome word.
  victory: {
    ground: { kind: "solid", color: GROUND },
    fog: [...banks(MOON, 1, { cx: 0.5, cy: 0.3, rx: 0.8, ry: 0.5 }), ...banks(MOON, 0.35, MIDDLE)],
    vignette: darkVignette,
    grit: darkGrit,
  },
  // The table: ember over the encounter row at the top, moonlight from the fellowship's row down. No zone boxes. Its fog drifts at
  // half speed, so it never competes with the cards moving over it.
  table: {
    ground: { kind: "solid", color: GROUND },
    fog: [...banks(EMBER, 0.8, { cx: 0.45, cy: 0.05, rx: 0.75, ry: 0.55 }), ...banks(MOON, 0.8, { cx: 0.5, cy: 0.95, rx: 0.85, ry: 0.6 })],
    vignette: darkVignette,
    grit: darkGrit,
    drift: 0.5,
  },
};

// Light: Rivendell in the morning. Warm parchment, a sun's glow high on the right and its beams slanting down across the page; a pale
// rust multiplied in where the enemy is. Only the table has fog: the Dark banks' noise in a golden morning mist over the fellowship
// (on parchment deepened a step, so the mist shows) and in an umber smoke over the encounter, of a family with the engagement area's
// red haze.
const lightGround: Scene["ground"] = { kind: "radial", cx: 0.5, cy: 0.35, rx: 0.9, ry: 0.7, stops: [[0, "#F2EBDC"], [0.6, "#E4DCCB"], [1, "#CFC3A8"]] };
const lightVignette = { rgb: "90,80,64", alpha: 0.28, from: 0.52 };
const lightGrit = { opacity: 0.14, blend: "multiply" } as const;
const SUNLIGHT = [255, 246, 222] as const;
const RUST = [201, 138, 102] as const;
const GOLD = {
  haze: { ...moonHaze, rgb: [255, 238, 196] },
  bank: { ...moonBank, rgb: [255, 240, 205] },
  crest: { ...moonCrest, rgb: [255, 250, 236] },
} satisfies FogSet;
const UMBER = {
  haze: { ...emberHaze, rgb: [118, 62, 40] },
  bank: { ...emberBank, rgb: [118, 62, 40] },
  crest: { ...emberCrest, rgb: [184, 112, 80] },
} satisfies FogSet;

/** The morning light of a portrait page: the glow in the top right corner and three beams falling to about the middle. */
const morning: SceneLight = {
  sun: { cx: 0.95, cy: 0.02, r: 0.75 },
  rgb: SUNLIGHT,
  blur: 10,
  beams: [
    { points: [[0.77, 0], [0.87, 0], [0.31, 0.42], [0.16, 0.42]], opacity: 0.4 },
    { points: [[0.92, 0], [0.98, 0], [0.56, 0.38], [0.48, 0.38]], opacity: 0.32 },
    { points: [[1, 0.05], [1, 0.11], [0.69, 0.48], [0.6, 0.48]], opacity: 0.26 },
  ],
};

const lit = (extra: Partial<Scene> = {}): Scene => ({ ground: lightGround, fog: [], light: morning, vignette: lightVignette, grit: lightGrit, ...extra });

export const lightScenes: Record<SceneName, Scene> = {
  moon: lit(),
  // A hub over its scene: the art draws the light over itself (HeroArt), so the ground under it stays plain.
  hero: { ground: lightGround, fog: [], vignette: lightVignette, grit: lightGrit },
  path: lit({ wash: { cx: 0.2, cy: 0.82, rx: 0.5, ry: 0.4, rgb: RUST, alpha: 0.3 } }),
  ember: lit({ wash: { cx: 0.3, cy: 0.28, rx: 0.6, ry: 0.5, rgb: RUST, alpha: 0.32 } }),
  calm: lit(),
  victory: lit(),
  // The table, in landscape: umber smoke over the encounter row, gold mist from the fellowship's row down on deepened parchment, and
  // the beams falling the whole height into the mist. Its fog drifts at half speed, as on Dark.
  table: lit({
    light: {
      sun: { cx: 0.97, cy: 0.05, r: 0.7 },
      rgb: SUNLIGHT,
      blur: 12,
      beams: [
        { points: [[0.83, 0], [0.9, 0], [0.56, 1], [0.45, 1]], opacity: 0.42 },
        { points: [[0.95, 0], [0.99, 0], [0.72, 1], [0.66, 1]], opacity: 0.32 },
        { points: [[1, 0.15], [1, 0.33], [0.88, 1], [0.83, 1]], opacity: 0.26 },
      ],
    },
    wash: { cx: 0.5, cy: 1, rx: 0.9, ry: 0.55, rgb: [214, 196, 160], alpha: 0.5 },
    fog: [...banks(UMBER, 0.7, { cx: 0.45, cy: 0.05, rx: 0.75, ry: 0.55 }), ...banks(GOLD, 1, { cx: 0.5, cy: 0.95, rx: 0.85, ry: 0.6 })],
    drift: 0.5,
  }),
};

// Mordor: black rock under the Eye's red glow, with no fog. Each menu scene is a picture and a few embers rising from the lower half; the ember
// scene is the angry glow high on the left with more of them, the victory the fire dying under a pale light, with few. The table lays its own picture
// from the top edge, with no embers (docs/design-system-table.md, Canvas). The ground is the theme's night (palette.js), the rim falls to it.
const MORDOR_NIGHT = "#050202";
const mordorVignette = { rgb: "5,2,2", alpha: 0.6, from: 0.55 };
const mordorGrit = { opacity: 0.12, blend: "overlay" } as const;
// The Eye's fire in the palette's tones: accentHigh, accent, accentDeep and the blood (threat).
const FIRE = [[255, 197, 107], [242, 160, 58], [242, 160, 58], [184, 80, 28], [196, 42, 32]] as const;
// The share of a scene's embers far away (small, dim, slow) and near (large, blurred, quick); the rest lie in the middle.
const DEPTH = { far: 0.45, near: 0.1 } as const;
// The defeat and victory screens have body text across the whole width and no clear stretch, so no blurred near grain crosses it.
const FAR_ONLY = { far: 0.45, near: 0 } as const;
const PALE = [[255, 224, 174], [255, 197, 107], [242, 160, 58]] as const;

const mordorScene = (picture: PictureName | undefined, embers?: Embers, pinned?: PinnedPicture): Scene => ({
  ground: { kind: "solid", color: MORDOR_NIGHT },
  fog: [],
  vignette: mordorVignette,
  grit: mordorGrit,
  ...(picture ? { picture } : {}),
  ...(embers ? { embers } : {}),
  ...(pinned ? { pinned } : {}),
});

// The menu pages' embers rise over the whole width: the far and middle grains (small, dim, short crossings) cross the column the words stand in, the middle ones with less light there, and only the near
// layer (large, blurred) keeps clear of it (`clear`, src/ui/fog/embers.ts), so no blur passes behind a chip or a line of text.
const PLAIN_EMBERS: Embers = { count: 14, from: { x: [0, 1], y: [0.55, 1] }, clear: [0.05, 0.95], rise: 0.45, life: [11, 18], size: [1.1, 2.3], sway: 10, alpha: 0.85, rgb: FIRE, depth: DEPTH };

export const mordorScenes: Record<SceneName, Scene> = {
  moon: mordorScene("plain", PLAIN_EMBERS),
  hero: mordorScene("plain", PLAIN_EMBERS),
  path: mordorScene("plain", PLAIN_EMBERS),
  calm: mordorScene("plain", PLAIN_EMBERS),
  ember: mordorScene("ember", { count: 30, from: { x: [0, 0.8], y: [0.45, 1] }, rise: 0.55, life: [9, 15], size: [1.2, 2.8], sway: 12, alpha: 0.95, rgb: FIRE, depth: FAR_ONLY }),
  victory: mordorScene("victory", { count: 8, from: { x: [0.1, 0.9], y: [0.5, 1] }, rise: 0.4, life: [14, 20], size: [1.1, 2.1], sway: 8, alpha: 0.6, rgb: PALE, depth: FAR_ONLY }),
  table: mordorScene(undefined, undefined, TABLE_PICTURE),
};

export const scenesByTheme = { dark: scenes, light: lightScenes, mordor: mordorScenes } as const;

/** The grade of a playmat each theme lays: Mordor's night takes the dark one. */
export const matToneOf = { dark: "dark", light: "light", mordor: "dark" } as const satisfies Record<keyof typeof scenesByTheme, MatTone>;

// The table over a playmat: the theme's ground, seen until the picture is drawn, and its grit, with no fog, light, wash or picture of the theme's own. The dark rim stays, since it only
// takes light away; Light has none, because a darker rim would bring its ink words under their contrast.
const matScene = ({ table }: Record<SceneName, Scene>, vignette: Scene["vignette"]): Scene => ({ ground: table.ground, fog: [], vignette, grit: table.grit });
export const matScenes: Readonly<Record<keyof typeof scenesByTheme, Scene>> = {
  dark: matScene(scenes, darkVignette),
  light: matScene(lightScenes, { ...lightVignette, alpha: 0 }),
  mordor: matScene(mordorScenes, mordorVignette),
};

/**
 * What the Campaigns art draws over its own picture (HeroArt), in fractions of the art's box. Dark: a bank of fog under the title,
 * clear above it. Light: the morning glow and its beams, and a warm glow behind the title. Mordor has none: the scenario's picture falls to the ground,
 * as it does on Rivendell's `hero` scene.
 */
export const heroVeil = {
  dark: banks(MOON, 1, { cx: 0.5, cy: 0.74, rx: 1.1, ry: 0.42 }),
  light: {
    ...morning,
    blur: 9,
    beams: [
      { points: [[0.77, 0], [0.87, 0], [0.31, 0.7], [0.16, 0.7]], opacity: 0.4 },
      { points: [[0.92, 0], [0.98, 0], [0.56, 0.64], [0.48, 0.64]], opacity: 0.32 },
      { points: [[1, 0.08], [1, 0.19], [0.69, 0.85], [0.6, 0.85]], opacity: 0.26 },
    ],
  } satisfies SceneLight,
};
