// The pieces the card pool's and the deck list's sheets share (docs/design-system.md, Card pool; Decks): the Filter button with its
// count badge, the ink chip of a paper sheet, and a stat's mark (its printed icon, or HP for Hit points, which has none).
import { useContext } from "react";
import { Pressable, View } from "react-native";

import { GameIcon } from "../../ui/game-icon";
import { fillsWidth } from "../../ui/size-class";
import { withSound } from "../../ui/sound/sound";
import { Text } from "../../ui/text";
import { withAlphaHex } from "../../ui/tokens";
import { textSize, useUiScale } from "../../ui/ui-scale";
import { ControlSlotContext, useSizeClass } from "../../ui/use-size-class";
import { useWords } from "../../ui/words";
import { SecondaryButton, SphereMark, markedSphere } from "../kit/chrome";
import { usePalette } from "../kit/palette-hook";
import { poolStat, type PoolStat } from "./stats";

/** Filter, with a round count of the filters on beside the word. */
export function FilterButton({ count, onPress, testID, hint }: { count: number; onPress: () => void; testID: string; hint?: string }) {
  const palette = usePalette();
  const s = useUiScale();
  const w = useWords();
  const badge =
    count > 0 ? (
      <View className="items-center justify-center rounded-control" style={{ minWidth: 20 * s, height: 20 * s, paddingHorizontal: 5 * s, backgroundColor: palette.accent }}>
        <Text className="font-display" style={{ fontSize: textSize(s, 12), lineHeight: 15 * s, color: palette.onAccent }}>
          {String(count)}
        </Text>
      </View>
    ) : null;
  return <SecondaryButton testID={testID} label={w.plFilter} accessibilityLabel={count > 0 ? w.a11yFilterOn({ count }) : w.plFilter} accessibilityHint={hint} trailing={badge} onPress={onPress} />;
}

/** A chip on a paper sheet: ink when on, ink at 8% when off. A sphere chip has its pip; `stretch` shares a row's width (in a wider window it keeps its own). */
export function PaperChip({
  label,
  selected,
  onPress,
  sphere,
  testID,
  stretch = false,
  multiple = false,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  sphere?: string;
  testID?: string;
  stretch?: boolean;
  // One of several that can be on together (the sphere chips): a checkbox, not a radio.
  multiple?: boolean;
}) {
  const palette = usePalette();
  const { size } = useSizeClass();
  const slot = useContext(ControlSlotContext);
  const filled = stretch && fillsWidth(size, slot);
  const mark = sphere ? markedSphere(sphere) : null;
  return (
    <Pressable
      testID={testID}
      accessibilityRole={multiple ? "checkbox" : "radio"}
      accessibilityState={{ checked: selected }}
      aria-checked={selected}
      onPress={withSound(onPress, "ui.select")}
      className={`${filled ? "flex-1 justify-center" : stretch ? "justify-center" : "mb-2 mr-2"} min-h-touch flex-row items-center gap-2 rounded-control px-4`}
      style={{ backgroundColor: selected ? palette.ink : withAlphaHex(palette.ink, 0.08) }}
    >
      {mark ? <SphereMark sphere={mark} /> : null}
      <Text className={selected ? "text-body font-semibold text-paper" : "text-body text-ink"}>{label}</Text>
    </Pressable>
  );
}

const TINT_CLASS = { ink: "text-ink", bone: "text-bone", accent: "text-accent" } as const;

/** A stat's printed icon, or the letters HP for Hit points, in one tint. Hidden from a screen reader: the stat's word is beside it. */
export function StatMark({ stat, size, tint }: { stat: PoolStat; size: number; tint: "ink" | "bone" | "accent" }) {
  const s = useUiScale();
  const icon = poolStat(stat).icon;
  if (icon) return <GameIcon name={icon} size={size * s} tint={tint} />;
  return (
    <Text accessibilityElementsHidden importantForAccessibility="no" className={`font-semibold ${TINT_CLASS[tint]}`} style={{ fontSize: textSize(s, size * 0.8), lineHeight: textSize(s, size) }}>
      HP
    </Text>
  );
}
