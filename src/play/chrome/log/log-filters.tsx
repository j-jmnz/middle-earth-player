// The Log's filters (docs/design-system-table.md, Reading panels): every line of the round, those of its quest, its combat or its cards, or each change of threat in the whole game.
import { Pressable, ScrollView, View } from "react-native";

import { ringScroll } from "../../../ui/focus-ring-style.ts";
import { useFocusRing } from "../../../ui/focus-ring.ts";
import { playSound } from "../../../ui/sound/sound.ts";
import { Text } from "../../../ui/text.tsx";
import { withAlphaHex } from "../../../ui/tokens.ts";
import { touch, useUiScale } from "../../../ui/ui-scale.ts";
import { useTableTokens } from "../../../ui/use-table-tokens.ts";
import { useWords } from "../../../ui/words/index.ts";
import type { LogFilter } from "../../store/log/log-entries.ts";

const FILTERS: readonly LogFilter[] = ["all", "quest", "combat", "threat", "cards"];

function FilterChip({ filter, word, on, grow, onPick }: { filter: LogFilter; word: string; on: boolean; grow: boolean; onPick: (filter: LogFilter) => void }) {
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
      style={{ flexGrow: grow ? 1 : 0 }}
    >
      {({ pressed }) => (
        <View style={{ minHeight: height, minWidth: height, borderRadius: height / 2, borderWidth: 1, paddingHorizontal: (grow ? 7 : 16) * s, alignItems: "center", justifyContent: "center", borderColor: on ? t.ink : t.inkLine, backgroundColor: on ? t.ink : withAlphaHex(t.ink, pressed ? 0.1 : 0), ...ring.style }}>
          <Text numberOfLines={1} className={`font-semibold text-label ${on ? "text-paper" : "text-ink"}`}>
            {word}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

/** `wide`: the panel has room to spare, so the chips keep their own width. */
export function LogFilters({ filter, wide, onPick }: { filter: LogFilter; wide: boolean; onPick: (filter: LogFilter) => void }) {
  const s = useUiScale();
  const w = useWords();
  const words: Record<LogFilter, string> = { all: w.logFilterAll, quest: w.phaseName.Quest ?? "", combat: w.phaseName.Combat ?? "", threat: w.threatTitle, cards: w.tabCards };
  const room = ringScroll(s);
  // One line at every width: where a language's words are too long for the panel, the row scrolls sideways.
  return (
    <ScrollView horizontal testID="log-filters" accessibilityRole="radiogroup" accessibilityLabel={w.logFilterLabel} showsHorizontalScrollIndicator={false} style={[{ flexGrow: 0, flexShrink: 0 }, room.style]} contentContainerStyle={[{ flexGrow: 1, gap: 4 * s }, room.content]}>
      {FILTERS.map((one) => (
        <FilterChip key={one} filter={one} word={words[one]} on={one === filter} grow={!wide} onPick={onPick} />
      ))}
    </ScrollView>
  );
}
