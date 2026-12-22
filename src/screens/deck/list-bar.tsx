import { useState } from "react";
import { ScrollView, View } from "react-native";

import { SearchField, Segmented, SphereMark, ToggleChip, markedSphere } from "../kit/chrome";
import { FilterButton } from "../pool/sheet-parts";
import { DeckFilterSheet } from "./filter-sheet";
import { StarGlyph } from "./favourite";
import { deckFilterCount, deckListFiltered, setDeckListView, useDeckListView, type DeckListFilter, type DeckListSource, type DeckListStatus, type DeckListView } from "./list";
import { Text } from "../../ui/text";
import { sphereLabel } from "../kit/sphere-mark";
import { useWords, type Words } from "../../ui/words";
import { useUiScale } from "../../ui/ui-scale";
import { SEARCH_WIDTH } from "../../ui/size-class";
import { useSizeClass } from "../../ui/use-size-class";

// The deck list's search, Filter (the sheet of starting threat, hero trait and Applied only), Cards / List switch and filter chips,
// shared by the Decks tab and the briefing's deck picker. Favourites leads the chips, always there, so no chip moves when the first
// deck is starred or the last one unstarred.

const VIEWS = ["Cards", "List"] as const;
const statuses = (w: Words): { key: DeckListStatus; label: string }[] => [
  { key: "all", label: w.dlStatusAll },
  { key: "ready", label: w.dlStatusReady },
  { key: "unready", label: w.dlStatusNotReady },
];

const sources = (w: Words): { key: Exclude<DeckListSource, "any">; label: string }[] => [
  { key: "official", label: w.dlOfficialOnly },
  { key: "fan-made", label: w.dlWithFanMade },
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
  testIDPrefix = "decks",
  wrap,
  defaultView,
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
  testIDPrefix?: string;
  // The filter chips on as many lines as they need, not one row that scrolls sideways.
  wrap?: boolean;
  // The view shown until the player picks one.
  defaultView?: DeckListView;
}) {
  const view = useDeckListView(defaultView);
  const s = useUiScale();
  const w = useWords();
  const [open, setOpen] = useState(false);
  const { size, small } = useSizeClass();
  const compact = size === "compact";
  const search = <SearchField testID={`${testIDPrefix}-search`} value={filter.query} onChangeText={(query) => onFilter({ ...filter, query })} placeholder={w.dlSearch} accessibilityLabel={w.a11ySearchDecks} minWidth={160 * s} />;
  const chips = (
    <>
      <FilterChip testID={`${testIDPrefix}-favourites`} label={w.dlFavourites} star selected={filter.favourites} onPress={() => onFilter({ ...filter, favourites: !filter.favourites })} />
      {statuses(w).map((status) => (
        <FilterChip
          key={status.key}
          testID={`${testIDPrefix}-status-${status.key}`}
          label={status.label}
          selected={filter.status === status.key}
          onPress={() => onFilter({ ...filter, status: status.key })}
        />
      ))}
      {/* On a small phone these and the view are in the sheet. */}
      {small ? null : spheres.map((sphere) => (
        <FilterChip
          key={sphere.code}
          testID={`${testIDPrefix}-sphere-${sphere.code}`}
          label={sphereLabel(sphere.name, w)}
          sphere={sphere.code}
          selected={filter.sphere === sphere.code}
          onPress={() => onFilter({ ...filter, sphere: filter.sphere === sphere.code ? null : sphere.code })}
        />
      ))}
      {fanMade && !small
        ? sources(w).map((source) => (
            <FilterChip
              key={source.key}
              testID={`${testIDPrefix}-source-${source.key}`}
              label={source.label}
              selected={filter.source === source.key}
              onPress={() => onFilter({ ...filter, source: filter.source === source.key ? "any" : source.key })}
            />
          ))
        : null}
    </>
  );
  return (
    <View className="mt-2">
      <View className="flex-row flex-wrap items-center gap-2">
        {/* Outside compact the field is capped, so the bar's controls stand together at the start. */}
        {compact ? (
          search
        ) : (
          <View className="flex-row" style={{ width: SEARCH_WIDTH * s, maxWidth: "100%" }}>
            {search}
          </View>
        )}
        <FilterButton testID={`${testIDPrefix}-filter`} count={deckFilterCount(filter, small)} onPress={() => setOpen(true)} />
        {small ? null : <Segmented options={VIEWS} value={view} onChange={setDeckListView} testIDPrefix={`${testIDPrefix}-view`} accessibilityLabel={w.a11yDeckView} words={{ Cards: w.dlViewCards, List: w.dlViewList }} />}
      </View>
      {wrap ? (
        <View className="mt-2 flex-row flex-wrap gap-1.5">{chips}</View>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" className="-mx-6 mt-2 grow-0" contentContainerClassName="gap-1.5 px-6">
          {chips}
        </ScrollView>
      )}
      <DeckFilterSheet {...(small ? { spheres, sources: fanMade ? sources(w) : [], view } : {})} open={open} filter={filter} threats={threats} traits={traits} onFilter={onFilter} onDismiss={() => setOpen(false)} testIDPrefix={testIDPrefix} />
      {deckListFiltered(filter) ? <Text testID={`${testIDPrefix}-count`} className="mt-2 text-label text-muted">{w.dlShownOf({ shown, total })}</Text> : null}
    </View>
  );
}
