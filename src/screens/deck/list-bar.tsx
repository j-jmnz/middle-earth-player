import { useState } from "react";
import { ScrollView, View } from "react-native";

import { SearchField, Segmented, SphereMark, ToggleChip, markedSphere, sphereWord } from "../kit/chrome";
import { FilterButton } from "../pool/sheet-parts";
import { DeckFilterSheet } from "./filter-sheet";
import { StarGlyph } from "./favourite";
import { deckFilterCount, deckListFiltered, setDeckListView, useDeckListView, type DeckListFilter, type DeckListSource, type DeckListStatus } from "./list";
import { Text } from "../../ui/text";
import { useUiScale } from "../../ui/ui-scale";

// The deck list's search, Filter (the sheet of starting threat, hero trait and Applied only), Cards / List switch and filter chips,
// shared by the Decks tab and the briefing's deck picker. Favourites leads the chips once a deck is starred.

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

// A filter chip: a capsule, tinted when on. A sphere chip carries the sphere's icon, Favourites the star.
function FilterChip({ label, selected, onPress, sphere, star, testID }: { label: string; selected: boolean; onPress: () => void; sphere?: string; star?: boolean; testID: string }) {
  const mark = sphere ? markedSphere(sphere) : null;
  const leading = mark ? <SphereMark sphere={mark} size={12} /> : star ? <StarGlyph on={selected} size={13} /> : null;
  return <ToggleChip testID={testID} label={label} selected={selected} onPress={onPress} leading={leading} />;
}

export function DeckListBar({
  filter,
  onFilter,
  spheres,
  threats,
  traits,
  shown,
  total,
  fanMade,
  favourites,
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
  // A deck in the list holds a fan-made card (deckListHasFanMade): the chips Official only and With fan-made follow the sphere chips, so none of the others moves.
  fanMade: boolean;
  // A deck in the list is starred: the Favourites chip leads the chips.
  favourites: boolean;
  testIDPrefix?: string;
}) {
  const view = useDeckListView();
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
        {favourites || filter.favourites ? (
          <FilterChip testID={`${testIDPrefix}-favourites`} label="Favourites" star selected={filter.favourites} onPress={() => onFilter({ ...filter, favourites: !filter.favourites })} />
        ) : null}
        {STATUSES.map((status) => (
          <FilterChip
            key={status.key}
            testID={`${testIDPrefix}-status-${status.key}`}
            label={status.label}
            selected={filter.status === status.key}
            onPress={() => onFilter({ ...filter, status: status.key })}
          />
        ))}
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
      </ScrollView>
      <DeckFilterSheet open={open} filter={filter} threats={threats} traits={traits} onFilter={onFilter} onDismiss={() => setOpen(false)} testIDPrefix={testIDPrefix} />
      {deckListFiltered(filter) ? <Text testID={`${testIDPrefix}-count`} className="mt-2 text-label text-muted">{`${shown} of ${total} decks`}</Text> : null}
    </View>
  );
}
