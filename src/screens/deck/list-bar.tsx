import { useState } from "react";
import { ScrollView, View } from "react-native";

import { SearchField, Segmented, SphereMark, ToggleChip, markedSphere, sphereWord } from "../kit/chrome";
import { useFanMadeOffered } from "../pool/offered";
import { FilterButton } from "../pool/sheet-parts";
import { DeckFilterSheet } from "./filter-sheet";
import { deckFilterCount, deckListFiltered, setDeckListView, useDeckListView, type DeckListFilter, type DeckListSource, type DeckListStatus } from "./list";
import { Text } from "../../ui/text";
import { useUiScale } from "../../ui/ui-scale";

// The deck list's search, Filter (the sheet of starting threat, hero trait and Applied only), Cards / List switch and filter chips,
// shared by the Decks tab and the briefing's deck picker.

const VIEWS = ["Cards", "List"] as const;
const STATUSES: { key: DeckListStatus; label: string }[] = [
  { key: "all", label: "All" },
  { key: "ready", label: "Ready" },
  { key: "unready", label: "Not ready" },
];

const SOURCES: { key: Exclude<DeckListSource, "any">; label: string }[] = [
  { key: "official", label: "Official only" },
  { key: "fan-made", label: "With fan-made" },
];

// A filter chip: a capsule, tinted when on. A sphere chip carries the sphere's icon.
function FilterChip({ label, selected, onPress, sphere, testID }: { label: string; selected: boolean; onPress: () => void; sphere?: string; testID: string }) {
  const mark = sphere ? markedSphere(sphere) : null;
  return <ToggleChip testID={testID} label={label} selected={selected} onPress={onPress} leading={mark ? <SphereMark sphere={mark} size={12} /> : null} />;
}

export function DeckListBar({
  filter,
  onFilter,
  spheres,
  threats,
  traits,
  shown,
  total,
  testIDPrefix = "decks",
}: {
  filter: DeckListFilter;
  onFilter: (next: DeckListFilter) => void;
  spheres: { code: string; name: string }[];
  // The listed decks' starting threats and hero traits: the Filter sheet's chips (deckListThreats, deckListTraits).
  threats: readonly number[];
  traits: readonly string[];
  // How many decks the filter keeps, of how many: "1 of 2 decks" while a filter is on.
  shown: number;
  total: number;
  testIDPrefix?: string;
}) {
  const view = useDeckListView();
  // The chips Official only and With fan-made are offered where the catalog holds fan-made cards and the app offers them.
  const fanMade = useFanMadeOffered();
  const s = useUiScale();
  const [open, setOpen] = useState(false);
  return (
    <View className="mt-2">
      <View className="flex-row flex-wrap items-center gap-2">
        <SearchField testID={`${testIDPrefix}-search`} value={filter.query} onChangeText={(query) => onFilter({ ...filter, query })} placeholder="Search" accessibilityLabel="Search decks or heroes" minWidth={160 * s} />
        <FilterButton testID={`${testIDPrefix}-filter`} count={deckFilterCount(filter)} onPress={() => setOpen(true)} />
        <Segmented options={VIEWS} value={view} onChange={setDeckListView} testIDPrefix={`${testIDPrefix}-view`} accessibilityLabel="Deck view" />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" className="-mx-6 mt-2 grow-0" contentContainerClassName="gap-1.5 px-6">
        {STATUSES.map((status) => (
          <FilterChip
            key={status.key}
            testID={`${testIDPrefix}-status-${status.key}`}
            label={status.label}
            selected={filter.status === status.key}
            onPress={() => onFilter({ ...filter, status: status.key })}
          />
        ))}
        {fanMade
          ? SOURCES.map((source) => (
              <FilterChip
                key={source.key}
                testID={`${testIDPrefix}-source-${source.key}`}
                label={source.label}
                selected={filter.source === source.key}
                onPress={() => onFilter({ ...filter, source: filter.source === source.key ? "any" : source.key })}
              />
            ))
          : null}
        {spheres.map((sphere) => (
          <FilterChip
            key={sphere.code}
            testID={`${testIDPrefix}-sphere-${sphere.code}`}
            label={sphereWord(sphere.name)}
            sphere={sphere.code}
            selected={filter.sphere === sphere.code}
            onPress={() => onFilter({ ...filter, sphere: filter.sphere === sphere.code ? null : sphere.code })}
          />
        ))}
      </ScrollView>
      <DeckFilterSheet open={open} filter={filter} threats={threats} traits={traits} onFilter={onFilter} onDismiss={() => setOpen(false)} testIDPrefix={testIDPrefix} />
      {deckListFiltered(filter) ? <Text testID={`${testIDPrefix}-count`} className="mt-2 text-label text-muted">{`${shown} of ${total} decks`}</Text> : null}
    </View>
  );
}
