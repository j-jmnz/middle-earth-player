import { FlashList, type FlashListRef } from "@shopify/flash-list";
import { useShownName, useSpanishNames } from "../../../play/cards/spanish/card-names";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { View } from "react-native";

import { BodyText, HubHeader, IconButton, Screen, TextButton } from "../../kit/chrome";
import { SectionHeading } from "../../../ui/section-heading";
import { editSavedDeck, startNewDeck } from "../../deck/draft";
import { ProgressionListEmpty, useListProgression } from "../../progression/list-empty";
import { deckMinimum, useCasualDecks } from "../../deck/minimum";
import { copyDeckName, deckCountLine, deckNote, deckReadiness, deckSizeLine, newDeckName } from "../../deck/status";
import { deckExportText, exportFaces } from "../../deck/export-text";
import { copyDeckText, sayOutcome } from "../../deck/send-text";
import { deckFaces, deleteDeck, duplicateDeck, isStarterDeck, listDecks, notAppliedIn, resetStarterDeck, setDeckFavourite, writeDeckOrder, type SavedDeck } from "../../deck/store";
import { useDatabases } from "../../data/databases";
import { keepSame } from "../../data/keep-same";
import { COVER_GAP, deckListFiltered, deckListGroups, deckListHasFanMade, deckListLayout, deckListSpheres, deckListThreats, deckListTraits, emptyDeckListFilter, filterDecks, useDeckListView, type DeckListFilter } from "../../deck/list";
import { DeckHeadActions } from "../../deck/head-actions";
import { DeckListBar } from "../../deck/list-bar";
import { DeckActions, type Asking } from "../../deck/deck-actions";
import { listOfDeck } from "../../deck/deck-lists";
import { deckListsStore, placeNewDeck, useOpenListDecks } from "../../deck/deck-lists-store";
import { DeckListChips } from "../../deck/list-chips";
import { DeckListsSheet } from "../../deck/lists-sheet";
import { MoveToListSheet } from "../../deck/move-to-list";
import { groupBounds, groupMoveChoices, moveItem } from "../../deck/order";
import { DeckCell, LiftedRowProvider, ReorderItem, useDeckReorder } from "../../deck/reorder";
import { DeckCover, DeckRow, heroFace, type HeroFace } from "../../art/hero-tile";
import { DeckPane } from "../../deck/deck-pane";
import { EmptyDeckOffers } from "../../deck/empty-offers";
import { useListPreview } from "../../pool/list-preview";
import { SIDE_PANE } from "../../nav/split-columns";
import { useSplitColumns } from "../../nav/use-split-columns";
import {
  starterSeedReason,
  starterSeedStatus,
  subscribeStarterSeed,
  type StarterSeed,
} from "../../deck/starter-decks";
import { showToast } from "../../kit/toast";
import { ToastView } from "../../kit/toast-view";
import { useUiScale } from "../../../ui/ui-scale";
import { measuredWidth, sidePads } from "../../../ui/size-class";
import { useSizeClass } from "../../../ui/use-size-class";
import { announce } from "../../../ui/announce";
import { useReduceMotion } from "../../../ui/motion-run";
import { RunMenu, useRunMenu } from "../../campaign/run-menu";
import { useWords, type Words } from "../../../ui/words";
import { RingLoader } from "../../kit/ring-loader";

type Row =
  | { kind: "deck"; key: string; deck: SavedDeck; starter: boolean }
  | { kind: "heading"; key: string; title: string }
  | { kind: "empty"; key: string }
  | { kind: "list-empty"; key: string }
  | { kind: "no-match"; key: string }
  | { kind: "starter-missing"; key: string };

// The heroes' paintings on a cover: 118 pt on a phone, 200 in a tablet's three columns, 220 in its two.
const coverHeight = (size: "compact" | "medium" | "expanded") => (size === "compact" ? 118 : size === "medium" ? 220 : 200);

function useSeedStatus(): StarterSeed {
  return useSyncExternalStore(subscribeStarterSeed, starterSeedStatus, () => "pending");
}

function useSeedReason(): string | null {
  return useSyncExternalStore(subscribeStarterSeed, starterSeedReason, () => null);
}

// One list in the player's order, the favourites first (listDecks), with a heading over each group (deckListGroups); the starters
// are ordinary rows. `listOpen`: a deck list is open, so an empty one says how to fill it.
function listRows(shown: readonly SavedDeck[], total: number, seed: StarterSeed, listOpen: boolean, w: Words): Row[] {
  const rows: Row[] = [];
  if (seed === "missing") rows.push({ kind: "starter-missing", key: "starter-missing" });
  if (total === 0) rows.push(listOpen ? { kind: "list-empty", key: "list-empty" } : { kind: "empty", key: "empty" });
  else if (shown.length === 0) rows.push({ kind: "no-match", key: "no-match" });
  for (const item of deckListGroups(shown, w)) rows.push(item.kind === "heading" ? item : { kind: "deck", key: item.deck.id, deck: item.deck, starter: isStarterDeck(item.deck.id) });
  return rows;
}

export default function Decks() {
  const router = useRouter();
  const w = useWords();
  const shownName = useShownName();
  const spanishNames = useSpanishNames();
  const s = useUiScale();
  const { size, rail, large } = useSizeClass();
  // The head's More menu on a small phone (head-actions.tsx).
  const menu = useRunMenu();
  const split = useSplitColumns(SIDE_PANE);
  const paneSplit = large ? split.side : null;
  // The deck the pane shows. It stays through a resize; the pane itself shows only in a large window with room.
  const [selected, setSelected] = useState<string | null>(null);
  const preview = useListPreview();
  const closeMenu = menu.close;
  const seed = useSeedStatus();
  const seedReason = useSeedReason();
  const { catalog, user } = useDatabases();
  const [saved, setSaved] = useState<SavedDeck[]>([]);
  // Manage shows Duplicate and Delete (Reset on a starter) under each deck. It ends when the list loses focus.
  const [managing, setManaging] = useState(false);
  const [asking, setAsking] = useState<Asking>(null);
  const [filter, setFilter] = useState<DeckListFilter>(emptyDeckListFilter);
  // The Deck lists sheet, and the deck whose Move to list sheet is open.
  const [editingLists, setEditingLists] = useState(false);
  const [listing, setListing] = useState<SavedDeck | null>(null);
  // The open deck list narrows the decks before the filter does (docs/brief.md, Deckbuilding); every deck while none is open.
  const { listed, savedIds, open: openList } = useOpenListDecks(saved);
  const listProgression = useListProgression(openList);
  // The deck a star tap just moved: once the list re-reads, it scrolls to the deck's new row, so its star stays in view.
  const follow = useRef<string | null>(null);
  const reduced = useReduceMotion();
  const view = useDeckListView();
  // The Cards view is a grid of covers where the list is wide, the List view a reading column (deckListLayout).
  const [listWidth, setListWidth] = useState(0);
  const { columns, inset } = deckListLayout(listWidth, size, view, s);
  const pads = sidePads(inset, rail);

  const refresh = useCallback(() => {
    const listed = seed === "pending" ? [] : listDecks(user);
    setSaved((held) => keepSame(held, listed));
    setAsking(null);
  }, [seed, user]);

  useFocusEffect(
    useCallback(() => {
      refresh();
      return () => {
        closeMenu();
        setManaging(false);
        setAsking(null);
      };
    }, [refresh, closeMenu]),
  );

  const faces = useMemo(() => deckFaces(catalog, saved.flatMap((deck) => [...deck.heroes, ...deck.cards.map((card) => card.code), ...deck.side.map((card) => card.code)])), [catalog, saved]);
  const casual = useCasualDecks();
  const readiness = useMemo(() => new Map(saved.map((deck) => [deck.id, deckReadiness(deck, faces, true, deckMinimum(deck, casual), w, shownName)])), [saved, faces, casual, w, shownName]);
  // The cards whose text the app does not apply: each deck says how many it holds (docs/brief.md, Three layers).
  const inactive = useMemo(() => notAppliedIn(faces), [faces]);
  const spheres = useMemo(() => deckListSpheres(listed, faces), [listed, faces]);
  const threats = useMemo(() => deckListThreats(listed, faces), [listed, faces]);
  const traits = useMemo(() => deckListTraits(listed, faces), [listed, faces]);
  const fanMade = useMemo(() => deckListHasFanMade(listed, faces), [listed, faces]);
  const shown = useMemo(() => filterDecks(listed, filter, faces, (deck) => readiness.get(deck.id)?.ready ?? false, inactive, spanishNames), [listed, filter, faces, readiness, inactive, spanishNames]);
  const rows = useMemo(() => listRows(shown, listed.length, seed, openList != null, w), [shown, listed, openList, seed, w]);
  // The decks can be dragged into a new order while the whole list shows; a filtered list or a deck list is only part of it. A deck moves among
  // the decks of its group: the favourites, or the others.
  const ids = useMemo(() => shown.map((deck) => deck.id), [shown]);
  const groups = useMemo(() => shown.map((deck) => (deck.favourite ? 0 : 1)), [shown]);
  const deckRows = useMemo(() => rows.flatMap((row, at) => (row.kind === "deck" ? [at] : [])), [rows]);
  const draggable = !deckListFiltered(filter) && openList == null && shown.length > 1;
  const listRef = useRef<FlashListRef<Row>>(null);
  const reorder = useDeckReorder({
    ids,
    rows: deckRows,
    groups,
    listRef,
    // Not while Manage is open: its Duplicate and Delete rows (and an ask in place) lie under the decks, and a drag would carry them.
    enabled: draggable && !managing,
    // Only the moved deck's group is written, so the other group's places among them stay (writeDeckOrder).
    onReorder: (order, from) => {
      const { start, end } = groupBounds(groups, from);
      writeDeckOrder(user, order.slice(start, end));
      refresh();
    },
  });

  const followDeck = useEffectEvent(() => {
    const id = follow.current;
    if (!id) return;
    follow.current = null;
    const index = rows.findIndex((row) => row.kind === "deck" && row.deck.id === id);
    if (index >= 0) void listRef.current?.scrollToIndex({ index, animated: !reduced, viewPosition: 0.35 }).catch(() => undefined);
  });
  useEffect(() => {
    followDeck();
  }, [rows]);

  // The Move up / Move down actions of a screen reader: the same reorder as the drag, one place at a time, inside the deck's group.
  function moveDeck(deck: SavedDeck, direction: "up" | "down"): void {
    const at = ids.indexOf(deck.id);
    const to = direction === "up" ? at - 1 : at + 1;
    if (at < 0 || to < 0 || to >= ids.length || groups[to] !== groups[at]) return;
    const { start, end } = groupBounds(groups, at);
    writeDeckOrder(user, moveItem(ids, at, to).slice(start, end));
    refresh();
    announce(w.a11yMovedDeck({ name: deck.name, place: to + 1, total: ids.length }));
  }

  // The star: a favourite leads the list; an unstarred deck goes back to its place among the others.
  function toggleFavourite(deck: SavedDeck): void {
    setDeckFavourite(user, deck.id, !deck.favourite);
    follow.current = deck.id;
    refresh();
    announce(deck.favourite ? w.a11yRemovedFavourite({ name: deck.name }) : w.a11yAddedFavourite({ name: deck.name }));
  }

  function facesFor(deck: SavedDeck): HeroFace[] {
    return deck.heroes.map((code) => heroFace(faces, code));
  }

  function openDeck(deck: SavedDeck): void {
    if (reorder.recentlyDragged()) return;
    editSavedDeck(deck);
    router.push({ pathname: "/deck/[id]", params: { id: deck.id } });
  }

  // With the pane, a first press shows the deck there and a second (or Edit) opens it.
  function pressDeck(deck: SavedDeck): void {
    if (paneSplit == null || selected === deck.id) openDeck(deck);
    else if (!reorder.recentlyDragged()) setSelected(deck.id);
  }

  function newDeck(): void {
    startNewDeck({ name: newDeckName(saved.map((deck) => deck.name), w) });
    router.push({ pathname: "/deck/[id]", params: { id: "new" } });
  }

  function duplicate(deck: SavedDeck): void {
    const copy = duplicateDeck(user, deck.id, copyDeckName(deck.name, saved.map((item) => item.name), w));
    refresh();
    if (!copy) return;
    // The copy goes into the source's deck list.
    placeNewDeck(copy.id, listOfDeck(deckListsStore.getState(), deck.id)?.id ?? null);
    showToast(w.dkMade({ name: copy.name }), {
      undo: () => {
        deckListsStore.getState().move(copy.id, null);
        deleteDeck(user, copy.id);
        refresh();
      },
    });
  }

  // The deck as RingsDB's text export, on the clipboard, for RingsDB's Import or a forum post (src/screens/deck/export-text.ts).
  async function copyDeck(deck: SavedDeck): Promise<void> {
    const codes = [...deck.heroes, ...deck.cards.map((card) => card.code), ...deck.side.map((card) => card.code)];
    sayOutcome(deck.name, await copyDeckText(deckExportText(deck, exportFaces(catalog, codes))));
  }

  function remove(deck: SavedDeck): void {
    deckListsStore.getState().move(deck.id, null);
    deleteDeck(user, deck.id);
    refresh();
    showToast(w.dkDeleted({ name: deck.name }));
  }

  function reset(deck: SavedDeck): void {
    resetStarterDeck(user, deck.id);
    refresh();
    showToast(w.dkBackToPrinted({ name: deck.name }));
  }

  function ask(id: string, action: "delete" | "reset"): void {
    setAsking({ id, action });
    announce(action === "delete" ? w.a11yAskDeleteDeck : w.a11yAskResetDeck);
  }

  function renderBody(item: Row) {
    if (item.kind === "empty") {
      const line = (
        <BodyText testID="decks-empty" tone="muted" className="mt-4">
          {w.dkEmpty}
        </BodyText>
      );
      // Outside compact the pre-built decks are offered in place, not only named.
      return size === "compact" ? (
        line
      ) : (
        <View>
          {line}
          <EmptyDeckOffers onAdded={refresh} onBuild={newDeck} />
        </View>
      );
    }
    if (item.kind === "list-empty") {
      // A progression's list says whose it is and offers its two ways to a deck.
      if (listProgression && openList) return <ProgressionListEmpty list={openList} name={listProgression.name} onAdded={refresh} onBuild={newDeck} />;
      return (
        <BodyText testID="decks-list-empty" tone="muted" className="mt-4">
          No decks in this list yet. Tap + to build one here, or use Manage, Move to list.
        </BodyText>
      );
    }
    if (item.kind === "no-match") {
      return (
        <View className="mt-4 items-start">
          <BodyText testID="decks-no-match" tone="muted">
            {noFavourites ? w.dkNoFavourites : w.dkNoMatch}
          </BodyText>
          <View className="-mx-3">
            <TextButton testID="decks-clear-filter" label={w.seatClearFilter} tone="accent" onPress={() => setFilter(emptyDeckListFilter)} />
          </View>
        </View>
      );
    }
    if (item.kind === "heading") {
      return <SectionHeading testID={`decks-${item.key}`} title={item.title} />;
    }
    if (item.kind === "starter-missing") {
      return (
        <View className="mb-3 gap-2">
          <BodyText tone="danger" testID="starter-missing">
            {w.dkStarterMissing}
          </BodyText>
          {seedReason ? (
            <BodyText tone="danger" testID="starter-missing-reason">
              {seedReason}
            </BodyText>
          ) : null}
        </View>
      );
    }
    const { deck, starter } = item;
    const place = ids.indexOf(deck.id);
    const minimum = deckMinimum(deck, casual);
    const summary = {
      testID: `deck-${deck.id}`,
      name: deck.name,
      heroes: facesFor(deck),
      detail: deckCountLine(deck, faces, minimum, w),
      short: deckSizeLine(deck, faces, minimum, w),
      status: readiness.get(deck.id) ?? { ready: false, text: "" },
      note: deckNote(deck, faces, inactive, w),
      onPress: () => pressDeck(deck),
      beside: paneSplit ? { shown: selected === deck.id } : undefined,
      // A long press drags the deck while the list can be reordered, and starts Manage when it cannot.
      onLongPress: draggable
        ? undefined
        : () => {
            setManaging(true);
            setAsking(null);
          },
      onMove: draggable ? (direction: "up" | "down") => moveDeck(deck, direction) : undefined,
      canMove: groupMoveChoices(groups, place),
      favourite: { on: deck.favourite, onToggle: () => toggleFavourite(deck) },
    };
    const actions = managing ? (
      <DeckActions
        deck={deck}
        starter={starter}
        asking={asking}
        onAsk={(action) => ask(deck.id, action)}
        onCancel={() => setAsking(null)}
        canMove={summary.canMove}
        onMove={summary.onMove}
        onDuplicate={() => duplicate(deck)}
        onCopy={() => void copyDeck(deck)}
        onList={() => setListing(deck)}
        onDelete={() => remove(deck)}
        onReset={() => reset(deck)}
      />
    ) : null;
    const line = <DeckRow {...summary}>{actions}</DeckRow>;
    const tile =
      view === "List" ? (
        // Beside the pane the row keeps room for the chosen deck's 2 pt ring, which the list would clip.
        paneSplit ? <View className="px-0.5">{line}</View> : line
      ) : (
        <View className="pb-3" style={columns > 1 ? { paddingHorizontal: (COVER_GAP / 2) * s } : undefined}>
          <DeckCover {...summary} height={coverHeight(size) * s}>
            {actions}
          </DeckCover>
        </View>
      );
    return (
      <ReorderItem reorder={reorder} index={place}>
        {tile}
      </ReorderItem>
    );
  }

  // A full-width line sits level with the covers' outer edges: the grid's negative margin is cancelled by the covers' own padding.
  function renderRow({ item }: { item: Row }) {
    const body = renderBody(item);
    return item.kind !== "deck" && columns > 1 ? <View style={{ paddingHorizontal: (COVER_GAP / 2) * s }}>{body}</View> : body;
  }

  // The Favourites chip is on and no deck is starred: the empty line teaches the star.
  const noFavourites = filter.favourites && !listed.some((deck) => deck.favourite);
  const filters =
    saved.length > 0 ? (
      <>
        <DeckListChips saved={savedIds} onEdit={() => setEditingLists(true)} testIDPrefix="decks" wrap={size !== "compact"} />
        <DeckListBar filter={filter} onFilter={setFilter} spheres={spheres} threats={threats} traits={traits} shown={shown.length} total={listed.length} fanMade={fanMade} wrap={size !== "compact"} />
      </>
    ) : null;

  // The title with the list's own actions beside it: Import and Manage (head-actions.tsx) and New deck (+, a round glass button), so the decks start high.
  const header = (
    <View>
      <HubHeader title={w.tabDecks}>
        {seed !== "pending" ? (
          <>
            <DeckHeadActions
              menu={menu}
              decks={saved.length > 0}
              managing={managing}
              onManage={() => {
                setManaging(!managing);
                setAsking(null);
              }}
              onLists={() => setEditingLists(true)}
            />
            <IconButton testID="deck-new" label={w.dkNewDeck} glyph="+" onPress={newDeck} />
          </>
        ) : null}
      </HubHeader>
      {filters}
    </View>
  );

  // The pane shows the selected deck while the list holds it: a filter that hides it leaves the pane empty.
  const shownDeck = shown.find((deck) => deck.id === selected) ?? null;

  return (
    <Screen testID="decks" scene="calm">
      {/* The list and, in a large window with room, the pane beside it. The list keeps its place in the tree whether the pane shows or not. */}
      <View className="min-h-0 flex-1 flex-row" onLayout={split.measure}>
        <View className="min-h-0 min-w-0 flex-1">
          {header}
          {seed === "pending" ? (
            <View className="mt-10">
              <RingLoader label={w.briefingLoading} />
            </View>
          ) : (
            // Its own key: without one React reuses the loader's View, and react-native-web never observes a View that gains onLayout after its mount, so the list would not mount outside compact.
            <View
              key="list"
              className="min-h-0 flex-1"
              onLayout={(event) => {
                // A hidden screen reports 0: the width stays, so the list keeps its place.
                const next = Math.floor(event.nativeEvent.layout.width);
                setListWidth((current) => measuredWidth(current, next));
              }}
            >
              {/* Outside compact it mounts once the width is measured, so the columns are known before the first cover draws; a new column count remounts it. */}
              {listWidth > 0 || size === "compact" ? (
              <LiftedRowProvider row={reorder.liftedRow}>
              <FlashList
                ref={listRef}
                key={`${view}:${columns}`}
                data={rows}
                numColumns={columns}
                // The empty, no-match and missing-starters lines and the group headings take the whole row, not one cover's share of it.
                overrideItemLayout={(layout, item) => {
                  layout.span = item.kind === "deck" ? 1 : columns;
                }}
                keyExtractor={(item) => item.key}
                getItemType={(item) => `${item.kind}:${view}`}
                renderItem={renderRow}
                extraData={{ managing, asking, readiness, view, draggable, selected, paneSplit }}
                CellRendererComponent={DeckCell}
                onScroll={reorder.onScroll}
                scrollEventThrottle={16}
                scrollEnabled={!reorder.dragging}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                ListHeaderComponent={<View className="h-3" />}
                ListFooterComponent={<View className="h-6" />}
                style={{ flex: 1, ...(columns > 1 ? { marginHorizontal: -(COVER_GAP / 2) * s } : {}) }}
                contentContainerStyle={inset > 0 ? { paddingLeft: pads.left, paddingRight: pads.right } : undefined}
              />
              </LiftedRowProvider>
              ) : null}
            </View>
          )}
        </View>
        {paneSplit ? (
          <View style={{ width: paneSplit.side, marginLeft: paneSplit.gap }}>
            <DeckPane deck={shownDeck} faces={faces} inactive={inactive} readiness={shownDeck ? readiness.get(shownDeck.id) : undefined} minimum={shownDeck ? deckMinimum(shownDeck, casual) : 0} onPreview={preview.open} onEdit={openDeck} />
          </View>
        ) : null}
      </View>
      <RunMenu menu={menu} idPrefix="decks" />
      <DeckListsSheet open={editingLists} onDismiss={() => setEditingLists(false)} />
      <MoveToListSheet deck={listing} onDismiss={() => setListing(null)} />
      <ToastView />
      {preview.overlay}
    </Screen>
  );
}
