// The Log's filters (docs/design-system-table.md, Reading panels): every line of the round, those of its quest, its combat or its cards, or each change of threat in the whole game.
import { Pressable, View } from "react-native";

import { useFocusRing } from "../../../ui/focus-ring.ts";
import { playSound } from "../../../ui/sound/sound.ts";
import { Text } from "../../../ui/text.tsx";
import { withAlphaHex } from "../../../ui/tokens.ts";
import { touch, useUiScale } from "../../../ui/ui-scale.ts";
import { useTableTokens } from "../../../ui/use-table-tokens.ts";
import { useWords } from "../../../ui/words/index.ts";
import type { LogFilter } from "../../store/log-entries.ts";

const FILTERS: readonly LogFilter[] = ["all", "quest", "combat", "threat", "cards"];

function FilterChip({ filter, word, on, onPick }: { filter: LogFilter; word: string; on: boolean; onPick: (filter: LogFilter) => void }) {
  const t = useTableTokens();
  const s = useUiScale();
  const ring = useFocusRing(true);
  const height = touch(s, 44);
  return (
    <Pressable
      {...ring.props}
      testID={`log-filter-${filter}`}
      accessibilityRole="radio"
      accessibilityState={{ selected: on, checked: on }}
      aria-checked={on}
      onPress={() => {
        if (!on) playSound("ui.select");
        onPick(filter);
      }}
      style={{ flexGrow: 1 }}
    >
      {({ pressed }) => (
        <View style={{ minHeight: height, borderRadius: height / 2, borderWidth: 1, paddingHorizontal: 7 * s, alignItems: "center", justifyContent: "center", borderColor: on ? t.ink : withAlphaHex(t.inkLine, 0.5), backgroundColor: on ? t.ink : withAlphaHex(t.ink, pressed ? 0.1 : 0), ...ring.style }}>
          <Text numberOfLines={1} className={`font-semibold text-label ${on ? "text-paper" : "text-ink"}`}>
            {word}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

export function LogFilters({ filter, onPick }: { filter: LogFilter; onPick: (filter: LogFilter) => void }) {
  const s = useUiScale();
  const w = useWords();
  const words: Record<LogFilter, string> = { all: w.logFilterAll, quest: w.phaseName.Quest ?? "", combat: w.phaseName.Combat ?? "", threat: w.threatTitle, cards: w.tabCards };
  return (
    <View testID="log-filters" accessibilityRole="radiogroup" accessibilityLabel={w.logFilterLabel} className="flex-row flex-wrap" style={{ gap: 4 * s }}>
      {FILTERS.map((one) => (
        <FilterChip key={one} filter={one} word={words[one]} on={one === filter} onPick={onPick} />
      ))}
    </View>
  );
}
