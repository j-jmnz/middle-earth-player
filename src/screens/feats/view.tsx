// The Feats screen (docs/design-system-feats.md, Feats screen): a pushed route with Back, a two-part control (Feats, Achievements), a search field, two filter rows, and a FlashList of flat items (items.ts): Latest, a section
// for each tier with its shelf of earned feats and its rows of feats not earned, Show more, the closed Nightmare row, Clear filters. A press on a feat opens its sheet. What it reads is read on focus (read.ts); the
// filters are the module store of filters.ts and last while the app runs. Nothing here counts what is left or sorts by what is nearest.
import { FlashList } from "@shopify/flash-list";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useEffectEvent, useState } from "react";
import { useWindowDimensions, View } from "react-native";

import { FEAT_BY_ID, FEATS, type Feat, type Tier } from "../../campaign/feats/catalogue";
import { announce } from "../../ui/announce";
import { Segmented } from "../../ui/segmented";
import { useSizeClass } from "../../ui/use-size-class";
import { scenarioName } from "../data/campaign-data";
import { cardNames } from "../data/card-names";
import { useDatabases } from "../data/databases";
import { heroOfCatalog, setPrintedTick } from "../data/feat-store";
import { BodyText, NavBar, Screen, SearchField, TextButton } from "../kit/chrome";
import { goBack } from "../nav/go-back";
import { useListGutter } from "../nav/list-gutter";
import { clearFilters, endFolds, expandTier, openNightmare, setKind, setShow, useFilters } from "./filters";
import { FilterRows } from "./filter-rows";
import { featItems, ROWS_SHOWN, shownCount, type FeatItem } from "./items";
import { PrintedLists } from "./printed-lists";
import { printedSheets } from "./printed-words";
import { NO_FEATS, readFeats, type FeatsData } from "./read";
import { CELL_WIDTH, ClosedNightmare, FeatRow, LatestRow, SectionHead, ShelfLine } from "./rows";
import { isSearching, lineCount, noFeatMatch, resultAnnouncement, searchSheets } from "./search";
import { FeatSheet } from "./sheet";
import { aheadModel, earnedModel, type SheetModel } from "./sheet-model";
import { EMPTY_LATEST, moreLabel, moreWords, NO_MATCH } from "./words";

const PARTS = ["Feats", "Achievements"] as const;
// How long the field rests before the number of matches is announced.
const ANNOUNCE_AFTER_MS = 700;
type PartWord = (typeof PARTS)[number];

const featOf = (id: string): Feat | undefined => FEAT_BY_ID.get(id);

/** The Feats route. */
export function FeatsView() {
  const router = useRouter();
  const list = useListGutter();
  const { catalog, user } = useDatabases();
  const { s, width } = useSizeClass();
  const { fontScale } = useWindowDimensions();
  const filters = useFilters();
  const [data, setData] = useState<FeatsData>(NO_FEATS);
  const [part, setPart] = useState<PartWord>("Feats");
  const [sheet, setSheet] = useState<SheetModel | null>(null);
  // What the player typed; it ends when the screen is left.
  const [query, setQuery] = useState("");
  const [listWidth, setListWidth] = useState(width - 48);
  // The tier whose Show more was just pressed: the first row it added takes a screen reader's focus.
  const [opened, setOpened] = useState<Tier | null>(null);

  // Read when the screen is shown; the folds (Show more, the opened Nightmare row) end when it is left.
  useFocusEffect(
    useCallback(() => {
      setData(readFeats(catalog, user));
      return () => {
        endFolds();
        setOpened(null);
        setSheet(null);
        setQuery("");
      };
    }, [catalog, user]),
  );

  const columns = Math.max(2, Math.floor((listWidth - 2 * list.inset) / (CELL_WIDTH * s * fontScale)));
  const items = featItems({ catalogue: FEATS, earnedOrder: data.order, show: filters.show, kind: filters.kind, columns, expanded: filters.expanded, nightmareOpen: filters.nightmareOpen, nightmareWon: data.nightmareWon, query });

  // A press on a feat builds its sheet from what the screen read: the record of an earned feat, the progress of one not earned.
  const open = (feat: Feat) => {
    const row = data.earned.get(feat.id);
    if (!row) {
      setSheet(aheadModel(feat, data.progress.get(feat.id)));
      return;
    }
    const run = row.runId == null ? null : (data.runs.get(row.runId) ?? null);
    const names = cardNames(catalog, run?.heroes.flat() ?? []);
    setSheet(earnedModel(feat, row.earnedAt, run, run != null, scenarioName, (code) => names.get(code) ?? code));
  };

  const renderItem = ({ item }: { item: FeatItem }) => {
    switch (item.type) {
      case "latest": {
        const feat = featOf(item.featId);
        const row = data.earned.get(item.featId);
        if (!feat || !row) return null;
        const run = row.runId == null ? undefined : data.runs.get(row.runId);
        return (
          <View className="pb-2">
            <LatestRow feat={feat} at={row.earnedAt} scenario={run ? scenarioName(run.scenarioId) : null} onPress={() => open(feat)} />
          </View>
        );
      }
      case "none":
        return (
          <BodyText tone="muted" className="pb-2" testID="feats-latest-none">
            {EMPTY_LATEST}
          </BodyText>
        );
      case "head":
        return <SectionHead tier={item.tier} earned={item.earned} />;
      case "shelf":
        return <ShelfLine feats={item.featIds.flatMap((id) => featOf(id) ?? [])} columns={columns} onOpen={open} />;
      case "row": {
        const feat = featOf(item.featId);
        if (!feat) return null;
        return (
          <View className="pb-1.5" style={item.at === 0 && item.afterShelf ? { paddingTop: 10 * s } : undefined}>
            <FeatRow feat={feat} progress={data.progress.get(feat.id)} focus={opened === item.tier && item.at === ROWS_SHOWN} onPress={() => open(feat)} />
          </View>
        );
      }
      case "more":
        return (
          <View className="items-center">
            <TextButton tone="accent" testID={`feats-more-${item.tier}`} label={moreWords(item.count)} accessibilityLabel={moreLabel(item.count, item.tier)} onPress={() => {
                setOpened(item.tier);
                expandTier(item.tier);
              }} />
          </View>
        );
      case "closed":
        return <ClosedNightmare onOpen={openNightmare} />;
      case "empty":
        return (
          <BodyText tone="muted" className="pt-2 text-center" testID="feats-empty">
            {isSearching(query) ? noFeatMatch(query) : NO_MATCH}
          </BodyText>
        );
      case "clear":
        return (
          <View className="items-center pt-1">
            <TextButton tone="accent" testID="feats-clear" label="Clear filters" onPress={clearFilters} />
          </View>
        );
    }
  };

  // A tick of a line the app cannot decide: written, the feats judged again (Keeper of the Lists reads it), and the screen read again.
  const tick = (id: string, on: boolean) => {
    setPrintedTick(user, heroOfCatalog(catalog, [...data.runs.values()].flatMap((run) => run.heroes.flat())), id, on);
    setData(readFeats(catalog, user));
  };

  const lists = part === "Achievements";
  const sheets = searchSheets(printedSheets(data.printedDone, data.reached), query);
  const found = lists ? lineCount(sheets) : shownCount(items);
  // A polite line with the number of matches, once the player stops typing.
  const sayFound = useEffectEvent(() => announce(resultAnnouncement(lists ? "achievement" : "feat", found)));
  useEffect(() => {
    if (!isSearching(query)) return;
    const timer = setTimeout(sayFound, ANNOUNCE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [query]);
  return (
    <Screen testID="feats" scene="calm">
      <NavBar onBack={() => goBack(router, "/")} backTestID="feats-back" title="Feats" />
      <View
        className="min-h-0 flex-1"
        testID="feats-list"
        onLayout={(event) => {
          setListWidth(event.nativeEvent.layout.width);
          list.onLayout(event);
        }}
      >
        <FlashList
          data={lists ? [] : items}
          extraData={{ data, columns, filters, query }}
          keyboardShouldPersistTaps="handled"
          keyExtractor={(item) => item.id}
          getItemType={(item) => item.type}
          style={{ flex: 1 }}
          contentContainerStyle={list.contentContainerStyle}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            <View>
              <View className="pb-1 pt-1">
                <Segmented options={PARTS} value={part} onChange={setPart} testIDPrefix="feats-part" testIDs={{ Feats: "feats-part-feats", Achievements: "feats-part-lists" }} accessibilityLabel="Part" stretch />
              </View>
              <View className="flex-row pb-1 pt-1">
                <SearchField
                  testID="feats-search"
                  value={query}
                  onChangeText={setQuery}
                  placeholder={lists ? "Search achievements" : "Search feats"}
                  accessibilityLabel={lists ? "Search achievements" : "Search feats"}
                  accessibilityHint={lists ? "Finds an achievement by its printed name or text" : "Finds a feat by its name or what it asks"}
                />
              </View>
              {lists ? null : <FilterRows show={filters.show} kind={filters.kind} onShow={setShow} onKind={setKind} />}
            </View>
          }
          ListFooterComponent={<View className="pb-safe" />}
          ListEmptyComponent={lists ? <PrintedLists sheets={sheets} query={query} onTick={tick} /> : null}
          renderItem={renderItem}
        />
      </View>
      {sheet ? (
        <FeatSheet
          model={sheet}
          onClose={() => setSheet(null)}
          onHistory={(history) => {
            setSheet(null);
            router.push({ pathname: "/history", params: { kind: history.kind, game: history.refId } });
          }}
        />
      ) : null}
    </Screen>
  );
}
