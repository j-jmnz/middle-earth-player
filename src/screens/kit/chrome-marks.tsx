// The chrome's marks and status (docs/design-system.md, Components): chevrons, the Ring, the gear, tags, the journey track and the
// progress bar, the sphere mark. Views and text only; re-exported by chrome.tsx.
import type { ReactNode } from "react";
import { View } from "react-native";

import { usePalette } from "./palette-hook";
import { useTheme } from "../../ui/theme";
import { GameIcon } from "../../ui/game-icon";
import { SPHERE_TINT } from "../../ui/icon-map";
import { accentSurface } from "../../ui/surfaces";
import { useTableTokens } from "../../ui/use-table-tokens";
import { useUiScale } from "../../ui/ui-scale";
import { withAlphaHex } from "../../ui/tokens";
import { palettes, type Palette } from "./palette.js";
import type { MarkedSphere } from "./sphere-mark";
import { Text } from "../../ui/text";

/** A chevron drawn as views (no printed icon fits), pointing left for Back, right for a row that opens, down for a row that unfolds and up while it is unfolded. */
export function Chevron({ direction = "left", color, size = 10 }: { direction?: "left" | "right" | "down" | "up"; color?: string; size?: number }) {
  const palette = usePalette();
  const s = useUiScale();
  const box = size * s;
  return (
    <View
      importantForAccessibility="no"
      style={{
        width: box,
        height: box,
        borderLeftWidth: 2.5,
        borderBottomWidth: 2.5,
        borderColor: color ?? palette.accent,
        transform:
          direction === "down"
            ? [{ translateY: -box * 0.2 }, { rotate: "-45deg" }]
            : direction === "up"
            ? [{ translateY: box * 0.2 }, { rotate: "135deg" }]
            : [{ translateX: direction === "left" ? box * 0.2 : -box * 0.2 }, { rotate: direction === "left" ? "45deg" : "-135deg" }],
      }}
    />
  );
}

/** The Ring. Current node, app mark, completion. Never decorative filler. */
export function RingMark({ size = 18, state = "current" }: { size?: number; state?: "current" | "done" | "locked" }) {
  const palette = usePalette();
  const t = useTableTokens();
  const s = useUiScale();
  const box = size * s;
  if (state === "done") {
    return <View style={{ width: box, height: box, borderRadius: box / 2, ...accentSurface(false, t) }} />;
  }
  return (
    <View
      style={{
        width: box,
        height: box,
        borderRadius: box / 2,
        borderWidth: state === "locked" ? 1.5 : Math.max(2, box / 9),
        borderColor: state === "locked" ? palette.hairline : palette.accent,
      }}
    />
  );
}

/** A magnifying glass drawn as views (no printed icon fits), for a search field. */
export function Magnifier({ color }: { color: string }) {
  const s = useUiScale();
  return (
    <View importantForAccessibility="no" style={{ width: 16 * s, height: 16 * s }}>
      <View style={{ position: "absolute", left: 0, top: 0, width: 12 * s, height: 12 * s, borderRadius: 6 * s, borderWidth: 1.75, borderColor: color }} />
      <View style={{ position: "absolute", left: 10 * s, top: 11 * s, width: 6 * s, height: 1.75, borderRadius: 1, backgroundColor: color, transform: [{ rotate: "45deg" }] }} />
    </View>
  );
}

/**
 * A gear drawn as views (the game icon font has none), for the Settings tab: a ring with eight teeth around it, open in the middle,
 * so it takes the dock's fill in either theme. `color` is the tab's tint.
 */
export function GearMark({ color, size = 22 }: { color: string; size?: number }) {
  const s = useUiScale();
  const box = size * s;
  const ring = box * 0.58;
  const tooth = box * 0.17;
  const length = box * 0.24;
  return (
    <View importantForAccessibility="no" style={{ width: box, height: box, alignItems: "center", justifyContent: "center" }}>
      {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
        <View key={angle} style={{ position: "absolute", width: tooth, height: length, borderRadius: 1, backgroundColor: color, transform: [{ rotate: `${angle}deg` }, { translateY: -(ring / 2 + length * 0.1) }] }} />
      ))}
      <View style={{ position: "absolute", width: ring, height: ring, borderRadius: ring / 2, borderWidth: box * 0.14, borderColor: color }} />
    </View>
  );
}

// Three bars, one over the other: the list mark (the deck list's button beside the pool, a feat family's List view). Hidden from a
// reader: the control's label names it.
export function ListMark({ color, size = 14 }: { color: string; size?: number }) {
  const s = useUiScale();
  const gap = size / 7;
  const bar = (size - 2 * gap) / 3;
  return (
    <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ width: size * s, height: size * s, justifyContent: "space-between" }}>
      {[0, 1, 2].map((at) => (
        <View key={at} style={{ height: bar * s, borderRadius: 1.5 * s, backgroundColor: color }} />
      ))}
    </View>
  );
}

/** The hubs' menu: three thin bars, 18 by 14. Hidden from a reader: the button's label names it. */
export function MenuMark({ color }: { color: string }) {
  const s = useUiScale();
  return (
    <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ width: 18 * s, height: 14 * s, justifyContent: "space-between" }}>
      {[0, 1, 2].map((at) => (
        <View key={at} style={{ height: 2 * s, borderRadius: s, backgroundColor: color }} />
      ))}
    </View>
  );
}

const chipTonesOf = (palette: Palette) => ({
  neutral: { fill: withAlphaHex(palette.bone, 0.07), text: palette.muted },
  accent: { fill: withAlphaHex(palette.accent, 0.14), text: palette.accentHigh },
  danger: { fill: withAlphaHex(palette.threat, 0.18), text: palette.danger },
  ok: { fill: withAlphaHex(palette.ok, 0.14), text: palette.ok },
  faint: { fill: withAlphaHex(palette.bone, 0.03), text: palette.faint },
});
// Built once per theme, not per Chip.
const chipTones = { dark: chipTonesOf(palettes.dark), light: chipTonesOf(palettes.light), mordor: chipTonesOf(palettes.mordor) };

/** A small tag: a status, a reward, a rule, a stage. A tinted wash with no edge, words always; colour is never the only signal. */
export function Chip({ label, tone = "neutral", leading, testID, onArt = false, verbatim }: { label: string; tone?: keyof typeof chipTones.dark; leading?: ReactNode; testID?: string; onArt?: boolean; verbatim?: boolean }) {
  const palette = usePalette();
  const theme = useTheme();
  const look = chipTones[theme][tone];
  // Over a picture the tag sits on the ground first, so its words read over a bright sky.
  return (
    <View className="h-6 flex-row items-center gap-1.5 rounded-control px-2" style={{ backgroundColor: onArt ? withAlphaHex(palette.night, 0.72) : look.fill }}>
      {leading}
      <Text testID={testID} verbatim={verbatim} numberOfLines={1} className="text-label" style={{ color: look.text }}>
        {label}
      </Text>
    </View>
  );
}

/** The dashed line of a journey ahead: hairline on Dark; on Light the hairline is too pale on its ground for a graphic, so accentLine (3:1). */
export function useAheadLine(): string {
  const palette = usePalette();
  return useTheme() === "light" ? palette.accentLine : palette.hairline;
}

/** A step's diamond on a journey (the path's road): filled when done, outlined with a glow for the current one, small and dark ahead. */
export function StepDiamond({ state, size }: { state: "done" | "current" | "ahead"; size: number }) {
  const palette = usePalette();
  const s = useUiScale();
  return (
    <View
      style={{
        width: size * s,
        height: size * s,
        transform: [{ rotate: "45deg" }],
        backgroundColor: state === "done" ? palette.accent : state === "current" ? palette.night : palette.raised,
        ...(state === "done" ? {} : { borderWidth: state === "current" ? 2 : 1.5, borderColor: state === "current" ? palette.accentHigh : withAlphaHex(palette.faint, 0.7) }),
        ...(state === "current" ? { boxShadow: `0 0 12px ${withAlphaHex(palette.glow, 0.65)}` } : {}),
      }}
    />
  );
}

/** A count against a goal as a thin bar (47 of 50 cards). The words beside it say the numbers. `marker` (0 to 1) draws a tick across the bar at another figure, such as everyone's rate, with a 1 pt halo in `halo` (the colour of the surface the bar is on, the dusk token by default), so the tick stands out of the bar's fill and of the row on either side, and stays when the two rates are equal; the words beside the bar say it too. */
export function ProgressBar({ value, max, tone = "accent", marker, halo }: { value: number; max: number; tone?: "accent" | "danger"; marker?: number | null; halo?: string }) {
  const palette = usePalette();
  const share = max <= 0 ? 0 : Math.max(0, Math.min(1, value / max));
  const bar = (
    <View className="overflow-hidden rounded-control" style={{ height: 3, backgroundColor: withAlphaHex(palette.bone, 0.08) }} importantForAccessibility="no-hide-descendants">
      <View className="rounded-control" style={{ height: 3, width: `${Math.round(share * 100)}%`, backgroundColor: tone === "accent" ? palette.accent : palette.danger }} />
    </View>
  );
  if (marker == null) return bar;
  // A mark at another figure (0 to 1): a short tick in the text colour with a 1 pt halo in the row's surface colour, which stands out of the bar above and below it and of the fill beside it (the text colour alone is under 3:1 on the accent). It is drawn only; the row that holds the bar says its figure in words.
  const at = Math.max(0, Math.min(1, marker));
  return (
    <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {bar}
      <View testID="progress-marker" pointerEvents="none" style={{ position: "absolute", top: -4, left: `${at * 100}%`, marginLeft: -2, width: 4, height: 11, borderRadius: 2, backgroundColor: halo ?? palette.dusk, padding: 1 }}>
        <View style={{ flex: 1, borderRadius: 1, backgroundColor: palette.bone }} />
      </View>
    </View>
  );
}

/** The sphere's printed icon beside the sphere word, tinted with the sphere token. Color is never the only signal. */
export function SphereMark({ sphere, size = 14 }: { sphere: MarkedSphere; size?: number }) {
  const s = useUiScale();
  return <GameIcon name={sphere} size={size * s} tint={SPHERE_TINT[sphere] ?? "faint"} />;
}
