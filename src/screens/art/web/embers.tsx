// Embers in CSS (src/ui/fog/embers.ts; docs/design-system.md, Backdrops): each ember is one mover and the grain inside it, animated by transform and opacity, so the compositor
// moves them and no script runs per frame. The mover climbs along the ember's own path (keyframes of its own, added to the page once for each ember: the same path the phone reads, as
// `translate(x, calc(var(--h) * y))`, so the page's height is a variable and a resize adds no rule) and flickers at the ember's own stops; a dot's hot body fades over its cooled one,
// a streak turns along its path and a cinder turns in depth (a 3D rotation under a perspective). They step at DRIFT_HZ as the fog does, so the page is composited that many times a
// second: a timing function applies to each interval between two keyframes, so each interval carries its own share of the steps. An ember's start in its loop is a negative delay, so
// the scene opens with them spread over their lives; the animations are paused with the fog's gate (`running`), and every ember loops from dark to dark, so a loop has no jump.
import { StyleSheet, View } from "react-native";

import { BODY, CINDER_SHAPE, COOLED, emberGlow, emberList, emberSize, FLAKE, GLOW_RIM, HEAT, STREAK, type Ember, type Embers } from "../../../ui/fog/embers";
import { DRIFT_HZ } from "../../../ui/fog/fog";

type WebStyle = Record<string, string | number>;
type Stops = readonly (readonly [number, string])[];

// A streak's turn along its path is a fixed angle in the keyframes, which hold no height: it is worked out for a screen this tall.
const REFERENCE_HEIGHT = 700;

const percent = (at: number): string => `${Math.round(at * 10000) / 100}%`;
// Stops of a gradient as CSS, their places in `scale` pixels.
const css = (stops: Stops, scale: number): string => stops.map(([place, color]) => `${color} ${Math.round(place * scale * 100) / 100}px`).join(", ");

// A keyframe of `rows` at `at`, with the steps its interval to the next one takes of an ember of `life` seconds: whole counts of the page's DRIFT_HZ frames.
const frame = (at: number, next: number, life: number, body: string): string => `${percent(at)} { ${body} animation-timing-function: steps(${Math.max(1, Math.round((next - at) * life * DRIFT_HZ))}, end); }`;

/** The keyframes of one ember: its climb (`move`), its flicker and its cooling. */
function rules(ember: Ember, name: string): string[] {
  const { path, flicker, life } = ember;
  const move = [];
  for (let at = 0; at < path.length; at += 3) {
    const next = path[at + 3] ?? 1;
    const turn = ember.form === "streak" ? ` rotate(${Math.atan2(((path[at + 5] ?? 0) - (path[at + 2] ?? 0)) * REFERENCE_HEIGHT, (path[at + 4] ?? 0) - (path[at + 1] ?? 0)) + Math.PI / 2}rad)` : "";
    move.push(frame(path[at] ?? 0, next, life, `transform: translate(${Math.round((path[at + 1] ?? 0) * 100) / 100}px, calc(var(--h) * ${Math.round((path[at + 2] ?? 0) * 10000) / 10000}))${turn};`));
  }
  const light = [];
  for (let at = 0; at < flicker.length; at += 2) light.push(frame(flicker[at] ?? 0, flicker[at + 2] ?? 1, life, `opacity: calc(var(--a) * ${Math.round((flicker[at + 1] ?? 0) * 100) / 100});`));
  const cool = [frame(0, ember.cool, life, "opacity: 1;"), frame(ember.cool, 1, life, "opacity: 1;"), `100% { opacity: 0; }`];
  return [`@keyframes ${name}-move { ${move.join(" ")} }`, `@keyframes ${name}-light { ${light.join(" ")} }`, `@keyframes ${name}-cool { ${cool.join(" ")} }`];
}

const named = new WeakMap<Ember, string>();
let sheet: CSSStyleSheet | null = null;

/** The name an ember's keyframes go by: they are added to the page the first time the ember is drawn, once. */
function keyframesOf(ember: Ember): string {
  const known = named.get(ember);
  if (known) return known;
  if (typeof document === "undefined") return "ember-none";
  if (!sheet) {
    const style = document.createElement("style");
    document.head.appendChild(style);
    sheet = style.sheet;
    sheet?.insertRule(`@keyframes ember-spin { 0% { transform: perspective(60px) rotateX(0deg) rotateY(0deg) rotate(0deg); } 100% { transform: perspective(60px) rotateX(calc(360deg * var(--f))) rotateY(calc(540deg * var(--f))) rotate(calc(160deg * var(--f))); } }`);
  }
  const name = `ember-${(sheet?.cssRules.length ?? 0)}`;
  for (const rule of rules(ember, name)) sheet?.insertRule(rule, sheet.cssRules.length);
  named.set(ember, name);
  return name;
}

function animation(name: string, seconds: number, delay: number, state: string): WebStyle {
  return { animationName: name, animationDuration: `${seconds}s`, animationTimingFunction: "linear", animationIterationCount: "infinite", animationDelay: `${-delay}s`, animationPlayState: state };
}

/** The mover: at the ember's start, 0 × 0, so its children are placed about its point; it moves, and its light flickers. */
function moverStyle(ember: Ember, name: string, height: number, state: string): WebStyle {
  const both = animation(`${name}-move, ${name}-light`, ember.life, ember.offset, state);
  return {
    position: "absolute",
    left: `${ember.x * 100}%`,
    top: `${ember.y * 100}%`,
    width: 0,
    height: 0,
    "--a": String(ember.alpha),
    "--h": `${Math.round(height)}px`,
    willChange: "transform, opacity",
    ...(ember.blur > 0 ? { filter: `blur(${ember.blur}px)` } : {}),
    ...both,
  };
}

const centred = (radius: number): WebStyle => ({ position: "absolute", left: -radius, top: -radius, width: radius * 2, height: radius * 2, borderRadius: radius });

// The grain's own elements, each as a style: a dot is its cooled body and glow, then its hot body over it.
function dotStyles(ember: Ember, name: string, state: string): WebStyle[] {
  const { glow } = emberSize(ember);
  const cooled = `${css(COOLED, glow)}, ${emberGlow(ember, GLOW_RIM)} ${Math.round(BODY * glow * 100) / 100}px, ${emberGlow(ember, 0)} ${Math.round(glow * 100) / 100}px`;
  return [
    { ...centred(glow), backgroundImage: `radial-gradient(circle ${glow}px at 50% 50%, ${cooled})` },
    { ...centred(glow), backgroundImage: `radial-gradient(circle ${glow}px at ${50 - 8 * BODY}% ${50 - 12 * BODY}%, ${css(HEAT, glow)})`, opacity: 0, ...animation(`${name}-cool`, ember.life, ember.offset, state) },
  ];
}

function streakStyles(ember: Ember): WebStyle[] {
  const { width, length } = emberSize(ember);
  const reach = length * 0.55;
  return [
    { ...centred(reach), backgroundImage: `radial-gradient(circle closest-side, ${emberGlow(ember, GLOW_RIM)} 0%, ${emberGlow(ember, 0)} 100%)` },
    { position: "absolute", left: -width / 2, top: -length / 2, width, height: length, borderRadius: width, backgroundImage: `linear-gradient(180deg, ${STREAK.map(([place, color]) => `${color} ${place * 100}%`).join(", ")})` },
  ];
}

function cinderStyles(ember: Ember, state: string): WebStyle[] {
  const { glow, flake } = emberSize(ember);
  const polygon = CINDER_SHAPE.map(([x, y]) => `${(x + 1) * 50}% ${(y + 1) * 50}%`).join(", ");
  return [
    { ...centred(glow), backgroundImage: `radial-gradient(circle closest-side, ${emberGlow(ember, GLOW_RIM)} 0%, ${emberGlow(ember, 0)} 100%)` },
    {
      position: "absolute",
      left: -flake,
      top: -flake,
      width: flake * 2,
      height: flake * 2,
      clipPath: `polygon(${polygon})`,
      backgroundImage: `linear-gradient(135deg, ${FLAKE.map(([place, color]) => `${color} ${place * 100}%`).join(", ")})`,
      "--f": String(ember.flip),
      ...animation("ember-spin", ember.spin, ember.tilt * ember.spin, state),
      animationTimingFunction: `steps(${Math.max(1, Math.round(ember.spin * DRIFT_HZ))}, end)`,
    },
  ];
}

function grainStyles(ember: Ember, name: string, state: string): WebStyle[] {
  if (ember.form === "streak") return streakStyles(ember);
  if (ember.form === "cinder") return cinderStyles(ember, state);
  return dotStyles(ember, name, state);
}

/** A scene's embers over its picture: one mover for each ember, which takes no touches. */
export function EmberField({ embers, height, running }: { embers: Embers; height: number; running: boolean }) {
  const list = emberList(embers);
  const state = running ? "running" : "paused";
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {list.map((ember, index) => {
        const name = keyframesOf(ember);
        return (
          <View key={index} style={moverStyle(ember, name, height, state) as object}>
            {grainStyles(ember, name, state).map((style, at) => (
              <View key={at} style={style as object} />
            ))}
          </View>
        );
      })}
    </View>
  );
}
