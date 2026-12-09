// The parts of the Saves page's panels that no other screen has (docs/design-system.md, Settings): a panel with a title in the display face, in the Pauses panel's style (docs/design-system-table.md,
// Pauses panel), the side tile (a time and where it came from) with the row that holds two of them, the tile that holds a switch, and two buttons side by side. The buttons are the kit's own
// (`PrimaryButton`, `SecondaryButton`) and the rows `ListRow`: no control is drawn here. A tile is the Pauses rows' dark wash with no edge, the later side's tile the current phase's lighter wash.
// Re-exported by chrome.tsx.
import { Children, useState, type ReactNode } from "react";
import { View, type LayoutChangeEvent } from "react-native";

import { rowSurface, selectedWash } from "../../ui/surfaces";
import { Text } from "../../ui/text";
import { useUiScale } from "../../ui/ui-scale";
import { useTableTokens } from "../../ui/use-table-tokens";
import { Panel } from "./chrome-frame";

/** A panel: its title in the display face (a screen reader hears a heading), `right` in muted at the title's end, and what the panel holds under it. */
export function TilePanel({ title, right, testID, children }: { title: string; right?: string; testID?: string; children: ReactNode }) {
  return (
    <Panel testID={testID} className="gap-2.5">
      <View className="flex-row items-center gap-2.5">
        <Text accessibilityRole="header" className="min-w-0 flex-1 font-display text-title text-bone">
          {title}
        </Text>
        {right ? <Text className="min-w-0 shrink text-label text-muted">{right}</Text> : null}
      </View>
      {children}
    </Panel>
  );
}

/**
 * One side of a comparison: its name, its time large in the display face, a muted line under it and, on the later side, `mark` (the word Latest, which the page gives) over the lighter wash. The
 * mark is bone, semibold and underlined as the Pauses panel's current step wears its label, and the source line beside it is bone too, so the side is never told by the wash alone and its
 * words keep 4.5:1 on that wash. A screen reader hears `said` as one line. It is not a `StatTile`: that one centres an uppercase label over a number and has no later-side wash.
 */
export function SideTile({ name, time, source, mark, said, testID }: { name: string; time: string; source: string | null; mark: string | null; said: string; testID: string }) {
  const t = useTableTokens();
  const s = useUiScale();
  return (
    <View testID={testID} accessible accessibilityRole="text" accessibilityLabel={said} className="rounded-item" style={{ flexGrow: 1, padding: 12 * s, gap: 3 * s, ...(mark ? selectedWash(t) : rowSurface(false, t)) }}>
      <Text importantForAccessibility="no" className="text-body font-semibold text-bone">
        {name}
      </Text>
      <Text importantForAccessibility="no" className="font-display text-bone" style={{ fontSize: 24 * s, lineHeight: 28 * s }}>
        {time}
      </Text>
      {source ? (
        <Text importantForAccessibility="no" className={mark ? "text-label text-bone" : "text-label text-muted"}>
          {source}
        </Text>
      ) : null}
      {mark ? (
        <Text importantForAccessibility="no" className="text-label font-semibold text-bone underline">
          {mark}
        </Text>
      ) : null}
    </View>
  );
}

// The narrowest a side tile may be before the two stand one over the other (pt at the default text size; it grows with the text size).
const SIDE_TILE_MIN = 160;

/** Side tiles next to each other, each as wide as the other; one over the other when a tile would be narrower than SIDE_TILE_MIN, so a time never breaks inside itself. */
export function SideTiles({ children }: { children: ReactNode }) {
  const s = useUiScale();
  const gap = 8 * s;
  const [stacked, setStacked] = useState(false);
  // The row's own width is measured, which does not change when the tiles stack, so the answer cannot flip back and forth.
  const measure = (event: LayoutChangeEvent) => setStacked((event.nativeEvent.layout.width - gap) / 2 < SIDE_TILE_MIN * s);
  return (
    <View className={stacked ? undefined : "flex-row"} style={{ gap }} onLayout={measure}>
      {Children.toArray(children).map((child, at) => (
        <View key={at} className={stacked ? undefined : "min-w-0 flex-1"}>
          {child}
        </View>
      ))}
    </View>
  );
}

/** A tile that holds a switch row (the kit's `SettingSwitch`, which brings its own 44 pt target): the dark wash around it. */
export function SwitchTile({ children }: { children: ReactNode }) {
  const t = useTableTokens();
  const s = useUiScale();
  return (
    <View className="overflow-hidden rounded-item" style={{ paddingHorizontal: 12 * s, ...rowSurface(false, t) }}>
      {children}
    </View>
  );
}

/** Buttons side by side, each as wide as the other. */
export function ButtonPair({ children }: { children: ReactNode }) {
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
