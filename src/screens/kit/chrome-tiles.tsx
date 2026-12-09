// The Saves page's panels (docs/design-system.md, Settings): a night panel with a title in the display face, in the Pauses panel's style (docs/design-system-table.md, Pauses panel),
// and the tiles it holds: a side tile (a time and where it came from), a tile button, a tile row and a switch tile. A row tile is the Pauses rows' dark wash, the later side's tile the
// current phase's lighter wash. The one lit button of a panel is the kit's primary (the silver of a switch that is on, never the dock's gold). Re-exported by chrome.tsx.
import { Pressable, View } from "react-native";
import { Children, type ReactNode } from "react";

import { useFocusRing } from "../../ui/focus-ring";
import { CONTROL_RADIUS } from "../../ui/radius";
import { withSound } from "../../ui/sound/sound";
import { DISABLED_OPACITY, panelSurface, raisedEdgeOf, rowSurface, selectedWash } from "../../ui/surfaces";
import { Text } from "../../ui/text";
import { touch, useUiScale } from "../../ui/ui-scale";
import { useTableTokens } from "../../ui/use-table-tokens";
import { Chevron } from "./chrome-marks";

// A tile is the Pauses rows' dark wash with the panel's lit 1 pt top edge, so it stands out of the panel's dark foot as well as out of its lit top.
export const tileFill = (pressed: boolean, t: ReturnType<typeof useTableTokens>) => ({ ...rowSurface(pressed, t), boxShadow: raisedEdgeOf(t) });

/** A panel: its title in the display face (a screen reader hears a heading), `right` in muted at the title's end, and the tiles under it. */
export function TilePanel({ title, right, testID, children }: { title: string; right?: string; testID?: string; children: ReactNode }) {
  const t = useTableTokens();
  const s = useUiScale();
  return (
    <View testID={testID} className="rounded-container" style={{ padding: 14 * s, gap: 10 * s, ...panelSurface(false, t) }}>
      <View className="flex-row items-center" style={{ gap: 10 * s }}>
        <Text accessibilityRole="header" className="min-w-0 flex-1 font-display text-title text-bone">
          {title}
        </Text>
        {right ? <Text className="min-w-0 shrink text-label text-muted">{right}</Text> : null}
      </View>
      {children}
    </View>
  );
}

/** The word "Latest" as the Pauses panel's current step wears its label: bone, semibold, underlined. It is text, so the side is never told by the wash alone. */
export function LatestMark() {
  return <Text className="text-label font-semibold text-bone underline">Latest</Text>;
}

/**
 * One side of a comparison: its name, its time large in the display face, a muted line under it and, on the later side, Latest over the lighter wash. A screen reader hears `said`
 * as one line.
 */
export function SideTile({ name, time, source, latest, said, testID }: { name: string; time: string; source: string | null; latest: boolean; said: string; testID: string }) {
  const t = useTableTokens();
  const s = useUiScale();
  return (
    <View testID={testID} accessible accessibilityRole="text" accessibilityLabel={said} className="min-w-0 flex-1 rounded-item" style={{ padding: 12 * s, gap: 3 * s, ...(latest ? selectedWash(t) : tileFill(false, t)) }}>
      <Text importantForAccessibility="no" className="text-body font-semibold text-bone">
        {name}
      </Text>
      <Text importantForAccessibility="no" className="font-display text-bone" style={{ fontSize: 24 * s, lineHeight: 28 * s }}>
        {time}
      </Text>
      {source ? (
        <Text importantForAccessibility="no" className="text-label text-muted">
          {source}
        </Text>
      ) : null}
      {latest ? <LatestMark /> : null}
    </View>
  );
}

type TileProps = {
  label: string;
  onPress: () => void;
  testID: string;
  tone?: "bone" | "danger";
  accessibilityLabel?: string;
  accessibilityHint?: string;
  disabled?: boolean;
};

const toneColor = (t: ReturnType<typeof useTableTokens>, tone: TileProps["tone"]) => (tone === "danger" ? t.danger : t.bone);

/** A dark tile button, a capsule as wide as its room: the answer beside the panel's lit one. */
export function TileButton({ label, onPress, testID, tone, accessibilityLabel, accessibilityHint, disabled = false }: TileProps) {
  const t = useTableTokens();
  const s = useUiScale();
  const ring = useFocusRing();
  return (
    <Pressable
      {...ring.props}
      testID={testID}
      collapsable={false}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={withSound(onPress, "ui.confirm")}
    >
      {({ pressed }) => (
        <View style={{ borderRadius: CONTROL_RADIUS, ...ring.style }}>
          <View className="items-center justify-center" style={{ minHeight: touch(s, 48), paddingHorizontal: 18 * s, borderRadius: CONTROL_RADIUS, ...tileFill(pressed && !disabled, t), ...(disabled ? { opacity: DISABLED_OPACITY } : {}) }}>
            <Text className="text-center text-body font-semibold" style={{ color: toneColor(t, tone) }}>
              {label}
            </Text>
          </View>
        </View>
      )}
    </Pressable>
  );
}

/** A tile row: its name over an optional muted line, and a chevron at the end when it opens something. */
export function TileRow({ label, detail, chevron = false, onPress, testID, tone, accessibilityLabel, accessibilityHint, disabled = false }: TileProps & { detail?: string; chevron?: boolean }) {
  const t = useTableTokens();
  const s = useUiScale();
  const ring = useFocusRing();
  return (
    <Pressable
      {...ring.props}
      testID={testID}
      collapsable={false}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={withSound(onPress, "ui.confirm")}
    >
      {({ pressed }) => (
        <View className="flex-row items-center rounded-item" style={{ minHeight: touch(s, 52), gap: 10 * s, paddingVertical: 8 * s, paddingHorizontal: 12 * s, ...tileFill(pressed && !disabled, t), ...ring.style, ...(disabled ? { opacity: DISABLED_OPACITY } : {}) }}>
          <View className="min-w-0 flex-1" style={{ gap: 1 * s }}>
            <Text className="text-body font-semibold" style={{ color: toneColor(t, tone) }}>
              {label}
            </Text>
            {detail ? <Text className="text-label text-muted">{detail}</Text> : null}
          </View>
          {chevron ? <Chevron direction="right" color={t.muted} size={8} /> : null}
        </View>
      )}
    </Pressable>
  );
}

/** A tile that holds a switch row (the kit's `SettingSwitch`, which brings its own 44 pt target): the dark wash around it. */
export function SwitchTile({ children }: { children: ReactNode }) {
  const t = useTableTokens();
  const s = useUiScale();
  return (
    <View className="overflow-hidden rounded-item" style={{ paddingHorizontal: 12 * s, ...tileFill(false, t) }}>
      {children}
    </View>
  );
}

/** The tile buttons side by side, each as wide as the other. */
export function TileButtons({ children }: { children: ReactNode }) {
  const s = useUiScale();
  return (
    <View className="flex-row" style={{ gap: 8 * s }}>
      {Children.toArray(children).map((child, at) => (
        <View key={at} className="min-w-0 flex-1">
          {child}
        </View>
      ))}
    </View>
  );
}
