import { FlashList, type FlashListRef } from "@shopify/flash-list";
import { useRouter } from "expo-router";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { View } from "react-native";

import { ActionBar, BodyText, PrimaryButton, ProgressBar, Screen, SearchField, SecondaryButton, Segmented, TextButton, ToggleChip } from "../kit/chrome";
import { draftAddRefused, draftCopyCount, setDraftTarget, targetPicks, useDeckDraft, type DraftPile, type TitleLookup } from "../deck/draft";
import { deckMinimum, useCasualDecks } from "../deck/minimum";
import { DeckCardList } from "../deck/card-list";
import { cardCopies, deckCardCount, deckCountLine, deckLootRule } from "../deck/status";
import { sideRefusedType } from "../../catalog/deck-save";
import { lootCodes } from "../../catalog/loot";
import { useDatabases } from "../data/databases";
import { enqueueImageDownloads } from "../images/queue";
import { useListPreview } from "./list-preview";
import { notAppliedWords } from "../../play/cards/not-applied";
import { poolOf } from "./cache";
import { cardsWord } from "../groups/card-group";
import { addingView, browseView } from "./view";
import { PoolCardCell, PoolCardRow, type PoolRowCard } from "./cards";
import { LIST_ROW_HEIGHT, gridCardWidth, gridOffset, poolCellHeight, poolColumns, recyclePool } from "./grid";
import { applyTypeRequest, emptyPoolFilter, filterBadge, filterPool, heldCodes, MOTK_TYPE, motkFilter, noSetOn, poolCountLine, typeChoices, typeRequestWords, type PoolFilter } from "./filter";
import { useSourcedPool, usePoolSources } from "./source";
import { unownedCodes } from "../../catalog/collection";
import { collectionPacks } from "../collection/sets";
import { useNotOwned } from "../collection/store";
import { useDeckCollection } from "../deck/deck-lists-store";
import { openFanMadeCollection } from "../collection/open";
import { PoolFilterSheet } from "./filter-sheet";
import { SphereToggles, TypeChips } from "./filter-rows";
import { PoolSortSheet, SortButton } from "./sort-sheet";
import { FilterButton } from "./sheet-parts";
import { nameSort, sortCards, sortedStat, type PoolSort } from "./stats";
import { FilterFold, useFilterFold } from "./filter-fold";
import { ToastView } from "../kit/toast-view";
import { usePalette } from "../kit/palette-hook";
import { gutter, measuredWidth } from "../../ui/size-class";
import type { PictureSource } from "../../play/canvas/table-canvas-types";
import { useUiScale } from "../../ui/ui-scale";
import { useSizeClass } from "../../ui/use-size-class";
import { Text } from "../../ui/text";
import { announce } from "../../ui/announce";
import { useScreenReader } from "../../ui/screen-reader";
import { useWords, type Words } from "../../ui/words";


const viewabilityConfig = { itemVisiblePercentThreshold: 10 };
function poolKey(item: PoolRowCard): string {
  return item.code;
}

function onViewableItemsChanged({ viewableItems }: { viewableItems: { item?: PoolRowCard | null }[] }): void {
  const jobs = [];
  for (const token of viewableItems) {
    const item = token.item;
    if (!item?.imagesrc) continue;
    jobs.push({ code: item.code, imagesrc: item.imagesrc });
  }
  if (jobs.length > 0) enqueueImageDownloads(jobs);
}

// A request for the pool to show one type (null: all of them), made from outside it: the deck editor's Add on a subsection or an
// empty hero slot, when the pool is already on screen beside it and there is no route to push. Each request is a new object, so
// asking for the same type again applies it again after the builder has changed the chips.
export type PoolTypeRequest = { type: string | null };

const MOTK_CHOICE = { code: MOTK_TYPE, name: "MotK heroes" };
const NONE: ReadonlySet<string> = new Set();

// The deck-legal player pool, searched and filtered in memory, as a grid of the card pictures or a list of rows. The Cards tab
// browses it; the deck editor opens it with `adding` to put cards in the open draft: each card then has − and +. The body is the
// search, the type chips, the grid or list and the filter sheet, with no Screen, bar, toast or preview of its own: `CardPool` below
// wraps it for its own route, and the deck editor in an expanded window sets it beside the deck, both on the one draft store, so a +
// shows on the other side at once. `startType` opens it on one type (an empty hero slot opens it on heroes); `onPreview` is the
// screen's long-press preview. `short` is the deck editor on a short window (a phone on its side): the sphere toggles stay in the filter
// sheet only and the type chips share a row with the count and Grid / List, so the cards get the height. `pileLead` and `pileEnd` are
// the editor's controls on the Deck / Side deck row (Back, the deck list's button, Done).
export function CardPoolBody({
  adding,
  startType = null,
  typeRequest = null,
  onPreview,
  onOpen,
  selected = null,
  short = false,
  pileLead,
  pileEnd,
}: {
  adding: boolean;
  startType?: string | null;
  typeRequest?: PoolTypeRequest | null;
  onPreview: (code: string, name: string, source: PictureSource | null) => void;
  // A tap on a card; the card screen is pushed without it. The Cards hub on a tablet in landscape fills its detail pane instead.
  onOpen?: (code: string) => void;
  // The card whose detail is open beside the pool: its cell carries the silver ring.
  selected?: string | null;
  short?: boolean;
  pileLead?: ReactNode;
  pileEnd?: ReactNode;
}) {
  // Only the heroes, the cards and the side deck: typing the deck's name in the editor does not render the pool. While adding, − and +
  // change the pile the editor chose (the deck, or the side deck), and the switch above the search moves between them.
  const w = useWords();
  const heroes = useDeckDraft((current) => current.heroes);
  const deckCards = useDeckDraft((current) => current.cards);
  const sideCards = useDeckDraft((current) => current.side);
  const target = useDeckDraft((current) => current.target);
  const draft = useMemo(() => targetPicks({ heroes, cards: deckCards, side: sideCards }, target), [heroes, deckCards, sideCards, target]);
  const { catalog } = useDatabases();
  const router = useRouter();
  // Both views are read on every render (a hook is never chosen at run time); the mode picks which one shows and which one changes.
  const browsing = browseView.useValue();
  const addingTo = addingView.useValue();
  const viewSetting = adding ? addingView : browseView;
  const view = adding ? addingTo : browsing;
  // The grid's cards share the list's measured width: three across to browse, two while adding so each card's stepper fits under it
  // (a phone's exact counts), and more where a tablet's list has the room (pool/grid.ts).
  const [listWidth, setListWidth] = useState(0);
  const scale = useUiScale();
  const { size, height: windowHeight } = useSizeClass();
  const columns = poolColumns(listWidth, adding, scale);
  const cellWidth = gridCardWidth(listWidth, columns, scale);
  // FlashList keeps every cell it has ever mounted in its recycle pool unless told otherwise: a screen's worth (and two rows each
  // way) for reuse, and the rest unmounted as they scroll off. A phone's grid is about twenty cells, so it keeps the 24 it always had.
  // The window's height stands for the list's: the list is never taller, and it does not change while the filters fold, so a fold
  // does not render the pool on each of its frames.
  const grid = view === "Grid";
  // The list view's rows are a reading column outside compact; the grid fills the width.
  const inset = grid ? 0 : gutter(listWidth, size, "readable", scale);
  const recycle = grid ? recyclePool(columns, windowHeight, poolCellHeight(cellWidth, adding, scale)) : recyclePool(1, windowHeight, LIST_ROW_HEIGHT * scale);
  // The sorted pool, its packs and the cards with a line the app does not apply: read once per catalog (pool/cache.ts), shared with the
  // Cards tab, the pool route, the deck editor's cards pane and the import screen.
  const pool = poolOf(catalog);
  const { rows: officialRows, packs: packRows, notApplied: inactiveCodes, everyByCode: byCode, motk: motkRows, motkNotes } = pool;
  // Fan-made cards (docs/brief.md, Fan-made content; pool/source.ts): the Source filter offers them where the build holds some and the app offers them (fanMadeShown). Browsing lists a set
  // that is off as "Set off"; the deck builder lists only the cards of a set that is on in the Collection.
  // The collection the pool reads: the open deck's (its list's, docs/brief.md, Deckbuilding) while adding, the active one while browsing.
  const draftId = useDeckDraft((current) => current.id);
  const deckCollection = useDeckCollection(draftId);
  const collection = adding ? deckCollection : null;
  const sources = usePoolSources(pool, adding, collection);
  const { sourced, fanOn, start } = sources;
  // The cards outside the player's collection (src/catalog/collection.ts): the My collection chip hides them, and with it off they
  // say "Not owned". Empty, and the chip gone, while everything is owned.
  const notOwnedList = useNotOwned(collection);
  const notOwned = useMemo(() => new Set(notOwnedList), [notOwnedList]);
  const unowned = useMemo(() => unownedCodes(officialRows, collectionPacks(), notOwned), [officialRows, notOwned]);
  // Keyed on the cards, not the saved packs: a pack switched off that holds no deck-legal card leaves everything owned.
  const collectionSet = unowned.size > 0;
  const [search, setSearch] = useState("");
  // The field shows each keystroke at once; the list catches up when React has time, so typing never waits on the grid.
  const query = useDeferredValue(search);
  const [applied, setApplied] = useState<PoolFilter>(() => ({ ...emptyPoolFilter, source: start, typeCode: startType }));
  // The pool opens on Both once a fan-made set is on; the source follows a set switched on or off in the Collection while the player has left it where it opened.
  const [seenStart, setSeenStart] = useState(start);
  if (start !== seenStart) {
    setSeenStart(start);
    if (applied.source === seenStart) setApplied({ ...applied, source: start });
  }
  const { rows, marked, groups } = useSourcedPool(pool, sources, applied.source, packRows, unowned);
  const noSet = noSetOn(adding, applied.source, sourced, fanOn);
  // While adding, "In deck" narrows the pool to the cards of the pile the steppers change, so the player sees what the deck holds
  // without going back to the editor. The rest of the filters still apply; a request from the editor's Add turns it off.
  const [inDeck, setInDeck] = useState(false);
  // The editor's Add asks for a type: the chips follow it (state adjusted while rendering, once per request).
  // A request also clears the search and the Applied only switch (applyTypeRequest), and turns In deck off, so nothing hides what it asked to see.
  const [seenRequest, setSeenRequest] = useState(typeRequest);
  if (typeRequest !== seenRequest) {
    setSeenRequest(typeRequest);
    if (typeRequest) {
      const next = applyTypeRequest(applied, typeRequest.type);
      setApplied(next.filter);
      setSearch(next.search);
      setInDeck(false);
    }
  }
  const [draftFilter, setDraftFilter] = useState<PoolFilter>(applied);
  // The codes In deck lists: the pile's when the switch went on (or the pile changed), and every card added since. A card taken down
  // to 0 stays listed with its +, so the row under the thumb never jumps away; it goes when the switch is turned off.
  const [listed, setListed] = useState<{ target: DraftPile; codes: ReadonlySet<string> } | null>(null);
  const holding = adding && inDeck ? heldCodes(draft) : null;
  if (holding && (listed?.target !== target || [...holding].some((code) => !listed.codes.has(code)))) {
    setListed({ target, codes: listed?.target === target ? new Set([...listed.codes, ...holding]) : holding });
  }
  const held = holding && listed?.target === target ? listed.codes : holding;
  const [open, setOpen] = useState(false);
  // The order the kept cards show in (Sort, pool/stats.ts), and whether its sheet is open.
  const [sort, setSort] = useState<PoolSort>(nameSort);
  const [sorting, setSorting] = useState(false);
  // The Messenger of the King's heroes (browse only) are a chip of their own while browsing: picked, the pool lists them in place of the
  // deck-legal cards, searched and narrowed by sphere and the sheet as those are, and each says on its strip which ally it stands for.
  const motkOn = !adding && applied.typeCode === MOTK_TYPE;
  const visible = useMemo(
    () => sortCards(motkOn ? filterPool(motkRows, query, motkFilter(applied), groups, NONE, NONE) : filterPool(rows, query, applied, groups, inactiveCodes, unowned, held), sort),
    [motkOn, motkRows, rows, query, applied, groups, inactiveCodes, unowned, held, sort],
  );
  // Browsing, in portrait and landscape alike, the sphere toggles, the type chips and the count fold away as the pool scrolls down
  // and come back as it scrolls up or the list changes; the search row stays. Not with a screen reader on: it would hide them with no
  // way back it can find.
  const screenReader = useScreenReader();
  const fold = useFilterFold(!adding && !screenReader, visible);
  const allyNotes = motkOn ? motkNotes : null;
  const unownedShown = useMemo(() => (applied.owned || !collectionSet ? 0 : visible.filter((card) => unowned.has(card.code)).length), [applied.owned, collectionSet, visible, unowned]);
  const types = useMemo(() => (!adding && motkRows.length > 0 ? [...typeChoices(rows), MOTK_CHOICE] : typeChoices(rows)), [adding, motkRows, rows]);
  const list = useRef<FlashListRef<PoolRowCard>>(null);
  useEffect(() => {
    if (!typeRequest) return;
    list.current?.scrollToOffset({ offset: 0, animated: false });
    announce(typeRequestWords(types, typeRequest.type));
  }, [typeRequest, types]);
  // Other printings of a title share its copy limit: the deck's codes are named from the loaded rows.
  const lookup = useMemo<TitleLookup>(() => (code) => byCode.get(code), [byCode]);
  // With the heroes picked, the badge counts only what narrows them.
  const filters = filterBadge(applied, start, motkOn);
  const openCard = useCallback((code: string) => (onOpen ? onOpen(code) : router.push({ pathname: "/card/[code]", params: { code } })), [router, onOpen]);
  const previewCard = onPreview;
  // One function while nothing it reads changes, so FlashList and the memoized cards skip the cards a render did not touch.
  const renderItem = useCallback(
    ({ item, index }: { item: PoolRowCard | undefined; index: number }) => {
      if (!item) return null;
      const loss = allyNotes ? (allyNotes.get(item.code) ?? null) : inactiveCodes.has(item.code) ? notAppliedWords(item.code, item.typeCode, undefined, w) : null;
      const out = marked.has(item.code);
      const count = draftCopyCount(draft, item.code, item.typeCode);
      const full = draftAddRefused(draft, item, lookup, target);
      const side = target === "side";
      // A hero, a contract or a player objective has no stepper while adding to the side deck: it never goes there.
      const offSide = side && sideRefusedType(item.typeCode);
      const stepper = adding && !offSide;
      // While sorted by a stat, each card shows its number for it.
      const stat = sortedStat(item, sort);
      if (!grid) {
        return <PoolCardRow item={item} adding={stepper} side={side} loss={loss} unowned={out} count={count} full={full} lookup={lookup} onOpen={openCard} onPreview={previewCard} stat={stat} statKey={sort.key} />;
      }
      return (
        <PoolCardCell
          item={item}
          width={cellWidth}
          offset={gridOffset(index, columns, scale)}
          adding={stepper}
          side={side}
          loss={loss}
          unowned={out}
          count={count}
          full={full}
          lookup={lookup}
          onOpen={openCard}
          onPreview={previewCard}
          selected={selected === item.code}
          stat={stat}
          statKey={sort.key}
        />
      );
    },
    [grid, cellWidth, columns, scale, adding, allyNotes, inactiveCodes, marked, draft, target, lookup, openCard, previewCard, selected, sort, w],
  );

  function openSheet(): void {
    setDraftFilter(applied);
    setOpen(true);
  }

  function dismiss(): void {
    setOpen(false);
  }

  function apply(): void {
    setApplied(draftFilter);
    setOpen(false);
  }

  // The sphere toggles, the type chips and the count with Grid / List: in the page's flow, or over the top of the list while they fold.
  // On a short window: one row of the type chips, the count and Grid / List; the spheres are in the filter sheet.
  const typeChips = (
    <TypeChips types={types} value={applied.typeCode} onChange={(typeCode) => setApplied({ ...applied, typeCode })} request={typeRequest} inline={short} />
  );
  const countLine = (
    <Text testID="pool-shown" className="shrink text-label text-muted" numberOfLines={short ? 1 : undefined}>
      {motkOn ? w.plBrowseOnly({ cards: cardsWord(visible.length, w) }) : poolCountLine(visible.length, applied.owned && !held, collectionSet, unownedShown, w)}
    </Text>
  );
  const viewSwitch = <Segmented options={["Grid", "List"] as const} value={view} onChange={viewSetting.set} testIDPrefix="pool-view" compact accessibilityLabel={w.a11yCardView} words={{ Grid: w.plViewGrid, List: w.dlViewList }} />;
  const filterRows = short ? (
    <View className="mt-1 flex-row items-center gap-2">
      <View className="min-w-0 flex-1">{typeChips}</View>
      {countLine}
      {viewSwitch}
    </View>
  ) : (
    <>
      <SphereToggles value={applied.spheres} onChange={(spheres) => setApplied({ ...applied, spheres })} />
      {typeChips}
      <View className="mt-1 flex-row items-center justify-between">
        {countLine}
        {viewSwitch}
      </View>
    </>
  );

  return (
    <View className="min-h-0 flex-1">
      {adding ? (
        <View className={`${short ? "" : "mt-3 "}flex-row items-center gap-2`}>
          {pileLead}
          <View className="flex-1">
            <Segmented options={PILE_WORDS} value={pileWord(target)} onChange={(word) => setDraftTarget(word === "Side deck" ? "side" : "deck")} testIDPrefix="pool-pile" stretch accessibilityLabel={w.a11yAddCardsTo} words={{ Deck: w.plPileDeck, "Side deck": w.plPileSide }} />
          </View>
          <ToggleChip testID="pool-in-deck" label={w.plInDeck} selected={inDeck} onPress={() => {
              setInDeck(!inDeck);
              setListed(null);
            }} asSwitch accessibilityLabel={target === "side" ? w.a11yOnlySideCards : w.a11yOnlyDeckCards} />
          {pileEnd}
        </View>
      ) : null}
      <View className={`${short ? "mt-2" : "mt-3"} flex-row items-center gap-2`}>
        <SearchField testID="pool-search" value={search} onChangeText={setSearch} placeholder={w.plSearchCards} accessibilityLabel={w.plSearchCards} accessibilityHint={w.a11yPoolSearchHint} />
        {/* Sort and Filter shrink to the width the search field leaves (one line each), so a longer word never runs off the screen. */}
        <View className="shrink">
          <SortButton sort={sort} onPress={() => setSorting(true)} />
        </View>
        <View className="shrink">
          <FilterButton testID="pool-filter" count={filters} onPress={openSheet} />
        </View>
      </View>
      {fold.enabled ? null : filterRows}
      <View
        className={`${fold.enabled ? "" : "mt-2 "}min-h-0 flex-1`}
        onLayout={(event) => {
          // A hidden screen reports 0: the width stays, so the list is not keyed again and keeps its place.
          const next = Math.floor(event.nativeEvent.layout.width);
          setListWidth((current) => measuredWidth(current, next));
        }}
      >
        {/* Before the list, so a keyboard reaches the filters first; drawn over it by its zIndex. */}
        {fold.enabled ? (
          <FilterFold fold={fold} column={size === "expanded"}>
            {filterRows}
          </FilterFold>
        ) : null}
        {/* Mounted once the width is measured, never before: a grid cell drawn at no width is no height, and FlashList then lays
            out every card of the pool as on screen and mounts all of them (852 at once), which it never gives back. */}
        {cellWidth > 0 ? (
          <FlashList
            ref={list}
            key={`${view}:${grid ? columns : 1}`}
            data={visible}
            keyExtractor={poolKey}
            numColumns={grid ? columns : 1}
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingHorizontal: inset, paddingTop: fold.enabled ? fold.height : 0 }}
            extraData={{ draft, selected }}
            keyboardShouldPersistTaps="handled"
            onScroll={fold.onScroll}
            scrollEventThrottle={16}
            onViewableItemsChanged={onViewableItemsChanged}
            viewabilityConfig={viewabilityConfig}
            ListFooterComponent={<View className={adding ? "h-4" : "pb-safe"} />}
            ListEmptyComponent={
              <>
                <BodyText testID="pool-empty" tone="muted" className="mt-6">
                  {noSet ? w.plNoSetOn : emptyWords(held, target, w)}
                </BodyText>
                {noSet ? (
                  <View className="mt-1 flex-row">
                    <TextButton testID="pool-open-collection" label={w.actionOpenCollection} tone="accent" onPress={() => openFanMadeCollection((href) => router.push(href))} />
                  </View>
                ) : null}
              </>
            }
            renderItem={renderItem}
            maxItemsInRecyclePool={recycle}
          />
        ) : null}
      </View>
      <PoolFilterSheet open={open} rows={rows} groups={groups} notOwned={draftFilter.owned && collectionSet ? notOwned : null} collection={collectionSet} heroes={motkOn} sources={sourced} filter={draftFilter} onChange={setDraftFilter} onDismiss={dismiss} onApply={apply} />
      <PoolSortSheet open={sorting} sort={sort} onChange={setSort} onDismiss={() => setSorting(false)} />
    </View>
  );
}

// The bar's count of the side deck: "12 cards", or "9 of 14 loot" while the deck's contract builds a loot deck from it ("16 loot, 14
// kept" past the size: the player leaves the rest out at Setup).
function sideDeckLine(count: number, loot: { found: number; size: number } | null, w: Words): string {
  if (loot && loot.found > loot.size) return w.plLootKept({ found: loot.found, size: loot.size });
  if (loot) return w.plLootOf({ found: loot.found, size: loot.size });
  return w.cardsCount({ count });
}

// The share of the window's height the deck list takes under the pool while it is open.
const DECK_LIST_SHARE = 0.35;
// The least window height, in points, that splits the pool and the deck list (a 390 × 844 phone does; 375 × 667 does not).
const SPLIT_MIN_HEIGHT = 760;

// The two piles the pool adds to while adding, by name.
const PILE_WORDS = ["Deck", "Side deck"] as const;

// The pool's empty line: with In deck on it says whether the pile is empty or the other filters hide its cards.
function emptyWords(held: ReadonlySet<string> | null, target: DraftPile, w: Words): string {
  const side = target === "side";
  if (!held) return w.plNoCards;
  return held.size === 0 ? w.plPileEmpty({ side }) : w.plPileNoMatch({ side });
}

function pileWord(pile: DraftPile): (typeof PILE_WORDS)[number] {
  return pile === "side" ? "Side deck" : "Deck";
}

// The pool on its own route: the Cards tab, or the pool the deck editor pushes on a phone. `header` is the screen's top: the tab's
// title, or the editor's NavBar naming the deck. Adding, a bar shows the deck's count against 50 (or the side deck's count) beside Show
// deck and Done, and every change is said in a toast with Undo. Show deck opens the deck's cards under the pool, or in its place on a
// short window, so the deck stays in view while the player adds.
export function CardPool({
  adding,
  header,
  startType = null,
  onDone,
}: {
  adding: boolean;
  header: ReactNode;
  startType?: string | null;
  onDone?: () => void;
}) {
  const heroes = useDeckDraft((current) => current.heroes);
  const deckCards = useDeckDraft((current) => current.cards);
  const sideCards = useDeckDraft((current) => current.side);
  const minimum = deckMinimum({ heroes, cards: deckCards }, useCasualDecks());
  const side = useDeckDraft((current) => current.target === "side");
  const w = useWords();
  const preview = useListPreview();
  const { catalog } = useDatabases();
  // With The Burglar's Turn in the deck, the side deck's bar counts the loot deck against its size (src/catalog/loot.ts).
  const loot = useMemo(() => deckLootRule(deckCards), [deckCards]);
  const { everyByCode: byCode } = poolOf(catalog);
  const lootFound = loot ? lootCodes(loot, sideCards, byCode).length : 0;
  const sideCount = cardCopies(sideCards);
  const [listOpen, setListOpen] = useState(false);
  const palette = usePalette();
  const { height: windowHeight } = useSizeClass();
  const scale = useUiScale();
  // Tall enough for the pool's search and filter rows and a few cards over the list; a shorter window shows one or the other.
  const split = windowHeight >= SPLIT_MIN_HEIGHT;
  return (
    <Screen scene="calm">
      <View className="min-h-0 flex-1">
        {header}
        {/* On a short window the open list takes the pool's place (the pool stays mounted, its search and filters kept); else it
            shares the height with the pool. */}
        <View className="min-h-0 flex-1" style={adding && listOpen && !split ? { display: "none" } : undefined}>
          <CardPoolBody adding={adding} startType={startType} onPreview={preview.open} />
        </View>
        {adding && listOpen ? (
          <View testID="pool-deck-list" className={split ? undefined : "min-h-0 flex-1"} style={{ height: split ? Math.round(windowHeight * DECK_LIST_SHARE) : undefined, borderTopWidth: 1, borderTopColor: palette.hairline }}>
            <DeckCardList onPreview={preview.open} padding={16 * scale} top={8 * scale} />
          </View>
        ) : null}
        <ToastView />
        {adding ? (
          <ActionBar testID="pool-deck-bar">
            <View className="flex-row items-center gap-3.5">
              <View className="flex-1">
                <View className="flex-row items-center justify-between">
                  <Text className="text-label text-muted">{side ? w.dkSideDeck : w.plPileDeck}</Text>
                  <Text testID="pool-deck-count" className="text-label text-bone" numberOfLines={1}>
                    {side ? sideDeckLine(sideCount, loot ? { found: lootFound, size: loot.size } : null, w) : deckCountLine({ heroes, cards: deckCards }, byCode, minimum, w)}
                  </Text>
                </View>
                {side && !loot ? null : (
                  <View className="mt-1.5">
                    <ProgressBar value={side ? lootFound : deckCardCount(deckCards, byCode)} max={side && loot ? loot.size : Math.max(minimum, 1)} />
                  </View>
                )}
              </View>
              <SecondaryButton testID="pool-deck-list-toggle" label={listOpen ? w.dkHideDeck : w.dkShowDeck} onPress={() => setListOpen((open) => !open)} />
              <PrimaryButton testID="pool-done" label={w.doneButton} onPress={() => onDone?.()} />
            </View>
          </ActionBar>
        ) : null}
      </View>
      {preview.overlay}
    </Screen>
  );
}
