// The two filter rows under the Feats screen's control (docs/design-system-feats.md, Feats screen, Filters): Show is a stretched Segmented (All, Earned, Ahead), Kind a row of chips that scrolls sideways (Every kind,
// then each tier). Both are radio groups with a label. The chosen chip is scrolled into view when the screen opens with a filter set. A filter only hides sections and rows.
import { useEffect, useRef, type ComponentRef } from "react";
import { ScrollView, View } from "react-native";

import { Segmented } from "../../ui/segmented";
import { ToggleChip } from "../kit/chrome";
import { KIND_OPTIONS, KIND_WORDS, SHOW_OPTIONS, SHOW_WORDS, type KindOption, type ShowOption } from "./words";

/** The padding at each end of the Kind row, which runs to the screen's edges. */
const END = 24;

export function FilterRows({ show, kind, onShow, onKind }: { show: ShowOption; kind: KindOption; onShow: (next: ShowOption) => void; onKind: (next: KindOption) => void }) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  // Where each chip starts, so the chosen one can be brought into view.
  const starts = useRef(new Map<KindOption, number>());
  const kindAtOpen = useRef(kind);
  const scrolled = useRef(false);
  const bringIntoView = () => {
    if (scrolled.current || kindAtOpen.current === "every") return;
    const at = starts.current.get(kindAtOpen.current);
    if (at == null) return;
    scrolled.current = true;
    scroll.current?.scrollTo({ x: Math.max(0, at - END), animated: false });
  };
  // The chip's place is known once it is laid out; a screen opened with a filter set scrolls to it then.
  useEffect(() => {
    bringIntoView();
  });
  return (
    <View className="gap-1 pb-2 pt-1">
      <Segmented options={SHOW_OPTIONS} value={show} onChange={onShow} testIDPrefix="feats-show" accessibilityLabel="Show" words={SHOW_WORDS} stretch />
      <View accessibilityRole="radiogroup" accessibilityLabel="Kind" style={{ marginHorizontal: -END }}>
        <ScrollView ref={scroll} testID="feats-kinds" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: END, gap: 8 }}>
          {KIND_OPTIONS.map((option) => (
            <ToggleChip
              key={option}
              testID={`feats-kind-${option}`}
              label={KIND_WORDS[option]}
              selected={option === kind}
              onPress={() => onKind(option)}
              onLayout={(event) => {
                starts.current.set(option, event.nativeEvent.layout.x);
                bringIntoView();
              }}
            />
          ))}
        </ScrollView>
      </View>
    </View>
  );
}
