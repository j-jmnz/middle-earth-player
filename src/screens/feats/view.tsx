// The first level of the Feats screen (docs/design-system-feats.md, Feats screen): a pushed route with Back, a two-part control (Feats, Achievements), a search field and, under it, the Cabinet: Latest (the last four
// feats earned) and one tile for each family. A tile opens the family's page (family-view.tsx). While a query is in the field the tiles and Latest give way to the feats it finds in every family, grouped by
// family. A press on a feat opens its sheet. What it reads is read on focus (read.ts). Each family counts its own feats earned and nothing counts across them.
import { FlashList } from "@shopify/flash-list";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useEffectEvent, useState } from "react";
import { View } from "react-native";

import type { PrintedList } from "../../campaign/achievements/catalogue";
import { FEAT_BY_ID, FEATS, type Feat, type Tier } from "../../campaign/feats/catalogue";
import type { ShareFields } from "../../campaign/feats/share/fields";
import { announce } from "../../ui/announce";
import { Segmented } from "../../ui/segmented";
import { useUiScale } from "../../ui/ui-scale";
import { campaignOf } from "../data/campaign-data";
import { useDatabases } from "../data/databases";
import { heroOfCatalog, setPrintedTick } from "../data/feat-store";
import { BodyText, NavBar, Screen, SearchField } from "../kit/chrome";
import { goBack } from "../nav/go-back";
import { useListGutter } from "../nav/list-gutter";
import { familyTiles, latestIds, resultCount, resultGroups, resultItems, type GridItem } from "./cabinet";
import { CellLine, FamilyHead } from "./cells";
import { PrintedLists } from "./printed-lists";
import { printedSheets, type PrintedRow } from "./printed-words";
import { isSearching, lineCount, noFeatMatch, resultAnnouncement, searchSheets } from "./search";
import { printedFields } from "./share/share-fields";
import { ShareSheet } from "./share/share-sheet";
import { FeatSheetHost } from "./sheet-host";
import { LatestStrip, TileGrid } from "./tiles";
import { useFeats } from "./use-feats";

const PARTS = ["Feats", "Achievements"] as const;
// How long the field rests before the number of matches is announced.
const ANNOUNCE_AFTER_MS = 700;
type PartWord = (typeof PARTS)[number];

/** The Feats route, first level. */
export function FeatsView() {
  const router = useRouter();
  const list = useListGutter();
  const s = useUiScale();
  const { catalog, user } = useDatabases();
  const feats = useFeats();
  const { data, earnedAt } = feats;
  const [part, setPart] = useState<PartWord>("Feats");
  // What the player typed; it ends when the screen is left.
  const [query, setQuery] = useState("");
  // The card a done line shares; it ends when the screen is left.
  const [shared, setShared] = useState<ShareFields | null>(null);
  useFocusEffect(
    useCallback(
      () => () => {
        setQuery("");
        setShared(null);
      },
      [],
    ),
  );

  const lists = part === "Achievements";
  const searching = !lists && isSearching(query);
  const groups = resultGroups(FEATS, query, earnedAt);
  const items = searching ? resultItems(groups) : [];
  const sheets = searchSheets(printedSheets(data.printedDone, data.reached), query);
  const found = lists ? lineCount(sheets) : resultCount(groups);
  const latest = latestIds(data.order, earnedAt).flatMap((id) => {
    const feat: Feat | undefined = FEAT_BY_ID.get(id);
    const at = earnedAt.get(id);
    return feat && at != null ? [{ feat, at }] : [];
  });
  const tiles = familyTiles(FEATS, data.order);
  const openFamily = (tier: Tier) => router.push({ pathname: "/feats/[tier]", params: { tier } });

  // Share on a done line: the card of the printed achievement, with its list and campaign.
  // A line with no date is left out of the Share buttons (canShare), so the card never prints a made-up day.
  const canShare = (id: string) => data.printedAt.has(id);
  const share = (row: PrintedRow, list: PrintedList) => {
    const at = data.printedAt.get(row.id);
    if (at !== undefined) setShared(printedFields(row, list, campaignOf(list.campaignId)?.name ?? null, at));
  };

  // A tick of a line the app cannot decide: written, the feats judged again (Keeper of the Lists reads it), and the screen read again.
  const tick = (id: string, on: boolean) => {
    setPrintedTick(user, heroOfCatalog(catalog, [...data.runs.values()].flatMap((run) => run.heroes.flat())), id, on);
    feats.reread();
  };

  // A polite line with the number of matches, once the player stops typing or the part changes under a query.
  const sayFound = useEffectEvent(() => announce(resultAnnouncement(lists ? "achievement" : "feat", found)));
  useEffect(() => {
    if (!isSearching(query)) return;
    const timer = setTimeout(sayFound, ANNOUNCE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [query, part]);

  const renderItem = ({ item }: { item: GridItem }) => (item.type === "head" ? <FamilyHead tier={item.tier} /> : <CellLine cells={item.cells} onOpen={(cell) => feats.open(cell.feat)} />);
  const empty = lists ? (
    <PrintedLists sheets={sheets} query={query} onTick={tick} onShare={share} canShare={canShare} />
  ) : searching ? (
    <BodyText tone="muted" className="pt-2 text-center" testID="feats-empty">
      {noFeatMatch(query)}
    </BodyText>
  ) : (
    <View testID="feats-cabinet" style={{ gap: 4 * s }}>
      <LatestStrip feats={latest} onOpen={feats.open} />
      <TileGrid tiles={tiles} onOpen={openFamily} />
    </View>
  );
  return (
    <Screen testID="feats" scene="calm">
      <NavBar onBack={() => goBack(router, "/")} backTestID="feats-back" title="Feats" />
      <View className="min-h-0 flex-1" testID="feats-list" onLayout={list.onLayout}>
        <FlashList
          data={items}
          extraData={{ data, query, part }}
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
              <View className="flex-row pb-2 pt-1">
                <SearchField
                  testID="feats-search"
                  value={query}
                  onChangeText={setQuery}
                  placeholder={lists ? "Search achievements" : "Search feats"}
                  accessibilityLabel={lists ? "Search achievements" : "Search feats"}
                  accessibilityHint={lists ? "Finds an achievement by its printed name or text" : "Finds a feat by its name or what it asks"}
                />
              </View>
            </View>
          }
          ListFooterComponent={<View className="pb-safe" />}
          ListEmptyComponent={items.length === 0 ? empty : null}
          renderItem={renderItem}
        />
      </View>
      {feats.sheet ? <FeatSheetHost model={feats.sheet} onClose={feats.closeSheet} /> : null}
      {shared ? <ShareSheet fields={shared} onClose={() => setShared(null)} /> : null}
    </Screen>
  );
}
