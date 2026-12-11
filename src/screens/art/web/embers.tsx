// Embers in CSS (src/ui/fog/embers.ts; docs/design-system.md, Backdrops): each ember is two elements, one that rises and fades and one inside it that sways,
// both animated by transform and opacity, so the compositor moves them and no script runs per frame. They step at DRIFT_HZ as the fog does, so the page is
// composited that many times a second. An ember's start in its loop is a negative delay, so the scene opens with them spread over their lives; the animations
// are paused with the fog's gate (`running`), and every ember loops from nothing to nothing, so a loop has no jump.
import { StyleSheet, View } from "react-native";

import { emberLight, emberList, type Ember, type Embers } from "../../../ui/fog/embers";
import { DRIFT_HZ } from "../../../ui/fog/fog";

type WebStyle = Record<string, string | number>;

// A dot's glow reaches this many times its size (embers.native.tsx).
const GLOW = 3;

// The light of an ember over its life, as keyframes of its own `--a` (the brightest it gets).
const LIGHT_STOPS = [0, 0.06, 0.12, 0.2, 0.35, 0.45, 0.55, 0.65, 0.75, 0.9, 1] as const;

let installed = false;

/** The two keyframes rules every ember shares, added to the page once: the rise (and its light) by `--dy`, and the sway by `--sway`. */
function installKeyframes(): void {
  if (installed || typeof document === "undefined") return;
  installed = true;
  const light = LIGHT_STOPS.map((u) => `${Math.round(u * 100)}% { opacity: calc(var(--a) * ${emberLight(u).toFixed(3)}); }`).join(" ");
  const style = document.createElement("style");
  style.textContent =
    `@keyframes ember-rise { 0% { transform: translateY(0px); } 100% { transform: translateY(var(--dy)); } ${light} } ` +
    `@keyframes ember-sway { 0% { transform: translateX(0px); } 25% { transform: translateX(var(--sway)); } 50% { transform: translateX(0px); } 75% { transform: translateX(calc(var(--sway) * -1)); } 100% { transform: translateX(0px); } }`;
  document.head.appendChild(style);
}

function emberStyles(ember: Ember, height: number, running: boolean): { rise: WebStyle; sway: WebStyle; dot: WebStyle } {
  const r = Math.round(ember.size * GLOW * 10) / 10;
  const rgb = ember.rgb.join(",");
  const state = running ? "running" : "paused";
  // A step is a whole count of the page's DRIFT_HZ frames; the sway's four stretches each take a quarter of its loop.
  const riseSteps = Math.max(1, Math.round(ember.life * DRIFT_HZ));
  const period = ember.life / ember.turns;
  const swaySteps = Math.max(1, Math.round((period / 4) * DRIFT_HZ));
  return {
    rise: {
      position: "absolute",
      left: `${ember.x * 100}%`,
      top: `${ember.y * 100}%`,
      width: 0,
      height: 0,
      "--a": ember.alpha,
      "--dy": `${-Math.round(ember.rise * height)}px`,
      opacity: 0,
      willChange: "transform, opacity",
      animationName: "ember-rise",
      animationDuration: `${ember.life}s`,
      animationTimingFunction: `steps(${riseSteps}, end)`,
      animationIterationCount: "infinite",
      animationDelay: `${-ember.offset}s`,
      animationPlayState: state,
    },
    sway: {
      position: "absolute",
      left: 0,
      top: 0,
      width: 0,
      height: 0,
      "--sway": `${Math.round(ember.sway * 10) / 10}px`,
      willChange: "transform",
      animationName: "ember-sway",
      animationDuration: `${period}s`,
      animationTimingFunction: `steps(${swaySteps}, end)`,
      animationIterationCount: "infinite",
      animationDelay: `${-(ember.phase * period + ember.offset)}s`,
      animationPlayState: state,
    },
    dot: {
      position: "absolute",
      left: -r,
      top: -r,
      width: r * 2,
      height: r * 2,
      borderRadius: r,
      backgroundImage: `radial-gradient(circle, rgba(${rgb},1) 0%, rgba(${rgb},0.45) ${Math.round(100 / GLOW)}%, rgba(${rgb},0) 100%)`,
    },
  };
}

/** A scene's embers over its picture: one rising layer for each ember, which takes no touches. */
export function EmberField({ embers, height, running }: { embers: Embers; height: number; running: boolean }) {
  installKeyframes();
  const list = emberList(embers);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {list.map((ember, index) => {
        const styles = emberStyles(ember, height, running);
        return (
          <View key={index} style={styles.rise as object}>
            <View style={styles.sway as object}>
              <View style={styles.dot as object} />
            </View>
          </View>
        );
      })}
    </View>
  );
}
