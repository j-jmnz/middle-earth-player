// Embers in CSS (src/ui/fog/embers.ts; docs/design-system.md, Backdrops): each ember is one mover and the grain inside it, animated by transform and opacity, so the compositor
// moves them and no script runs per frame. The mover climbs along the ember's own path (keyframes of its own, added to the page once for each scene's embers, in an insertion effect: the same path the phone reads, as
// `translate(x, calc(var(--h) * y))`, so the page's height is a variable and a resize adds no rule) and flickers at the ember's own stops; a dot's hot body fades over its cooled one,
// a streak turns along its path and a cinder turns in depth (a 3D rotation under a perspective). They step at DRIFT_HZ as the fog does, so the page is composited that many times a
// second: a timing function applies to each interval between two keyframes, so each interval carries its own share of the steps. An ember's start in its loop is a negative delay, so
// the scene opens with them spread over their lives; the animations are paused with the fog's gate (`running`), and every ember loops from dark to dark, so a loop has no jump.
import { useInsertionEffect } from "react";
import { StyleSheet, View } from "react-native";

import { BODY, CINDER_SHAPE, COOLED, emberGlow, emberList, emberSize, FLAKE, GLOW_RIM, HEAT, STREAK, type Ember, type Embers, type Stops } from "../../../ui/fog/embers";
import { DRIFT_HZ } from "../../../ui/fog/fog";
import { emberRules, SPIN_RULE } from "./embers-keyframes";

type WebStyle = Record<string, string | number>;

// Stops of a gradient as CSS, their places in `scale` pixels.
const css = (stops: Stops, scale: number): string => stops.map(([place, color]) => `${color} ${Math.round(place * scale * 100) / 100}px`).join(", ");

/** A name for a scene's keyframes, from its numbers alone: two scenes of one name would be the same scene. */
function sceneKey(embers: Embers): string {
  let hash = 2166136261;
  for (const char of JSON.stringify(embers)) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
  return hash.toString(36);
}

const nameOf = (key: string, index: number): string => `ember-${key}-${index}`;

// The keys of the scenes whose keyframes are in the page.
const added = new Set<string>();
let sheet: CSSStyleSheet | null = null;

/** Adds a scene's keyframes to the page, once: the ember's own, in the same order as the list. */
function addRules(key: string, list: readonly Ember[]): void {
  if (typeof document === "undefined" || added.has(key)) return;
  if (!sheet) {
    const style = document.createElement("style");
    document.head.appendChild(style);
    sheet = style.sheet;
    sheet?.insertRule(SPIN_RULE);
  }
  added.add(key);
  list.forEach((ember, index) => {
    for (const rule of emberRules(ember, nameOf(key, index))) sheet?.insertRule(rule, sheet.cssRules.length);
  });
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
  const key = sceneKey(embers);
  useInsertionEffect(() => addRules(key, list), [key, list]);
  const state = running ? "running" : "paused";
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {list.map((ember, index) => {
        const name = nameOf(key, index);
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
