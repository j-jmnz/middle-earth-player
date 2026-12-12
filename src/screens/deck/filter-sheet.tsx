// The deck list's Filter sheet (docs/design-system.md, Decks): what describes a deck as a whole, beside the status and sphere chips
// of the list bar. Starting threat as an At least and an At most row of chips, a Hero trait row of chips, and Applied only. A pick
// applies at once, so the list behind the sheet narrows while it is open; Done or the scrim closes it.
import { ScrollView, useWindowDimensions, View } from "react-native";

import { Text } from "../../ui/text";
import { useWords } from "../../ui/words";
import { useReduceMotion } from "../../ui/motion-run";
import { PaperSheet, PrimaryButton, SettingSwitch } from "../kit/chrome";
import { SheetModal } from "../kit/sheet-modal";
import { filterSheetAnimation } from "../pool/filter";
import { PaperChip } from "../pool/sheet-parts";
import { pickBound } from "../pool/stats";
import type { DeckListFilter } from "./list";

export function DeckFilterSheet({
  open,
  filter,
  threats,
  traits,
  onFilter,
  onDismiss,
  testIDPrefix,
}: {
  open: boolean;
  filter: DeckListFilter;
  // The starting threats and the hero traits of the listed decks (deckListThreats, deckListTraits): the chips.
  threats: readonly number[];
  traits: readonly string[];
  onFilter: (next: DeckListFilter) => void;
  onDismiss: () => void;
  testIDPrefix: string;
}) {
  const reduceMotion = useReduceMotion();
  const { height } = useWindowDimensions();
  const w = useWords();
  const bounds = [
    { bound: "min", title: w.dlThreatAtLeast },
    { bound: "max", title: w.dlThreatAtMost },
  ] as const;
  return (
    <SheetModal visible={open} animationType={filterSheetAnimation(reduceMotion)} onRequestClose={onDismiss} scrimLabel={w.dlCloseFilter}>
      <PaperSheet title={w.dlFilterDecks}>
        <ScrollView style={{ maxHeight: height * 0.62 }} keyboardShouldPersistTaps="handled">
          {threats.length > 0
            ? bounds.map(({ bound, title }) => {
                const picked = filter.threat[bound];
                return (
                  <View key={bound} className="mb-2">
                    <Text accessibilityRole="header" className="mb-2 text-label text-inkLabel">
                      {title}
                    </Text>
                    <View className="flex-row flex-wrap" accessibilityRole="radiogroup" accessibilityLabel={title}>
                      {[null, ...threats].map((value) => (
                        <PaperChip
                          key={value ?? "any"}
                          testID={`${testIDPrefix}-threat-${bound}-${value ?? "any"}`}
                          label={value == null ? w.dlAny : String(value)}
                          selected={picked === value}
                          onPress={() => onFilter({ ...filter, threat: pickBound(filter.threat, bound, value) })}
                        />
                      ))}
                    </View>
                  </View>
                );
              })
            : null}
          {traits.length > 0 ? (
            <View className="mb-2">
              <Text accessibilityRole="header" className="mb-2 text-label text-inkLabel">
                {w.dlHeroTrait}
              </Text>
              <View className="flex-row flex-wrap" accessibilityRole="radiogroup" accessibilityLabel={w.dlHeroTrait}>
                {[null, ...traits].map((trait) => (
                  <PaperChip
                    key={trait ?? "any"}
                    testID={`${testIDPrefix}-trait-${trait ?? "any"}`}
                    label={trait ?? w.dlAny}
                    selected={filter.trait === trait}
                    onPress={() => onFilter({ ...filter, trait })}
                  />
                ))}
              </View>
            </View>
          ) : null}
          <SettingSwitch
            surface="paper"
            roomy
            label={w.dlAppliedOnly}
            detail={w.dlAppliedOnlyDetail}
            value={filter.applied}
            onChange={(applied) => onFilter({ ...filter, applied })}
            testID={`${testIDPrefix}-applied`}
          />
        </ScrollView>
        <View className="mt-4">
          <PrimaryButton testID={`${testIDPrefix}-filter-done`} label={w.doneButton} surface="paper" onPress={onDismiss} />
        </View>
      </PaperSheet>
    </SheetModal>
  );
}
