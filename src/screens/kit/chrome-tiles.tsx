// The parts of the Saves page that no other screen has (docs/design-system.md, Settings): a titled section open on the page, with its title in the section heading every
// Settings page uses, the side tile (a time and where it came from) with the row that holds two of them, and two buttons side by side. The buttons are the kit's own
// (`PrimaryButton`, `SecondaryButton`) and the rows `ListRow`: no control is drawn here. A side tile is the rows' dark wash with no edge, the later side's tile the current phase's lighter wash.
// Re-exported by chrome.tsx.
import { Children, useState, type ReactNode } from "react";
import { View, type LayoutChangeEvent } from "react-native";

import { SectionHeading } from "../../ui/section-heading";
import { rowSurface, selectedWash } from "../../ui/surfaces";
import { Text } from "../../ui/text";
import { useUiScale } from "../../ui/ui-scale";
import { useSizeClass } from "../../ui/use-size-class";
import { useTableTokens } from "../../ui/use-table-tokens";

/**
 * A section with no box: its title as every Settings section's (a screen reader hears a heading), `right` in muted at the title's end, and what it holds under it, 10 pt apart.
 * `right` (an account's email) takes the half of the row the title leaves and wraps there, so a long one never squeezes the title.
 */
export function TitledSection({ title, right, testID, children }: { title: string; right?: string; testID?: string; children: ReactNode }) {
  return (
    <View testID={testID} className="gap-2.5">
      <SectionHeading
        title={title}
        right={
          right ? (
            <Text className="min-w-0 flex-1 text-right text-label text-muted">
              {right}
            </Text>
          ) : undefined
        }
      />
      {children}
    </View>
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

/** Buttons side by side: each as wide as the other in compact, else each as wide as its words. */
export function ButtonPair({ children }: { children: ReactNode }) {
  const { size, s } = useSizeClass();
  const share = size === "compact";
  return (
    <View className={share ? "flex-row" : "flex-row flex-wrap"} style={{ gap: 8 * s }}>
      {Children.toArray(children).map((child, at) => (
        <View key={at} className={share ? "min-w-0 flex-1" : undefined}>
          {child}
        </View>
      ))}
    </View>
  );
}

/**
 * Buttons that stand one over the other in compact and side by side outside it, so two answers of different lengths read as a pair.
 * `gap` (screen points) is the stack's own; without it the buttons are the parent's children in compact.
 */
export function SideBySide({ gap, children }: { gap?: number; children: ReactNode }) {
  const { size, s } = useSizeClass();
  if (size !== "compact") return <View className="flex-row flex-wrap items-center" style={{ gap: 8 * s }}>{children}</View>;
  return gap == null ? <>{children}</> : <View style={{ gap }}>{children}</View>;
}
