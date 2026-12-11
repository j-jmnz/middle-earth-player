// The browser's keyframes for an ember, as strings (src/screens/art/web/embers.tsx adds them to the page): pure, so a test reads them against the phone's functions.
import { pathHeading, SPIN, type Ember } from "../../../ui/fog/embers";
import { DRIFT_HZ } from "../../../ui/fog/fog";

// A streak's turn along its path is a fixed angle in the keyframes, which hold no height: it is worked out for a screen this tall.
export const REFERENCE_HEIGHT = 700;

const percent = (at: number): string => `${Math.round(at * 10000) / 100}%`;

// A keyframe of `rows` at `at`, with the steps its interval to the next one takes of an ember of `life` seconds: whole counts of the page's DRIFT_HZ frames.
const frame = (at: number, next: number, life: number, body: string): string => `${percent(at)} { ${body} animation-timing-function: steps(${Math.max(1, Math.round((next - at) * life * DRIFT_HZ))}, end); }`;

/** The stops of an ember's climb: where in its life (0 to 1), how far right in points and down in heights of the screen, and a streak's turn in radians (null for the others). */
export function moveKeys(ember: Ember): { at: number; x: number; y: number; turn: number | null }[] {
  const { path } = ember;
  const keys = [];
  for (let row = 0; row < path.length / 3; row++) {
    keys.push({ at: path[3 * row] ?? 0, x: path[3 * row + 1] ?? 0, y: path[3 * row + 2] ?? 0, turn: ember.form === "streak" ? pathHeading(path, row, REFERENCE_HEIGHT) : null });
  }
  return keys;
}

/** The keyframes of one ember: its climb (`move`), its flicker and its cooling. */
export function emberRules(ember: Ember, name: string): string[] {
  const { flicker, life } = ember;
  const keys = moveKeys(ember);
  const move = keys.map((key, row) => {
    const turn = key.turn === null ? "" : ` rotate(${key.turn}rad)`;
    return frame(key.at, keys[row + 1]?.at ?? 1, life, `transform: translate(${Math.round(key.x * 100) / 100}px, calc(var(--h) * ${Math.round(key.y * 10000) / 10000}))${turn};`);
  });
  const light = [];
  for (let at = 0; at < flicker.length; at += 2) light.push(frame(flicker[at] ?? 0, flicker[at + 2] ?? 1, life, `opacity: calc(var(--a) * ${Math.round((flicker[at + 1] ?? 0) * 100) / 100});`));
  const cool = [frame(0, ember.cool, life, "opacity: 1;"), frame(ember.cool, 1, life, "opacity: 1;"), `100% { opacity: 0; }`];
  return [`@keyframes ${name}-move { ${move.join(" ")} }`, `@keyframes ${name}-light { ${light.join(" ")} }`, `@keyframes ${name}-cool { ${cool.join(" ")} }`];
}

// A cinder's turn in depth: the same turns about each axis as the phone's scales (`SPIN`), as one keyframe all cinders share.
export const SPIN_RULE = `@keyframes ember-spin { 0% { transform: perspective(60px) rotateX(0deg) rotateY(0deg) rotate(0deg); } 100% { transform: perspective(60px) rotateX(calc(${360 * SPIN.x}deg * var(--f))) rotateY(calc(${360 * SPIN.y}deg * var(--f))) rotate(calc(${Math.round(360 * SPIN.z * 100) / 100}deg * var(--f))); } }`;

