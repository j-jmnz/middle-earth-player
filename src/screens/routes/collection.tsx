import { FlashList } from "@shopify/flash-list";
import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";

import { setOwnership, unownedCodes } from "../../catalog/collection";
import { publisherName, setName } from "../data/fan-made";
import { collectionSource } from "../data/source-view";
import { BodyText, NavBar, Screen, ScreenTitle, Section, SourceControl, TextButton } from "../kit/chrome";
import { CollectionChooser } from "../collection/chooser";
import { FanMadePointer } from "../collection/fan-made-pointer";
import { OwnedRow } from "../collection/owned-row";
import { collectionPacks, collectionSets } from "../collection/sets";
import { collectionStore, useFanMadePacksOn, useNotOwned } from "../collection/store";
import { collectionColumns, collectionRows, collectionTally, entryLine, fanMadeRows, fanMadeTally, type CollectionRow } from "../collection/view";
import { useDatabases } from "../data/databases";
import { goBack } from "../nav/go-back";
import { useListGutter } from "../nav/list-gutter";
import { poolOf } from "../pool/cache";
import { fanMadeOffered } from "../pool/offered";
import { sunkSurface } from "../../ui/surfaces";
import { Text } from "../../ui/text";
import { columnsFor, PAGE_INSET, READABLE } from "../../ui/size-class";
import { useUiScale } from "../../ui/ui-scale";
import { useSizeClass } from "../../ui/use-size-class";
import { useWords } from "../../ui/words";
import { useTableTokens } from "../../ui/use-table-tokens";

// The narrowest a column of groups gets and the space between two, in logical points.
const COLUMN = 260;
const GAP = 16;

function setCodes(rows: readonly CollectionRow[]): string[] {
  return rows.flatMap((row) => (row.kind === "set" ? row.entry.codes : []));
}

function toggled(open: ReadonlySet<string>, id: string): ReadonlySet<string> {
  const next = new Set(open);
  if (!next.delete(id)) next.add(id);
  return next;
}

// The player's collection (docs/design-system.md, Collection): one list of what they can own that holds deck-legal cards, a switch
// each, under headings that scroll with it. A row of several packs unfolds them in place, each with its own switch; nothing here
// opens another screen. A switch saves at once.
export default function Collection() {
  const router = useRouter();
  const w = useWords();
  // Outside compact the groups stand in columns: two in a medium window, three beside a rail or sidebar, fewer where they would be
  // under COLUMN points wide.
  const list = useListGutter("wide", 0);
  const scale = useUiScale();
  const { rail, size } = useSizeClass();
  const t = useTableTokens();
  // Beside a rail or sidebar the rows start at the page inset, the Back button with them (docs/design-system.md, Tablets).
  const edge = PAGE_INSET * scale;
  const pad = list.rowPad;
  const gap = GAP * scale;
  const wide = size !== "compact";
  const room = Math.max(0, list.width - 2 * Math.max(list.inset, edge));
  const columns = wide ? Math.min(size === "medium" ? 2 : 3, columnsFor(room, COLUMN, GAP, scale)) : 1;
  const { catalog } = useDatabases();
  const { rows: pool, packs, fanMade } = poolOf(catalog);
  // The Official / Fan-made control, where the catalog holds a fan-made set and the app offers it (fanMadeShown). A fan-made set starts off; the save keeps the ones that are on.
  const sourced = fanMadeOffered(poolOf(catalog));
  const picked = collectionSource.useValue();
  const fan = sourced && picked === "Fan-made";
  const fanOnList = useFanMadePacksOn();
  const notOwnedList = useNotOwned();
  const notOwned = useMemo(() => new Set(notOwnedList), [notOwnedList]);
  const ownedCards = pool.length - useMemo(() => unownedCodes(pool, collectionPacks(), notOwned), [pool, notOwned]).size;
  const officialRows = useMemo(() => collectionRows(collectionSets(), pool, new Map(packs.map((pack) => [pack.code, pack.name])), w), [pool, packs, w]);
  const fanRows = useMemo(() => fanMadeRows(fanMade.packs, fanMade.rows, { publisherName, setName, notOfficial: w.notOfficialLine }, w), [fanMade, w]);
  const rows = fan ? fanRows : officialRows;
  // Every pack code of a side's rows: All and None switch them, and a new collection with nothing owned starts with the official ones off.
  const officialEvery = useMemo(() => setCodes(officialRows), [officialRows]);
  const fanEvery = useMemo(() => setCodes(fanRows), [fanRows]);
  const every = fan ? fanEvery : officialEvery;
  // Fan-made packs count as "not owned" while off, so one row draws and switches as an official one does.
  const fanOn = useMemo(() => new Set(fanOnList), [fanOnList]);
  const fanOff = useMemo(() => new Set(fanMade.packs.filter((pack) => !fanOn.has(pack.code)).map((pack) => pack.code)), [fanMade, fanOn]);
  const shownOff = fan ? fanOff : notOwned;
  const fanOnCount = fanMade.packs.length - fanOff.size;
  const share = fan ? fanOnCount / Math.max(1, fanMade.packs.length) : ownedCards / Math.max(1, pool.length);
  // The rows whose packs are unfolded: the screen's own, so it starts folded each time the screen opens.
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const extra = useMemo(() => ({ notOwned: shownOff, open }), [shownOff, open]);

  // A switch of the side shown: the official packs a player owns, or the fan-made sets they play.
  function switchSets(codes: readonly string[], owned: boolean): void {
    if (fan) collectionStore.getState().switchFanMade(codes, owned);
    else collectionStore.getState().switchPacks(codes, owned);
  }

  // `inColumn`: the row stands in a column, which holds the page's padding itself.
  function renderRow({ item }: { item: CollectionRow }, inColumn = false) {
    const cell = inColumn ? "" : "px-6";
    const pads = inColumn ? undefined : pad;
    if (item.kind === "heading") {
      return (
        <View className={`${cell} pb-1 pt-4`} style={pads}>
          <Section title={item.title} />
        </View>
      );
    }
    if (item.kind === "note") {
      return (
        <View className={`${cell} pb-1`} style={pads}>
          <BodyText testID="collection-not-official" tone="faint">
            {item.text}
          </BodyText>
        </View>
      );
    }
    const entry = item.entry;
    const ownership = setOwnership({ packs: entry.codes }, shownOff);
    return (
      <View className={cell} style={pads}>
        <OwnedRow
          testID={`collection-${entry.id}`}
          label={entry.label}
          detail={entryLine(entry, ownership, shownOff, w)}
          ownership={ownership}
          packs={entry.packs}
          notOwned={shownOff}
          open={open.has(entry.id)}
          onToggle={() => setOpen((before) => toggled(before, entry.id))}
          onSwitch={(owned) => switchSets(entry.codes, owned)}
          onSwitchPack={(code, owned) => switchSets([code], owned)}
        />
      </View>
    );
  }

  const head = (
    <View className="px-6 pb-1" style={wide ? { paddingHorizontal: 0, maxWidth: READABLE * scale } : pad}>
      {/* Beside a rail or sidebar the title stands beside Back, as on the other pushed screens. */}
      {rail ? null : (
        <View className="pt-1">
          <ScreenTitle>{w.coTitle}</ScreenTitle>
        </View>
      )}
      <BodyText tone="muted" className="mt-1">
        {fan ? w.coIntroFan : w.coIntro}
      </BodyText>
      <CollectionChooser every={officialEvery} />
      {sourced ? (
        <View className="mt-3">
          <SourceControl value={fan ? "Fan-made" : "Official"} onChange={(next) => collectionSource.set(next)} testIDPrefix="collection-source" />
        </View>
      ) : null}
      <View className="mt-3 flex-row items-center justify-between">
        <Text testID="collection-tally" className="shrink text-label text-muted">
          {fan ? fanMadeTally(fanOnCount, fanMade.packs.length, w) : collectionTally(ownedCards, pool.length, w)}
        </Text>
        <View className="flex-row">
          <TextButton testID="collection-all" label={w.coAll} tone="accent" small accessibilityLabel={fan ? w.coAllSets : w.coOwnAll} onPress={() => (fan ? switchSets(every, true) : collectionStore.getState().ownAll())} />
          <TextButton testID="collection-none" label={w.coNone} tone="accent" small accessibilityLabel={fan ? w.coNoSets : w.coOwnNone} onPress={() => (fan ? switchSets(every, false) : collectionStore.getState().ownNone(every))} />
        </View>
      </View>
      {/* The share of the pool owned, drawn; the tally says it in words. */}
      <View importantForAccessibility="no-hide-descendants" className="mt-1 overflow-hidden rounded-full" style={{ height: 4 * scale, ...sunkSurface(t) }}>
        <View className="h-full rounded-full bg-accent" style={{ width: `${100 * share}%` }} />
      </View>
    </View>
  );

  // While a fan-made set is on and none of its pictures is on the device: one button to Settings, Storage, where Download is.
  const pointer = fan ? <FanMadePointer pad={wide ? { paddingHorizontal: 0 } : pad} onOpen={() => router.push("/settings/storage")} /> : null;

  return (
    <Screen scene="calm" inset={false}>
      <View className="px-6" style={rail ? { paddingHorizontal: edge } : undefined}>
        <NavBar title={rail ? w.coTitle : undefined} backLabel={w.tabCards} backTestID="collection-back" onBack={() => goBack(router, "/cards")} />
      </View>
      <View className="min-h-0 flex-1" onLayout={list.onLayout}>
        {wide ? (
          <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
            <View className="pb-safe" style={pad ?? { paddingHorizontal: edge }}>
              {head}
              <View testID="collection-columns" className="flex-row items-start" style={{ gap }}>
                {collectionColumns(rows, columns).map((column, at) => (
                  <View key={at} className="min-w-0 flex-1">
                    {column.map((item, index) => (
                      <View key={item.kind === "set" ? item.entry.id : `${item.kind}-${index}`}>{renderRow({ item }, true)}</View>
                    ))}
                  </View>
                ))}
              </View>
              {pointer}
            </View>
          </ScrollView>
        ) : (
          <FlashList
            data={rows}
            keyExtractor={(item, index) => (item.kind === "heading" ? `heading-${item.title}` : item.kind === "note" ? `note-${index}` : item.entry.id)}
            getItemType={(item) => item.kind}
            renderItem={({ item }) => renderRow({ item })}
            ListHeaderComponent={head}
            ListFooterComponent={<View className="pb-safe">{pointer}</View>}
            extraData={extra}
            style={{ flex: 1 }}
          />
        )}
      </View>
    </Screen>
  );
}
