// The first level of the Feats screen (docs/design-system-feats.md, Feats screen): a pushed route with Back, a two-part control (Feats, Achievements), a search field and, under it, the Cabinet: Latest (the last four
// feats earned) and one tile for each family. A tile opens the family's page (family-view.tsx). While a query is in the field the tiles and Latest give way to the feats it finds in every family, grouped by
// family. A press on a feat opens its sheet. What it reads is read on focus (read.ts). Each family counts its own feats earned and nothing counts across them. An expanded window lays the same state out in two
// panes (wide.tsx, Wide screens): the families on the left, the selected one on the right, with no push.
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useEffectEvent, useState } from "react";
import { View } from "react-native";

import type { PrintedList } from "../../campaign/achievements/catalogue";
import { FEAT_BY_ID, FEATS, TIERS, type Feat, type Tier } from "../../campaign/feats/catalogue";
import type { ShareInput } from "./share/share-fields";
import { announce } from "../../ui/announce";
import { useWords, wordsNow } from "../../ui/words";
import { Segmented } from "../../ui/choices/segmented";
import { useUiScale } from "../../ui/ui-scale";
import { fieldCap, paneWidths, PAGE_INSET, roomWidth } from "../../ui/size-class";
import { useSizeClass } from "../../ui/use-size-class";
import { campaignOf } from "../data/campaign-data";
import { useDatabases } from "../data/databases";
import { heroOfCatalog, setPrintedTick } from "../data/feat-store";
import { BodyText, Label, NavBar, Screen, SearchField } from "../kit/chrome";
import { goBack } from "../nav/go-back";
import { seedWidth } from "../nav/split-columns";
import { familyTiles, latestIds, resultCount, resultGroups, rightPane } from "./cabinet";
import { FamilyBody } from "./family-body";
import { FeatsList } from "./feats-list";
import { PrintedLists } from "./printed-lists";
import { printedSheets, type PrintedRow } from "./printed-words";
import { isSearching, lineCount, noFeatMatch, resultAnnouncement, searchSheets } from "./search";
import { printedFields } from "./share/share-fields";
import { ShareSheet } from "./share/share-sheet";
import { FeatSheetHost } from "./sheet-host";
import { LatestStrip, TileGrid } from "./tiles";
import { useFeats } from "./use-feats";
import { FeatsPanes, PANE_CAP, PANE_RANGE } from "./wide";
import { foundWords } from "./words";

const PARTS = ["Feats", "Achievements"] as const;
// How long the field rests before the number of matches is announced.
const ANNOUNCE_AFTER_MS = 700;
// Room over the achievements in the right pane, so the first sheet's shadow fades out before the list's top edge cuts it.
const LISTS_TOP = 16;
type PartWord = (typeof PARTS)[number];

/** The Feats route, first level. */
export function FeatsView() {
  const router = useRouter();
  const s = useUiScale();
  const { size, width: windowWidth, large } = useSizeClass();
  const wide = size === "expanded";
  const { catalog, user } = useDatabases();
  const feats = useFeats();
  const w = useWords();
  const { data, earnedAt } = feats;
  const [part, setPart] = useState<PartWord>("Feats");
  // What the player typed; it ends when the screen is left.
  const [query, setQuery] = useState("");
  // The card a done line or a family's Share shares; it ends when the screen is left.
  const [shared, setShared] = useState<ShareInput | null>(null);
  // The family the right pane of an expanded window shows; the first until the player picks another.
  const [family, setFamily] = useState<Tier>(TIERS[0] ?? "stone");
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
  const groups = resultGroups(FEATS, query, earnedAt, w);
  const shown = searching ? groups : [];
  const sheets = searchSheets(printedSheets(data.printedDone, data.reached), query);
  const found = lists ? lineCount(sheets) : resultCount(groups);
  const latest = latestIds(data.order, earnedAt).flatMap((id) => {
    const feat: Feat | undefined = FEAT_BY_ID.get(id);
    const at = earnedAt.get(id);
    return feat && at != null ? [{ feat, at }] : [];
  });
  const tiles = familyTiles(FEATS, data.order);
  const openFamily = (tier: Tier) => router.push({ pathname: "/feats/[tier]", params: { tier } });
  // A family picked on the left of an expanded window: the right pane shows it, and a query in the field ends.
  const pickFamily = (tier: Tier) => {
    setFamily(tier);
    setQuery("");
  };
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
  const sayFound = useEffectEvent(() => announce(resultAnnouncement(lists ? "achievement" : "feat", found, wordsNow())));
  useEffect(() => {
    if (!isSearching(query)) return;
    const timer = setTimeout(sayFound, ANNOUNCE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [query, part]);

  const printed = <PrintedLists sheets={sheets} query={query} onTick={tick} onShare={share} canShare={canShare} />;
  const noMatch = (
    <BodyText tone="muted" className="pt-2 text-center" testID="feats-empty">
      {noFeatMatch(query, w)}
    </BodyText>
  );
  const nav = <NavBar onBack={() => goBack(router, "/")} backTestID="feats-back" title={w.ftTitle} />;
  const controls = (
    <View>
      <View className="pb-1 pt-1">
        <Segmented options={PARTS} value={part} onChange={setPart} testIDPrefix="feats-part" testIDs={{ Feats: "feats-part-feats", Achievements: "feats-part-lists" }} accessibilityLabel={w.a11yPart} words={{ Feats: w.ftPartFeats, Achievements: w.ftPartLists }} stretch />
      </View>
      <View className="flex-row pb-2 pt-1" style={fieldCap(size, s)}>
        <SearchField
          testID="feats-search"
          value={query}
          onChangeText={setQuery}
          placeholder={lists ? w.ftSearchLists : w.ftSearchFeats}
          accessibilityLabel={lists ? w.ftSearchLists : w.ftSearchFeats}
          accessibilityHint={lists ? w.ftSearchHintLists : w.ftSearchHintFeats}
        />
      </View>
    </View>
  );
  const extra = { query, part };
  // The right pane's width before it is measured: the screen less its inset, less the left pane and the gap.
  const seed = paneWidths("list-detail", seedWidth(size, roomWidth(windowWidth, large, s), s, PAGE_INSET), s, PANE_RANGE).main;
  const pane = rightPane(lists, searching);
  // The achievements are reading text, so their column is a reading one; the grids take the pane's wider cap.
  const right =
    pane === "lists" ? (
      <FeatsList groups={[]} feats={feats} header={<View style={{ height: LISTS_TOP * s }} />} empty={printed} extra={extra} cap="readable" seed={seed} />
    ) : pane === "results" ? (
      <FeatsList groups={shown} feats={feats} heading={found > 0 ? foundWords(found, w) : undefined} empty={noMatch} extra={extra} cap={PANE_CAP} seed={seed} />
    ) : (
      <FamilyBody key={family} tier={family} feats={feats} onShare={setShared} heading cap={PANE_CAP} seed={seed} />
    );
  // Said once here, not on each feat's sheet.
  const recordOnly = (
    <Label tone="muted" className="mt-3" testID="feats-record-only">
      {w.ftRecordOnly}
    </Label>
  );
  const cabinet = (
    <View testID="feats-cabinet" style={{ gap: 4 * s }}>
      <LatestStrip feats={latest} onOpen={feats.open} />
      <TileGrid tiles={tiles} onOpen={openFamily} />
      {recordOnly}
    </View>
  );
  return (
    <Screen testID="feats" scene="calm" scrim>
      {wide ? (
        <FeatsPanes nav={nav} controls={controls} note={recordOnly} rows={!lists} tiles={tiles} selected={pane === "family" ? family : null} onSelect={pickFamily} right={right} />
      ) : (
        <>
          {nav}
          <FeatsList groups={shown} feats={feats} header={controls} empty={lists ? printed : searching ? noMatch : cabinet} extra={extra} />
        </>
      )}
      {feats.sheet ? <FeatSheetHost model={feats.sheet} onClose={feats.closeSheet} /> : null}
      {shared ? <ShareSheet fields={shared} onClose={() => setShared(null)} /> : null}
    </Screen>
  );
}
