// The deck list's Filter sheet (docs/design-system.md, Decks): what describes a deck as a whole, beside the status and sphere chips
// of the list bar; on a small phone the view, the spheres and the source stand over them, since the bar has no room for them. Starting threat as an At least and an At most row of chips, a Hero trait row of chips, and Applied only. A pick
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
import { setDeckListView, type DeckListFilter, type DeckListSource, type DeckListView } from "./list";
import { sphereLabel } from "../kit/sphere-mark";
import { useSizeClass } from "../../ui/use-size-class";

export function DeckFilterSheet({
  open,
  filter,
  threats,
  traits,
  onFilter,
  onDismiss,
  testIDPrefix,
  view = null,
  spheres = [],
  sources = [],
}: {
  open: boolean;
  filter: DeckListFilter;
  // The starting threats and the hero traits of the listed decks (deckListThreats, deckListTraits): the chips.
  threats: readonly number[];
  traits: readonly string[];
  onFilter: (next: DeckListFilter) => void;
  onDismiss: () => void;
  testIDPrefix: string;
  // What the list bar holds where it has the room: the view, and the sphere and source chips. Left out there.
  view?: DeckListView | null;
  spheres?: readonly { code: string; name: string }[];
  sources?: readonly { key: Exclude<DeckListSource, "any">; label: string }[];
}) {
  const reduceMotion = useReduceMotion();
  const { height } = useWindowDimensions();
  const { s, small } = useSizeClass();
  const w = useWords();
  const bounds = [
    { bound: "min", title: w.dlThreatAtLeast },
    { bound: "max", title: w.dlThreatAtMost },
  ] as const;
  return (
    <SheetModal visible={open} animationType={filterSheetAnimation(reduceMotion)} onRequestClose={onDismiss} scrimLabel={w.dlCloseFilter}>
      <PaperSheet title={w.dlFilterDecks}>
        <ScrollView style={{ maxHeight: small ? height - 200 * s : height * 0.62 }} keyboardShouldPersistTaps="handled">
          {view ? (
            <View className="mb-4 flex-row gap-2" accessibilityRole="radiogroup" accessibilityLabel={w.a11yDeckView}>
              {(["Cards", "List"] as const).map((each) => (
                <PaperChip key={each} stretch testID={`${testIDPrefix}-view-${each.toLowerCase()}`} label={each === "Cards" ? w.dlViewCards : w.dlViewList} selected={view === each} onPress={() => setDeckListView(each)} />
              ))}
            </View>
          ) : null}
          {spheres.length > 0 ? (
            <ChipSection
              title={w.plSphere}
              testIDPrefix={`${testIDPrefix}-sphere`}
              options={[{ key: null, label: w.dlAny }, ...spheres.map((sphere) => ({ key: sphere.code, label: sphereLabel(sphere.name, w), sphere: sphere.code }))]}
              picked={filter.sphere}
              onPick={(sphere) => onFilter({ ...filter, sphere })}
            />
          ) : null}
          {sources.length > 0 ? (
            <ChipSection title={w.sourceLabel} testIDPrefix={`${testIDPrefix}-source`} options={[{ key: "any", label: w.dlAny }, ...sources]} picked={filter.source} onPick={(source) => onFilter({ ...filter, source })} />
          ) : null}
          {threats.length > 0
            ? bounds.map(({ bound, title }) => (
                <ChipSection
                  key={bound}
                  title={title}
                  testIDPrefix={`${testIDPrefix}-threat-${bound}`}
                  options={[null, ...threats].map((value) => ({ key: value, label: value == null ? w.dlAny : String(value) }))}
                  picked={filter.threat[bound] ?? null}
                  onPick={(value) => onFilter({ ...filter, threat: pickBound(filter.threat, bound, value) })}
                />
              ))
            : null}
          {traits.length > 0 ? (
            <ChipSection title={w.dlHeroTrait} testIDPrefix={`${testIDPrefix}-trait`} options={[null, ...traits].map((trait) => ({ key: trait, label: trait ?? w.dlAny }))} picked={filter.trait} onPick={(trait) => onFilter({ ...filter, trait })} />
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

// A heading over chips of which one is picked; a null key is Any.
function ChipSection<K extends string | number | null>({ title, testIDPrefix, options, picked, onPick }: { title: string; testIDPrefix: string; options: readonly { key: K; label: string; sphere?: string }[]; picked: K; onPick: (key: K) => void }) {
  return (
    <View className="mb-2">
      <Text accessibilityRole="header" className="mb-2 text-label text-inkLabel">
        {title}
      </Text>
      <View className="flex-row flex-wrap" accessibilityRole="radiogroup" accessibilityLabel={title}>
        {options.map(({ key, label, sphere }) => (
          <PaperChip key={key ?? "any"} testID={`${testIDPrefix}-${key ?? "any"}`} label={label} sphere={sphere} selected={picked === key} onPress={() => onPick(key)} />
        ))}
      </View>
    </View>
  );
}
