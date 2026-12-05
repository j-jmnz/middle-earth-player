// The pool's Sort button and sheet (docs/design-system.md, Card pool): beside Filter, a button that names the stat the pool is
// sorted by, and a paper sheet with Name and each printed stat (pool/stats.ts), then Low first and High first for a stat. A pick
// applies at once, so the list behind the sheet moves while it is open; Done or the scrim closes it.
import { Pressable, View } from "react-native";

import { GameIcon } from "../../ui/game-icon";
import { useReduceMotion } from "../../ui/motion-run";
import { withSound } from "../../ui/sound/sound";
import { Text } from "../../ui/text";
import { withAlphaHex } from "../../ui/tokens";
import { useUiScale } from "../../ui/ui-scale";
import { PaperSheet, PrimaryButton, SecondaryButton } from "../kit/chrome";
import { usePalette } from "../kit/palette-hook";
import { SheetModal } from "../kit/sheet-modal";
import { filterSheetAnimation } from "./filter";
import { POOL_STATS, SORT_KEYS, sortBy, sortWords, type PoolSort } from "./stats";

/** Sort, with the sorted stat's icon and an arrow beside the word while the pool is not in name order. */
export function SortButton({ sort, onPress }: { sort: PoolSort; onPress: () => void }) {
  const s = useUiScale();
  const stat = POOL_STATS.find((entry) => entry.key === sort.key);
  const trailing = stat ? (
    <View className="flex-row items-center" style={{ gap: 2 * s }}>
      {stat.icon ? <GameIcon name={stat.icon} size={14 * s} tint="accent" /> : <Text className="text-label font-semibold text-accent">HP</Text>}
      <Text className="text-label text-accent">{sort.desc ? "↓" : "↑"}</Text>
    </View>
  ) : null;
  return <SecondaryButton testID="pool-sort" label="Sort" accessibilityLabel={sortWords(sort)} trailing={trailing} onPress={onPress} />;
}

export function PoolSortSheet({ open, sort, onChange, onDismiss }: { open: boolean; sort: PoolSort; onChange: (next: PoolSort) => void; onDismiss: () => void }) {
  const reduceMotion = useReduceMotion();
  return (
    <SheetModal visible={open} animationType={filterSheetAnimation(reduceMotion)} onRequestClose={onDismiss} scrimLabel="Close sort">
      <PaperSheet title="Sort">
        <View accessibilityRole="radiogroup" accessibilityLabel="Sort by">
          {SORT_KEYS.map((entry) => (
            <SortRow
              key={entry.key}
              testID={`pool-sort-${entry.key}`}
              label={entry.label}
              selected={sort.key === entry.key}
              onPress={() => onChange(sort.key === entry.key ? sort : sortBy(entry.key))}
            />
          ))}
        </View>
        {/* Name order has no direction: best match first while searching, else A to Z. */}
        {sort.key === "name" ? null : (
          <View className="mt-3 flex-row gap-2" accessibilityRole="radiogroup" accessibilityLabel="Order">
            <OrderChip testID="pool-sort-low" label="Low first" selected={!sort.desc} onPress={() => onChange({ ...sort, desc: false })} />
            <OrderChip testID="pool-sort-high" label="High first" selected={sort.desc} onPress={() => onChange({ ...sort, desc: true })} />
          </View>
        )}
        <View className="mt-4">
          <PrimaryButton testID="pool-sort-done" label="Done" surface="paper" onPress={onDismiss} />
        </View>
      </PaperSheet>
    </SheetModal>
  );
}

// One sort key: its word, and a check on the picked one (the check, not only the ink, says which).
function SortRow({ label, selected, onPress, testID }: { label: string; selected: boolean; onPress: () => void; testID: string }) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      aria-checked={selected}
      onPress={withSound(onPress, "ui.select")}
      className="min-h-12 flex-row items-center justify-between"
    >
      <Text className={selected ? "text-body font-semibold text-ink" : "text-body text-ink"}>{label}</Text>
      {selected ? <Text className="text-body font-semibold text-ink">✓</Text> : null}
    </Pressable>
  );
}

function OrderChip({ label, selected, onPress, testID }: { label: string; selected: boolean; onPress: () => void; testID: string }) {
  const palette = usePalette();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      aria-checked={selected}
      onPress={withSound(onPress, "ui.select")}
      className="min-h-touch flex-1 items-center justify-center rounded-control px-4"
      style={{ backgroundColor: selected ? palette.ink : withAlphaHex(palette.ink, 0.08) }}
    >
      <Text className={selected ? "text-body font-semibold text-paper" : "text-body text-ink"}>{label}</Text>
    </Pressable>
  );
}
