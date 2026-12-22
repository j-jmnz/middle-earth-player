// What the pool's filter holds (docs/design-system.md, Card pool), for the sheet (filter-sheet.tsx) and the column docked beside the
// grid in a large window (filter-column.tsx): sphere chips, then pack and trait choosers, a range chooser for each printed stat
// (pool/stats.ts), and the switches. The one holding it keeps which chooser is open, since its title names it.
import { FlashList } from "@shopify/flash-list";
import { useMemo } from "react";
import { Pressable, ScrollView, View, type StyleProp, type ViewStyle } from "react-native";

import { traitTokens } from "../../catalog/deck-save";
import { SettingSwitch, TextButton } from "../kit/chrome";
import { sphereLabel } from "../kit/sphere-mark";
import { typeOptions } from "./filter-rows";
import { useWords, type Words } from "../../ui/words";
import {
  packChooserRows,
  packDetail,
  POOL_SOURCES,
  traitChooserRows,
  withStatRange,
  type PackGroup,
  type PoolCard,
  toggleSphere,
  type PoolFilter,
} from "./filter";
import { pickBound, POOL_STATS, rangeWords, sortedBy, sortWords, statLabel, statOptions, type PoolSort, type PoolStat } from "./stats";
import { SortChoices } from "./sort-sheet";
import type { PoolView } from "./view";
import { PaperChip, StatMark } from "./sheet-parts";
import { withSound } from "../../ui/sound/sound";
import { Text } from "../../ui/text";

export type FilterRow = PoolCard & { typeName: string; sphereName: string | null };

export type Chooser = "sort" | "pack" | "trait" | PoolStat | null;

/** How the pool lists its cards, chosen with the filters where they are all in the sheet (a small phone). */
export type PoolOrder = { sort: PoolSort; view: PoolView };

export type FilterContent = {
  rows: readonly FilterRow[];
  groups: readonly PackGroup[];
  // The packs switched off while My collection is on: the chooser leaves them out. Null lists every pack.
  notOwned: ReadonlySet<string> | null;
  // Whether the collection leaves something out, so the My collection switch hides cards and is shown.
  collection: boolean;
  // The Messenger of the King heroes' chip is picked: the two switches that cannot narrow them are hidden.
  heroes: boolean;
  // Whether the Source choice is offered: the build holds a fan-made card and the app offers it (fanMadeShown).
  sources: boolean;
  filter: PoolFilter;
  onChange: (next: PoolFilter) => void;
};

/** The open chooser, or the filter's own rows in a scroll. `listHeight` is the pack and trait lists' height, `scrollStyle` the rows'. */
export function FilterChoices({
  chooser,
  onChooser,
  listHeight,
  scrollStyle,
  types = null,
  order = null,
  onOrder,
  sphereRow = true,
  rows,
  groups,
  notOwned,
  collection,
  heroes,
  sources,
  filter,
  onChange,
}: FilterContent & {
  chooser: Chooser;
  onChooser: (next: Chooser) => void;
  listHeight: number;
  scrollStyle: StyleProp<ViewStyle>;
  // The card types to choose from here, or null where the pool's type chips choose them.
  types?: readonly { code: string; name: string }[] | null;
  // The order and the view, over the filters; null where the pool has its own Sort and Grid / List.
  order?: PoolOrder | null;
  onOrder?: (next: PoolOrder) => void;
  // False where the pool's own sphere toggles stand beside these filters.
  sphereRow?: boolean;
}) {
  const w = useWords();
  const spheres = useMemo(() => sphereChoices(rows, w), [rows, w]);
  const traits = useMemo(() => traitChoices(rows), [rows]);
  if (chooser === "sort") {
    return (
      <ScrollView style={scrollStyle} keyboardShouldPersistTaps="handled">
        <TextButton testID="pool-chooser-back" label={w.plBack} tone="ink" onPress={() => onChooser(null)} />
        {order ? <SortChoices sort={order.sort} onChange={(sort) => onOrder?.({ ...order, sort })} /> : null}
      </ScrollView>
    );
  }
  if (chooser === "pack") {
    return (
      <OptionList
        rows={packChooserRows(groups, notOwned, w)}
        listHeight={listHeight}
        onBack={() => onChooser(null)}
        onPick={(row) => {
          onChange({ ...filter, pack: row.pack });
          onChooser(null);
        }}
      />
    );
  }
  if (chooser === "trait") {
    return (
      <OptionList
        rows={traitChooserRows(traits, w)}
        listHeight={listHeight}
        onBack={() => onChooser(null)}
        onPick={(row) => {
          onChange({ ...filter, trait: row.key === "any" ? null : row.label });
          onChooser(null);
        }}
      />
    );
  }
  return (
    <ScrollView style={scrollStyle} keyboardShouldPersistTaps="handled">
      {chooser === null ? (
        <>
          {order ? <OrderRows order={order} onOrder={onOrder} onChoose={onChooser} /> : null}
          <FilterBody
            filter={filter}
            spheres={sphereRow ? spheres : null}
            groups={groups}
            collection={collection}
            heroes={heroes}
            sources={sources}
            types={types}
            onChange={onChange}
            onChoose={onChooser}
          />
        </>
      ) : (
        <StatChooser
          stat={chooser}
          filter={filter}
          rows={rows}
          onChange={onChange}
          onBack={() => onChooser(null)}
        />
      )}
    </ScrollView>
  );
}

// `opens` is a row that opens a list of choices (its hint says so); the rows in that list pick one.
function OptionRow({ label, detail, spoken, onPress, stat, opens = false, testID }: { label: string; detail: string; spoken?: string; onPress: () => void; stat?: PoolStat; opens?: boolean; testID?: string }) {
  const w = useWords();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={spoken}
      accessibilityHint={opens ? w.a11yOpensChoice : undefined}
      onPress={withSound(onPress, "ui.confirm")}
      className="min-h-14 flex-row items-center justify-between"
    >
      <View className="flex-row items-center gap-2">
        {stat ? <StatMark stat={stat} size={16} tint="ink" /> : null}
        <Text className="text-body text-ink">{label}</Text>
      </View>
      <Text className="ml-3 shrink text-label text-inkMuted" numberOfLines={1}>
        {detail}
      </Text>
    </Pressable>
  );
}

// Sort, a row that opens its choices, then Grid or List.
function OrderRows({ order, onOrder, onChoose }: { order: PoolOrder; onOrder?: (next: PoolOrder) => void; onChoose: (chooser: "sort") => void }) {
  const w = useWords();
  const views = [
    { view: "Grid", label: w.plViewGrid },
    { view: "List", label: w.dlViewList },
  ] as const;
  return (
    <View className="mb-3">
      <OptionRow testID="pool-sort" opens label={w.plSort} detail={sortedBy(order.sort, w)} spoken={sortWords(order.sort, w)} onPress={() => onChoose("sort")} />
      <View className="flex-row gap-2" accessibilityRole="radiogroup" accessibilityLabel={w.a11yCardView}>
        {views.map(({ view, label }) => (
          <PaperChip key={view} stretch testID={`pool-view-${view.toLowerCase()}`} label={label} selected={order.view === view} onPress={() => onOrder?.({ ...order, view })} />
        ))}
      </View>
    </View>
  );
}

export function chooserTitle(chooser: Chooser, w: Words): string {
  if (chooser === "sort") return w.plSort;
  if (chooser === "pack") return w.plPackOrCycle;
  if (chooser === "trait") return w.plTrait;
  if (chooser === null) return w.plFilter;
  return statLabel(chooser, w);
}

function FilterBody({
  filter,
  spheres,
  groups,
  collection,
  heroes,
  sources,
  types,
  onChange,
  onChoose,
}: {
  filter: PoolFilter;
  spheres: { code: string; name: string }[] | null;
  groups: readonly PackGroup[];
  collection: boolean;
  heroes: boolean;
  sources: boolean;
  types: readonly { code: string; name: string }[] | null;
  onChange: (next: PoolFilter) => void;
  onChoose: (chooser: Exclude<Chooser, null>) => void;
}) {
  const w = useWords();
  return (
    <View>
      {types ? (
        <>
          <Text accessibilityRole="header" className="mb-2 text-label text-inkLabel">
            {w.plCardType}
          </Text>
          <View className="mb-3 flex-row flex-wrap" accessibilityRole="radiogroup" accessibilityLabel={w.plCardType}>
            {typeOptions(types, w).map((type) => (
              <PaperChip key={type.code ?? "all"} testID={`pool-sheet-type-${type.code ?? "all"}`} label={type.name} selected={filter.typeCode === type.code} onPress={() => onChange({ ...filter, typeCode: type.code })} />
            ))}
          </View>
        </>
      ) : null}
      {sources && !heroes ? (
        <>
          <Text accessibilityRole="header" className="mb-2 text-label text-inkLabel">
            {w.sourceLabel}
          </Text>
          <View className="mb-3 flex-row flex-wrap" accessibilityRole="radiogroup" accessibilityLabel={w.sourceLabel}>
            {POOL_SOURCES.map((source) => (
              <PaperChip key={source} testID={`pool-source-${source.toLowerCase()}`} label={source === "Official" ? w.groupOfficial : source === "Fan-made" ? w.groupFanMade : w.plSourceBoth} selected={filter.source === source} onPress={() => onChange({ ...filter, source })} />
            ))}
          </View>
        </>
      ) : null}
      {spheres ? (
        <>
        <Text accessibilityRole="header" className="mb-2 text-label text-inkLabel">
          {w.plSphere}
        </Text>
        {/* Each chip turns its sphere on or off: a card in any sphere that is on stays. */}
        <View className="flex-row flex-wrap" accessibilityLabel={w.plSphere}>
          {spheres.map((sphere) => (
            <PaperChip
              key={sphere.code}
              testID={`pool-sheet-sphere-${sphere.code}`}
              label={sphere.name}
              sphere={sphere.code}
              multiple
              selected={filter.spheres.includes(sphere.code)}
              onPress={() => onChange({ ...filter, spheres: toggleSphere(filter.spheres, sphere.code) })}
            />
          ))}
        </View>
        </>
      ) : null}
      <View className="mt-1" />
      <OptionRow opens label={w.plPackOrCycle} detail={packDetail(filter, groups, w)} onPress={() => onChoose("pack")} />
      <OptionRow opens label={w.plTrait} detail={filter.trait ?? w.dlAny} onPress={() => onChoose("trait")} />
      {POOL_STATS.map((stat) => (
        <OptionRow key={stat.key} testID={`pool-stat-${stat.key}`} opens label={statLabel(stat.key, w)} stat={stat.key} detail={rangeWords(filter.stats[stat.key], w)} onPress={() => onChoose(stat.key)} />
      ))}
      <SettingSwitch surface="paper" roomy label={w.plUnique} value={filter.unique} onChange={(unique) => onChange({ ...filter, unique })} testID="pool-unique" />
      {/* The Messenger of the King heroes are never played: what the app applies and what the player owns do not narrow them. */}
      {heroes ? null : (
        <SettingSwitch surface="paper" roomy label={w.dlAppliedOnly} detail={w.plAppliedOnlyDetail} value={filter.activeText} onChange={(activeText) => onChange({ ...filter, activeText })} testID="pool-active-text" />
      )}
      {collection && !heroes ? (
        <SettingSwitch surface="paper" roomy label={w.plMyCollection} detail={w.plMyCollectionDetail} value={filter.owned} onChange={(owned) => onChange({ ...filter, owned })} testID="pool-my-collection" />
      ) : null}
    </View>
  );
}

function OptionList<T extends { key: string; label: string; detail: string }>({
  rows,
  listHeight,
  onPick,
  onBack,
}: {
  rows: readonly T[];
  listHeight: number;
  onPick: (row: T) => void;
  onBack: () => void;
}) {
  const w = useWords();
  return (
    <View style={{ height: listHeight }}>
      <TextButton testID="pool-chooser-back" label={w.plBack} tone="ink" onPress={onBack} />
      <FlashList
        data={rows}
        keyExtractor={(item) => item.key}
        style={{ flex: 1 }}
        renderItem={({ item }) =>
          item ? <OptionRow label={item.label} detail={item.detail} onPress={() => onPick(item)} /> : null
        }
      />
    </View>
  );
}

// One stat's range: an "At least" row and an "At most" row of chips, Any first, then each value the pool prints. Both picks stay
// open together; Back returns to the sheet. A pick past the other bound moves that bound with it (pickBound).
function StatChooser({
  stat,
  filter,
  rows,
  onChange,
  onBack,
}: {
  stat: PoolStat;
  filter: PoolFilter;
  rows: readonly FilterRow[];
  onChange: (next: PoolFilter) => void;
  onBack: () => void;
}) {
  const values = useMemo(() => statOptions(rows, stat), [rows, stat]);
  const range = filter.stats[stat];
  const w = useWords();
  const label = statLabel(stat, w);
  const bounds = [
    { bound: "min", title: w.plAtLeast },
    { bound: "max", title: w.plAtMost },
  ] as const;
  return (
    <View>
      <TextButton testID="pool-chooser-back" label={w.plBack} tone="ink" onPress={onBack} />
      {bounds.map(({ bound, title }) => {
        const picked = range?.[bound] ?? null;
        return (
          <View key={bound} className="mt-3">
            <Text accessibilityRole="header" className="mb-2 text-label text-inkLabel">
              {title}
            </Text>
            <View className="flex-row flex-wrap" accessibilityRole="radiogroup" accessibilityLabel={w.a11yRangeOf({ label, bound: title })}>
              {[null, ...values].map((value) => (
                <PaperChip
                  key={value ?? "any"}
                  testID={`pool-${stat}-${bound}-${value ?? "any"}`}
                  label={value == null ? w.dlAny : String(value)}
                  selected={picked === value}
                  onPress={() => onChange(withStatRange(filter, stat, pickBound(range, bound, value)))}
                />
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
}

export function sphereChoices(rows: readonly FilterRow[], w: Words): { code: string; name: string }[] {
  const order = ["leadership", "tactics", "spirit", "lore", "fellowship", "baggins", "neutral"];
  const byCode = new Map<string, string>();
  for (const row of rows) {
    if (!row.sphereCode || byCode.has(row.sphereCode)) continue;
    byCode.set(row.sphereCode, sphereLabel(row.sphereName, w));
  }
  const known = order.filter((code) => byCode.has(code)).map((code) => ({ code, name: byCode.get(code) ?? code }));
  const rest = [...byCode.entries()]
    .filter(([code]) => !order.includes(code))
    .map(([code, name]) => ({ code, name }));
  return [...known, ...rest];
}

function traitChoices(rows: readonly FilterRow[]): string[] {
  const tokens = new Set<string>();
  for (const row of rows) {
    for (const token of traitTokens(row.traits)) tokens.add(token);
  }
  return [...tokens].sort((left, right) => left.localeCompare(right));
}
