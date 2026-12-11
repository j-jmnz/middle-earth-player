/**
 * Embers as data (docs/design-system.md, Backdrops): the small warm points Mordor's backdrop draws over its picture and moves. The phone's
 * canvas (embers.native.tsx) and the web's CSS (src/screens/art/web/embers.tsx) draw the same list, so a scene says how many, where they
 * start and how fast they rise, and the pictures stay still. An ember is born in a band of the screen, rises `rise` of the screen's height
 * over its `life`, sways a little as it goes and fades in and out, so it is clear at both ends of its loop and the loop has no jump.
 */

/** How many times its size an ember's glow reaches (the phone's dot and the web's element draw the same). */
export const GLOW = 3;

/** A scene's embers. Coordinates are fractions of the screen (x of width, y of height); `rise` is the height an ember climbs in one life. */
export type Embers = {
  count: number;
  // Where an ember starts: x and y ranges.
  from: { x: readonly [number, number]; y: readonly [number, number] };
  // A stretch of the x range kept clear (the column a page's words stand in): the embers start on either side of it, none inside.
  clear?: readonly [number, number];
  rise: number;
  // Seconds an ember lives, the shortest and the longest.
  life: readonly [number, number];
  // Points across, the smallest and the largest.
  size: readonly [number, number];
  // Points it sways to each side.
  sway: number;
  // The brightest an ember gets.
  alpha: number;
  // Each ember takes one of these, in turn.
  rgb: readonly (readonly [number, number, number])[];
};

/** One ember of a scene: its own start, life and look, fixed for the scene (`emberList`). `offset` is how far into its life it is at time 0, in seconds. */
export type Ember = {
  x: number;
  y: number;
  rise: number;
  life: number;
  offset: number;
  size: number;
  sway: number;
  // Sway loops in a life: one or two whole ones.
  turns: number;
  // Where the sway starts, as a fraction of its loop.
  phase: number;
  alpha: number;
  rgb: readonly [number, number, number];
};

/** The part of its life an ember takes to fade in, and where it starts to fade out. A worklet reads them as the constants they are, so a web animation holds the same numbers (web/embers.tsx). */
export const FADE_IN = 0.12;
export const FADE_OUT = 0.35;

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

/** The x of the ember at `at` (0 to 1) along the band: spread over the band, or over the two stretches either side of its `clear` one. */
function xAt(embers: Embers, at: number): number {
  const [from, to] = embers.from.x;
  const clear = embers.clear;
  if (!clear) return from + (to - from) * at;
  const left = Math.max(0, clear[0] - from);
  const right = Math.max(0, to - clear[1]);
  const along = at * (left + right);
  return along < left ? from + along : clear[1] + (along - left);
}

const between = (range: readonly [number, number], at: number): number => range[0] + (range[1] - range[0]) * at;

/** The embers of a scene, in order: each spread over the band, with a life, a size and a point in its loop of its own. */
export function emberList(embers: Embers): Ember[] {
  const next = seeded(embers.count * 7919 + Math.round(embers.rise * 1000));
  return Array.from({ length: embers.count }, (_, index) => {
    const life = between(embers.life, next());
    // The first embers are spread over the band so none begins in the same place or moment as the next.
    return {
      x: xAt(embers, (index + next()) / embers.count),
      y: between(embers.from.y, next()),
      rise: embers.rise,
      life,
      offset: next() * life,
      size: between(embers.size, next()),
      sway: embers.sway * (0.5 + next() * 0.5),
      turns: next() < 0.5 ? 1 : 2,
      phase: next(),
      alpha: embers.alpha * (0.55 + next() * 0.45),
      rgb: embers.rgb[index % embers.rgb.length] ?? [255, 255, 255],
    };
  });
}

function smooth(from: number, to: number, at: number): number {
  "worklet";
  const k = Math.min(1, Math.max(0, (at - from) / (to - from)));
  return k * k * (3 - 2 * k);
}

/** How lit an ember is at `u`, its place in its life from 0 to 1: gone at both ends, full after it has faded in, fading out on the way up. */
export function emberLight(u: number): number {
  "worklet";
  return smooth(0, FADE_IN, u) * (1 - smooth(FADE_OUT, 1, u));
}

/** Where an ember is at `seconds` of the clock, in points of a `width` × `height` screen: its position, its light (0 to its `alpha`) and its place in its life. */
export function emberAt(ember: Ember, seconds: number, width: number, height: number): { x: number; y: number; alpha: number; u: number } {
  "worklet";
  const u = (((seconds + ember.offset) / ember.life) % 1 + 1) % 1;
  return {
    x: ember.x * width + ember.sway * Math.sin(2 * Math.PI * (u * ember.turns + ember.phase)),
    y: ember.y * height - u * ember.rise * height,
    alpha: ember.alpha * emberLight(u),
    u,
  };
}
