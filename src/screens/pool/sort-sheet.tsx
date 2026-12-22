// The pool's Sort button and sheet (docs/design-system.md, Card pool): beside Filter, a button that names the stat the pool is
// sorted by, and a paper sheet with Name and each printed stat (pool/stats.ts), then Low first and High first for a stat. A pick
// applies at once, so the list behind the sheet moves while it is open; Done or the scrim closes it.
import { Pressable, View } from "react-native";

import { useReduceMotion } from "../../ui/motion-run";
import { withSound } from "../../ui/sound/sound";
import { Text } from "../../ui/text";
import { useUiScale } from "../../ui/ui-scale";
import { useWords } from "../../ui/words";
import { PaperSheet, PrimaryButton, SecondaryButton } from "../kit/chrome";
import { SheetModal } from "../kit/sheet-modal";
import { filterSheetAnimation } from "./filter";
import { SORT_KEYS, sortBy, sortWords, statLabel, type PoolSort } from "./stats";
import { PaperChip, StatMark } from "./sheet-parts";

/** Sort, with the sorted stat's icon and an arrow beside the word while the pool is not in name order. */
export function SortButton({ sort, onPress }: { sort: PoolSort; onPress: () => void }) {
  const s = useUiScale();
  const w = useWords();
  const trailing = sort.key !== "name" ? (
    <View className="flex-row items-center" style={{ gap: 2 * s }}>
      <StatMark stat={sort.key} size={14} tint="accent" />
      <Text className="text-label text-accent">{sort.desc ? "↓" : "↑"}</Text>
    </View>
  ) : null;
  return <SecondaryButton testID="pool-sort" label={w.plSort} accessibilityLabel={sortWords(sort, w)} trailing={trailing} onPress={onPress} />;
}

/** The keys, then Low first and High first for a stat: the sheet's, and on a small phone the filter sheet's own Sort (filter-choices.tsx). */
export function SortChoices({ sort, onChange }: { sort: PoolSort; onChange: (next: PoolSort) => void }) {
  const w = useWords();
  return (
    <>
      <View accessibilityRole="radiogroup" accessibilityLabel={w.a11ySortBy}>
        {SORT_KEYS.map((entry) => (
          <SortRow
            key={entry.key}
            testID={`pool-sort-${entry.key}`}
            label={statLabel(entry.key, w)}
            selected={sort.key === entry.key}
            onPress={() => onChange(sort.key === entry.key ? sort : sortBy(entry.key))}
          />
        ))}
      </View>
      {/* Name order has no direction: best match first while searching, else A to Z. */}
      {sort.key === "name" ? null : (
        <View className="mt-3 flex-row gap-2" accessibilityRole="radiogroup" accessibilityLabel={w.a11yOrder}>
          <PaperChip stretch testID="pool-sort-low" label={w.plLowFirst} selected={!sort.desc} onPress={() => onChange(sort.desc ? { ...sort, desc: false } : sort)} />
          <PaperChip stretch testID="pool-sort-high" label={w.plHighFirst} selected={sort.desc} onPress={() => onChange(sort.desc ? sort : { ...sort, desc: true })} />
        </View>
      )}
    </>
  );
}

export function PoolSortSheet({ open, sort, onChange, onDismiss }: { open: boolean; sort: PoolSort; onChange: (next: PoolSort) => void; onDismiss: () => void }) {
  const reduceMotion = useReduceMotion();
  const w = useWords();
  return (
    <SheetModal visible={open} animationType={filterSheetAnimation(reduceMotion)} onRequestClose={onDismiss} scrimLabel={w.plCloseSort}>
      <PaperSheet title={w.plSort}>
        <SortChoices sort={sort} onChange={onChange} />
        <View className="mt-4">
          <PrimaryButton testID="pool-sort-done" label={w.doneButton} surface="paper" onPress={onDismiss} />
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
      className="min-h-touch flex-row items-center justify-between"
    >
      <Text className={selected ? "text-body font-semibold text-ink" : "text-body text-ink"}>{label}</Text>
      {selected ? <Text className="text-body font-semibold text-ink">✓</Text> : null}
    </Pressable>
  );
}
