/**
 * Embers as data (docs/design-system.md, Backdrops): the glowing grains Mordor's backdrop draws over its picture and moves. The phone's
 * canvas (embers.native.tsx) and the web's CSS (src/screens/art/web/embers.tsx) draw the same list, so a scene says how many, where they
 * start and how fast they rise, and the pictures stay still. An ember is born in a band of the screen and climbs `rise` of the screen's
 * height over its `life` along a path of its own: uneven steps, sudden gusts sideways and now and then a downdraft. It is white-hot at
 * the core, orange in the body and red at the rim, flickers at uneven stops, cools to red in the second half of its life and goes out, so
 * it is dark at both ends of its loop and the loop has no jump. Every number an ember has is a function of its seed (`emberList`) and the
 * clock, so a draw and a redraw agree. The phone and the browser read the same path, light, cooling and cinder turns (`SPIN`); they differ only in
 * how a cinder's turn in depth is drawn (a scale on the phone, a perspective in CSS) and in the height a streak's heading is worked out for
 * (the phone's real one, the browser's `REFERENCE_HEIGHT`, because its keyframes hold no height).
 */

/** How many times its body an ember's glow reaches: the drawn circle's radius is `size` times this, and the body is `BODY` of it. */
export const GLOW = 3;
export const BODY = 0.5;

/** The light of an ember's body, the hot one over the cooled one, as (place from 0 at the middle to 1 at the glow's edge, colour) stops. */
export type Stops = readonly (readonly [number, string])[];
export const HEAT: Stops = [
  [0, "#FFFBEA"],
  [0.09, "#FFE19A"],
  [0.19, "#FFB24A"],
  [0.31, "#E5621E"],
  [0.425, "rgba(160,30,8,0.55)"],
  [BODY, "rgba(120,10,4,0)"],
];
export const COOLED: Stops = [
  [0, "#FF8A3A"],
  [0.175, "#D2421A"],
  [0.35, "#8A1A08"],
];
/** How much of the glow's colour shows at the body's rim, then none at its edge. */
export const GLOW_RIM = 0.32;
// A glow is the scene's tone pulled halfway to fire orange, so a pale tone still glows warm and not grey on the dark.
const FIRE_GLOW = [255, 110, 30] as const;

/** An ember's glow colour at `alpha`, as a CSS colour. */
export function emberGlow(ember: Ember, alpha: number): string {
  const [r, g, b] = ember.rgb;
  return `rgba(${Math.round((r + FIRE_GLOW[0]) / 2)},${Math.round((g + FIRE_GLOW[1]) / 2)},${Math.round((b + FIRE_GLOW[2]) / 2)},${alpha})`;
}
/** A streak's colours from its head to its tail, and a cinder's from its hot side to its cooled side: (place, colour). */
export const STREAK: Stops = [[0, "#FFFADC"], [0.25, "#FFC56B"], [0.6, "rgba(229,98,30,0.75)"], [1, "rgba(140,20,6,0)"]];
export const FLAKE: Stops = [[0, "#FFD27A"], [0.3, "#F07A28"], [0.7, "#8E1C0A"], [1, "#3A0804"]];
/** A cinder's outline, as points on a flake of radius 1 about its middle. */
export const CINDER_SHAPE: readonly (readonly [number, number])[] = [[-1, -0.2], [-0.3, -0.8], [0.7, -0.6], [1, 0.1], [0.4, 0.8], [-0.6, 0.6]];

export type Layer = "far" | "mid" | "near";
export type Form = "dot" | "streak" | "cinder";

/** What a layer does to an ember: its size, its brightness, how long it lives, how far it climbs, how wide its gusts are and its blur in points. */
export const LAYERS: Record<Layer, { size: number; alpha: number; life: number; rise: number; gust: number; blur: number }> = {
  far: { size: 0.45, alpha: 0.55, life: 1.5, rise: 0.6, gust: 0.55, blur: 0 },
  mid: { size: 1, alpha: 1, life: 1, rise: 1, gust: 1, blur: 0 },
  near: { size: 2.3, alpha: 0.7, life: 0.6, rise: 1.45, gust: 2.1, blur: 3 },
};

/** A scene's embers. Coordinates are fractions of the screen (x of width, y of height); `rise` is the height an ember climbs in one life. */
export type Embers = {
  count: number;
  // Where an ember starts: x and y ranges.
  from: { x: readonly [number, number]; y: readonly [number, number] };
  // The stretch of the x range the page's words stand in. The near layer (large, blurred) keeps clear of it: its embers start on either side of it, none inside, and no
  // gust carries one into it. The far and middle layers (small, short crossings) spread over the whole band, and a middle one that starts in the column has less light (`COLUMN_LIGHT`).
  clear?: readonly [number, number];
  rise: number;
  // Seconds an ember lives, the shortest and the longest.
  life: readonly [number, number];
  // Points across, the smallest and the largest.
  size: readonly [number, number];
  // Points a gust throws it to a side.
  sway: number;
  // The brightest an ember gets.
  alpha: number;
  // The glow's colour: each ember takes one of these, in turn.
  rgb: readonly (readonly [number, number, number])[];
  // The share of the embers that lie far and near (the rest lie in the middle); without it they are all in the middle.
  depth?: { far: number; near: number };
};

/** One ember of a scene: its own start, life, path and look, fixed for the scene (`emberList`). `offset` is how far into its life it is at time 0, in seconds. */
export type Ember = {
  x: number;
  y: number;
  rise: number;
  life: number;
  offset: number;
  size: number;
  alpha: number;
  rgb: readonly [number, number, number];
  layer: Layer;
  form: Form;
  // Its climb as (place in its life, x in points from where it started, y in heights of the screen from there; up is negative) triples.
  path: readonly number[];
  // Its light as (place in its life, share of its brightest) pairs; it is dark at both ends.
  flicker: readonly number[];
  // Where in its life the hot body starts to cool; it is all cooled at the end.
  cool: number;
  // Blur in points.
  blur: number;
  // A streak's length in bodies; a cinder's turn: seconds a turn takes, its direction (1 or -1) and where in the turn it starts (0 to 1).
  stretch: number;
  spin: number;
  flip: number;
  tilt: number;
};

// A small seeded generator (mulberry32), so a scene's embers are the same on every draw and on both platforms.
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The x of the ember at `at` (0 to 1) along the band: spread over the band, or, for a near one, over the two stretches either side of its `clear` one. */
function xAt(embers: Embers, at: number, near: boolean): number {
  const [from, to] = embers.from.x;
  const clear = near ? embers.clear : undefined;
  if (!clear) return from + (to - from) * at;
  const left = Math.max(0, clear[0] - from);
  const right = Math.max(0, to - clear[1]);
  const along = at * (left + right);
  return along < left ? from + along : clear[1] + (along - left);
}

const between = (range: readonly [number, number], at: number): number => range[0] + (range[1] - range[0]) * at;

// The share of its light a middle ember keeps when it starts in the column the words stand in, so a grain behind a line of text does not break its contrast.
const COLUMN_LIGHT = 0.6;

// The narrowest screen a clear stretch is kept clear on, in points: a gust is held to the side of it its ember started on.
const NARROWEST = 320;

/**
 * An ember's climb: nine to fourteen steps of uneven length and time, each a sudden gust sideways (a quarter of them 2.6 times as wide) and a lift of its
 * own (a quarter 1.8 times as high), with a downdraft after one in five; the lifts are scaled so the climb ends exactly `rise` up. `hold` bounds the x.
 */
function climb(next: () => number, rise: number, gust: number, hold: readonly [number, number]): number[] {
  const steps = 9 + Math.floor(next() * 6);
  const times: number[] = [];
  const xs: number[] = [];
  const ups: number[] = [];
  const downs: number[] = [];
  let at = 0;
  let x = 0;
  for (let step = 0; step < steps; step++) {
    at += 0.4 + next() * 1.2;
    const jerk = next() < 0.25;
    x = Math.min(hold[1], Math.max(hold[0], x + (next() * 2 - 1) * gust * (jerk ? 2.6 : 0.7)));
    ups.push((0.2 + next() * 1.7) * (jerk ? 1.8 : 1));
    downs.push(next() < 0.18 ? 0.006 + next() * 0.014 : 0);
    times.push(at);
    xs.push(x);
  }
  const lift = (rise + downs.reduce((sum, down) => sum + down, 0)) / ups.reduce((sum, up) => sum + up, 0);
  const path = [0, 0, 0];
  let y = 0;
  for (let step = 0; step < steps; step++) {
    y += downs[step]! - (ups[step]! * lift);
    path.push((times[step] ?? 0) / at, xs[step] ?? 0, step === steps - 1 ? -rise : y);
  }
  return path;
}

/** An ember's light: dark, then uneven stops of `floor` to 1 every 3 to 11 percent of its life, a last low one and dark again. */
function flickers(next: () => number, floor: number): number[] {
  const out = [0, 0];
  for (let at = 0.04; at < 0.92; at += 0.03 + next() * 0.08) out.push(at, floor + next() * (1 - floor));
  out.push(0.96, 0.2 + next() * 0.3, 1, 0);
  return out;
}

// A round grain of the middle layer dips less than the rest, so it does not blink like a firefly.
const DOT_FLOOR = 0.6;
const FLOOR = 0.35;

const lists = new WeakMap<Embers, Ember[]>();

/** The embers of a scene, in order: each spread over the band, with a layer, a form, a life, a path and a point in its loop of its own. */
export function emberList(embers: Embers): Ember[] {
  const known = lists.get(embers);
  if (known) return known;
  const next = seeded(embers.count * 7919 + Math.round(embers.rise * 1000));
  const depth = embers.depth;
  const list = Array.from({ length: embers.count }, (_, index): Ember => {
    const roll = next();
    const layer: Layer = depth && roll < depth.far ? "far" : depth && roll < depth.far + depth.near ? "near" : "mid";
    const by = LAYERS[layer];
    const life = between(embers.life, next()) * by.life;
    const x = xAt(embers, (index + next()) / embers.count, layer === "near");
    // A near ember's gust stays on its own side of the clear stretch.
    const clear = layer === "near" ? embers.clear : undefined;
    const inColumn = layer === "mid" && embers.clear !== undefined && x > embers.clear[0] && x < embers.clear[1];
    const hold: readonly [number, number] = !clear ? [-Infinity, Infinity] : x <= clear[0] ? [-Infinity, (clear[0] - x) * NARROWEST] : [(clear[1] - x) * NARROWEST, Infinity];
    const rise = embers.rise * by.rise;
    const path = climb(next, rise, embers.sway * 1.6 * by.gust, hold);
    const streak = layer !== "far" && next() < 0.35;
    const cinder = !streak && layer === "mid" && next() < 0.3;
    return {
      x,
      y: between(embers.from.y, next()),
      rise,
      life,
      offset: next() * life,
      size: between(embers.size, next()) * by.size,
      alpha: embers.alpha * by.alpha * (0.55 + next() * 0.45) * (inColumn ? COLUMN_LIGHT : 1),
      rgb: embers.rgb[index % embers.rgb.length] ?? [255, 255, 255],
      layer,
      form: streak ? "streak" : cinder ? "cinder" : "dot",
      path,
      flicker: flickers(next, !streak && !cinder && layer === "mid" ? DOT_FLOOR : FLOOR),
      cool: 0.35 + next() * 0.3,
      blur: by.blur,
      stretch: 3.5 + next() * 2.5,
      spin: 1.2 + next() * 1.8,
      flip: next() < 0.5 ? -1 : 1,
      tilt: next(),
    };
  });
  lists.set(embers, list);
  return list;
}

/** The drawn sizes of an ember, in points: the circle's radius, the body's, a streak's width and length, and a cinder's radius. */
export function emberSize(ember: Ember): { glow: number; body: number; width: number; length: number; flake: number } {
  const glow = ember.size * GLOW;
  const body = glow * BODY;
  return { glow, body, width: Math.max(1.2, body * 0.55), length: body * ember.stretch, flake: body * 1.3 };
}

/** Where in its life an ember is at `seconds` of the clock, from 0 to 1 (a negative clock is a place in its life too). */
export function emberU(ember: Ember, seconds: number): number {
  "worklet";
  return (((seconds + ember.offset) / ember.life) % 1 + 1) % 1;
}

// The index of the path's step that holds `u` (the stride is 3 for the climb and 2 for the light).
function stepOf(table: readonly number[], stride: number, u: number): number {
  "worklet";
  let at = 0;
  while (at + stride < table.length - stride && (table[at + stride] ?? 1) <= u) at += stride;
  return at;
}

// A column of a table at `u`, by linear steps between its rows.
function columnAt(table: readonly number[], stride: number, column: number, u: number): number {
  "worklet";
  const at = stepOf(table, stride, u);
  const from = table[at] ?? 0;
  const span = (table[at + stride] ?? 1) - from;
  const k = span > 0 ? Math.min(1, Math.max(0, (u - from) / span)) : 0;
  const a = table[at + column] ?? 0;
  return a + ((table[at + stride + column] ?? a) - a) * k;
}

/** How far right of where it started an ember is at `u`, in points. */
export function emberDx(ember: Ember, u: number): number {
  "worklet";
  return columnAt(ember.path, 3, 1, u);
}

/** How far below where it started an ember is at `u`, in heights of the screen (it climbs, so it is negative). */
export function emberDy(ember: Ember, u: number): number {
  "worklet";
  return columnAt(ember.path, 3, 2, u);
}

/** The way a streak points along the step that starts at `row` of `path` (rows are triples; the last row takes the step before it), in radians, for a screen `height` tall. */
export function pathHeading(path: readonly number[], row: number, height: number): number {
  "worklet";
  const at = Math.max(0, Math.min(row * 3, path.length - 6));
  const dx = (path[at + 4] ?? 0) - (path[at + 1] ?? 0);
  const dy = ((path[at + 5] ?? 0) - (path[at + 2] ?? 0)) * height;
  return Math.atan2(dy, dx) + Math.PI / 2;
}

/** The way a streak points at `u`, in radians: along its path's step. */
export function emberHeading(ember: Ember, u: number, height: number): number {
  "worklet";
  return pathHeading(ember.path, stepOf(ember.path, 3, u) / 3, height);
}

/** How lit an ember is at `u`, from 0 to 1 of its `alpha`: dark at both ends, flickering between. */
export function emberLight(ember: Ember, u: number): number {
  "worklet";
  return columnAt(ember.flicker, 2, 1, u);
}

/** How much of an ember's body is still hot at `u`: all of it until `cool`, then falling to none at the end. */
export function emberHot(ember: Ember, u: number): number {
  "worklet";
  return u <= ember.cool ? 1 : Math.max(0, 1 - (u - ember.cool) / (1 - ember.cool));
}

/** How many turns a cinder makes about each axis in one `spin`, times its direction: the rotateX, rotateY and rotate of the browser's keyframe, and what the phone's scales and angle follow. */
export const SPIN = { x: 1, y: 1.5, z: 4 / 9 };

/** A cinder's turn about its two axes and the plane at `seconds`: how wide and how tall it shows (negative is its other side) and its angle in radians. */
export function cinderWidth(ember: Ember, seconds: number): number {
  "worklet";
  return Math.cos(2 * Math.PI * SPIN.y * ember.flip * (seconds / ember.spin + ember.tilt));
}
export function cinderHeight(ember: Ember, seconds: number): number {
  "worklet";
  return Math.cos(2 * Math.PI * SPIN.x * ember.flip * (seconds / ember.spin + ember.tilt));
}
export function cinderAngle(ember: Ember, seconds: number): number {
  "worklet";
  return 2 * Math.PI * SPIN.z * ember.flip * (seconds / ember.spin + ember.tilt);
}
