import { FlashList, type FlashListRef } from "@shopify/flash-list";
import { useLocalSearchParams, usePreventRemove, useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ActionBar, Chip, FloatingBarShade, IconButton, NavBar, PrimaryButton, Screen, SecondaryButton, TwoPane } from "../../kit/chrome";
import type { PoolTypeRequest } from "../../pool/card-pool";
import { AddingPanes, BACK_ROOM, DECK_SIDE_RANGE } from "../../deck/editor/adding-panes";
import { BANNER_HEIGHT, DeckGlance } from "../../deck/glance";
import { DeckCardCell, DeckSectionHeader, gridRows, JumpChips, sideRows, typeNoun, type EditorRow, type Jump } from "../../deck/grid";
import { refusedKey, type EditorCard } from "../../deck/editor-cards";
import { useDraftCards } from "../../deck/draft-cards";
import { announceDraftChange, discardDraftChanges, draftHeroLimit, draftIsDirty, editSavedDeck, getDeckDraft, markDraftSaved, NEW_DECK_ID, removeDraftCodes, removeDraftHero, setDeckName, setDraftTarget, startNewDeck, useDeckDraft } from "../../deck/draft";
import { CasualLink } from "../../deck/casual-hint";
import { casualWouldHelp, deckMinimum, useCasualDecks } from "../../deck/minimum";
import { deckCountLine, deckLootRule, deckReadiness, deckSections, notAppliedLine, savedDeckName, sideDeckNote, startingThreat } from "../../deck/status";
import { isStarterDeck, listDecks, notAppliedIn, readDeck, writeDeck } from "../../deck/store";
import { notAppliedWords } from "../../../play/cards/not-applied";
import { deckExportText, exportFaces } from "../../deck/export-text";
import { copyDeckText, sayOutcome, shareDeckText } from "../../deck/send-text";
import { useDatabases } from "../../data/databases";
import { enqueueImageDownloads } from "../../images/queue";
import { useListPreview } from "../../pool/list-preview";
import { routeCode } from "../../nav/route-code";
import { EmptyHeroSlot, HeroTile, heroFace, Readiness, type HeroFace } from "../../art/hero-tile";
import { showToast } from "../../kit/toast";
import { ToastView } from "../../kit/toast-view";
import { goBack } from "../../nav/go-back";
import { MEDIUM_ACTION_GROUP, measuredWidth, roomWidth } from "../../../ui/size-class";
import { useUiScale } from "../../../ui/ui-scale";
import { useSizeClass } from "../../../ui/use-size-class";
import { Text } from "../../../ui/text";
import { useShownName } from "../../../play/cards/spanish/card-names";
import { useWords } from "../../../ui/words";
import { useTopInset } from "../../nav/use-top-inset";
import { fanMadeShown } from "../../data/fan-made";
import { placeNewDeck } from "../../deck/deck-lists-store";
import { useCollectionNotes } from "../../deck/editor/collection-notes";
import { editorGridColumns, oneViewColumns } from "../../deck/editor/editor-columns";
import { LeaveSheet } from "../../deck/editor/leave-sheet";
import { OneViewEditor } from "../../deck/editor/one-view";
import { answerWithDeck } from "../../progression/deck-handoff";
import { reachWord } from "../../progression/step-words";
import { useAddOnOpen } from "../../deck/editor/use-add-on-open";
import { poolMemory } from "../../pool/memory";

const viewabilityConfig = { itemVisiblePercentThreshold: 10 };

function onViewableItemsChanged({ viewableItems }: { viewableItems: { item: EditorRow | null }[] }): void {
  const jobs = [];
  for (const token of viewableItems) {
    const item = token.item;
    if (item?.kind !== "grid") continue;
    for (const card of item.cards) if (card.imagesrc) jobs.push({ code: card.code, imagesrc: card.imagesrc });
  }
  if (jobs.length > 0) enqueueImageDownloads(jobs);
}

export default function DeckEditor() {
  const router = useRouter();
  const w = useWords();
  const params = useLocalSearchParams<{ id: string; add?: string }>();
  const id = routeCode(params.id);
  const { size, width: windowWidth, large } = useSizeClass();
  const expanded = size === "expanded";
  const insets = useSafeAreaInsets();
  const top = useTopInset();
  const s = useUiScale();
  const draft = useDeckDraft();
  const shown = useShownName();
  const list = useRef<FlashListRef<EditorRow>>(null);
  const { catalog, user } = useDatabases();
  const preview = useListPreview();
  // The navigation Back, a swipe or Save as asked to finish while the deck has unsaved changes.
  const [leaving, setLeaving] = useState<(() => void) | null>(null);
  // Past the fan, a dark band shows behind Back so it never sits on a card.
  const [past, setPast] = useState(false);
  // Landscape: the cards pane's measured width, and whether it shows the pool (Add cards) instead of the deck's cards.
  const [gridWidth, setGridWidth] = useState(0);
  const [adding, setAdding] = useState(expanded && routeCode(params.add) != null);
  const dirty = draftIsDirty(draft);
  const release = usePreventRemove(dirty, ({ repeat }) => setLeaving(() => repeat));

  // A deck opened from a link, or a relaunch on this route: read it from user.db. The list and the import screen fill the
  // draft before they open this screen.
  useEffect(() => {
    if (!id || getDeckDraft().id === id) return;
    const row = id === NEW_DECK_ID ? null : readDeck(user, id);
    if (row) editSavedDeck(row);
    else startNewDeck();
  }, [id, user]);

  useAddOnOpen(id, routeCode(params.add), expanded);

  // The pool's search and filters, kept while the window moves it between the one view and the two panes (pool/memory.ts).
  const [poolKept] = useState(() => poolMemory<PoolTypeRequest | null>());

  // A large window with room shows the head, the pool and the deck's list together (editor-columns.ts); else the pool is a mode.
  const oneView = large ? oneViewColumns(roomWidth(windowWidth, large, s) - insets.left - insets.right, s) : null;
  // A window that narrows out of the one view keeps the pool on screen: the panes open in Add cards.
  const [wasOneView, setWasOneView] = useState(oneView != null);
  if (wasOneView !== (oneView != null)) {
    setWasOneView(oneView != null);
    if (oneView == null && expanded) setAdding(true);
  }

  // The draft's faces, its cards of each pile and which + and move marks are refused, shared with the deck's card list beside the pool.
  const { codeKey, faces, lookup, editorCards, sideCards, refused, moveRefused } = useDraftCards();
  // The deck's cards outside its collection, or from a later pack of its progression: said in the head and on each card.
  const { unowned, limited, through, outside, notOwnedWords, laterWords, editCollection } = useCollectionNotes(draft.id, codeKey, faces);

  // A fan-made card stays in its type's section (the headings count it) and wears the Fan-made mark.
  const sections = deckSections<EditorCard>(editorCards, w);
  // The loot deck the deck's contract takes from the side deck (The Burglar's Turn), read once per change of the cards.
  const loot = useMemo(() => deckLootRule(draft.cards), [draft.cards]);
  // Three, or the contract's limit: the heroes heading counts against it, and the empty hero slots fill up to it.
  const heroLimit = draftHeroLimit(draft.cards);
  // A phone holds three cards a row (each wide enough for its stepper), a tablet in portrait six, the deck's pane as many as fit.
  const cols = editorGridColumns(size, gridWidth, s);
  const rows: EditorRow[] = [
    { kind: "type", key: "type-hero", type: "hero", title: w.dkHeroesHead, count: draft.heroes.length },
    { kind: "heroes", key: "heroes" },
    ...gridRows(sections, cols),
    ...sideRows(sideCards, cols, sideDeckNote(loot, draft.side, faces, w, shown), loot != null, w),
  ];
  const casual = useCasualDecks();
  const minimum = deckMinimum(draft, casual);
  const readiness = deckReadiness(draft, faces, true, minimum, w, shown);
  const casualHelps = casualWouldHelp(draft, faces, casual, minimum);
  // The cards whose printed text the app does not apply: a line under the readiness, and the loss on each row.
  const inactive = useMemo(() => notAppliedIn(faces), [faces]);
  const notApplied = notAppliedLine(draft, inactive, w);
  const threat = startingThreat(draft.heroes, faces);
  const heroes: HeroFace[] = draft.heroes.map((code) => heroFace(faces, code));
  const emptySlots = Math.max(0, heroLimit - heroes.length);

  // The pool, adding to this deck, on one type: an empty hero slot opens it on heroes, a subsection's Add on its type. The side deck's
  // Add opens it on every type, adding to the side deck. Expanded, the pool is already on screen beside the deck, so the request
  // sets its type chips (null: all) instead of pushing a route.
  const [typeRequest, setTypeRequest] = useState<PoolTypeRequest | null>(null);
  function addOfType(asked: string | null): void {
    setDraftTarget(asked === "side" ? "side" : "deck");
    const type = asked === "side" ? null : asked;
    if (expanded) {
      setAdding(true);
      setTypeRequest({ type });
    }
    else router.push({ pathname: "/pool", params: type ? { adding: "1", type } : { adding: "1" } });
  }

  // Remove them: every card of a later pack leaves the deck in one change, which Undo in the toast puts back.
  function removeLater(): void {
    announceDraftChange(removeDraftCodes(new Set(outside), w.progLaterRemoved({ count: outside.length })));
  }

  // Writes the deck as it stands, ready to play or not, and says so.
  function save(): string {
    const current = getDeckDraft();
    const others = listDecks(user).filter((deck) => deck.id !== current.id).map((deck) => deck.name);
    const name = savedDeckName(current.name, others, w);
    const savedId = writeDeck(user, { id: current.id === NEW_DECK_ID ? null : current.id, name, heroes: current.heroes, cards: current.cards, side: current.side });
    // A new deck goes into the list the deck list has open, whose collection the editor already read.
    if (current.id === NEW_DECK_ID) placeNewDeck(savedId);
    markDraftSaved(savedId, name);
    showToast(w.dkSaved({ name }), { carry: true });
    return savedId;
  }

  // The deck as it stands, saved or not, as RingsDB's text export: through the share sheet, or onto the clipboard.
  async function sendDeck(how: "share" | "copy"): Promise<void> {
    const current = getDeckDraft();
    const name = current.name.trim() || w.dkNewDeck;
    const codes = [...current.heroes, ...current.cards.map((card) => card.code), ...current.side.map((card) => card.code)];
    const text = deckExportText({ ...current, name }, exportFaces(catalog, codes));
    sayOutcome(name, how === "share" ? await shareDeckText(name, text) : await copyDeckText(text));
  }

  // Save is disabled while there is nothing to save: a saved deck as user.db has it, or a new deck with no hero or card.
  function onSave(): void {
    if (!dirty) return;
    const isNew = getDeckDraft().id === NEW_DECK_ID;
    const savedId = save();
    // A deck a progression's briefing asked for goes back to its seat.
    if (isNew) answerWithDeck(savedId);
    release();
    goBack(router, "/decks");
  }

  function finishLeaving(keep: "save" | "discard"): void {
    const go = leaving;
    if (keep === "save") save();
    else discardDraftChanges();
    setLeaving(null);
    go?.();
  }

  if (!id) throw new Error("Missing route code");

  // The grid's cells share the list's width: the screen's on a phone and in portrait, the cards pane's beside the deck in landscape.
  const cellGap = (size === "compact" ? 10 : 14) * s;
  const listWidth = expanded ? gridWidth : windowWidth - (24 * s + insets.left) - (24 * s + insets.right) - 2 * (size === "medium" ? 8 * s : 0);
  const cellWidth = Math.max(60, Math.floor((listWidth - cellGap * (cols - 1)) / cols));

  // The hero cards at the head of the list, each with its remove ×, and an empty slot for each hero still to add.
  const fanMadeHero = (code: string) => faces.get(code)?.origin != null && fanMadeShown();
  const heroStrip = (
    <View className="flex-row flex-wrap" style={{ gap: cellGap }}>
      {heroes.map((hero) => (
        <View key={hero.code} style={{ width: cellWidth, height: Math.round(cellWidth * 1.4), marginBottom: 12 * s }}>
          <HeroTile
            hero={hero}
            height={Math.round(cellWidth * 1.4)}
            card={cellWidth}
            onPress={() => router.push({ pathname: "/card/[code]", params: { code: hero.code } })}
            onLongPress={(source) => preview.open(hero.code, hero.name, source)}
            onRemove={() => announceDraftChange(removeDraftHero(hero.code, hero.name))}
            loss={unowned.has(hero.code) ? (limited ? w.progLaterPack : fanMadeHero(hero.code) ? w.coSetOff : w.coNotOwned) : inactive.has(hero.code) ? notAppliedWords(hero.code, "hero", undefined, w) : null}
            fanMade={fanMadeHero(hero.code)}
          />
        </View>
      ))}
      {Array.from({ length: emptySlots }, (_, index) => (
        <View key={`empty-${index}`} style={{ width: cellWidth, marginBottom: 12 * s }}>
          <EmptyHeroSlot height={Math.round(cellWidth * 1.4)} testID={index === 0 ? "deck-add-hero" : `deck-add-hero-${index}`} onPress={() => addOfType("hero")} />
        </View>
      ))}
    </View>
  );

  // The headings the jump chips lead to, with the row each starts at.
  // An empty side deck no contract asks for gets no chip.
  const quietSide = loot == null && draft.side.length === 0;
  const jumps: Jump[] = rows.flatMap((row, index) => (row.kind === "type" && !(row.type === "side" && quietSide) ? [{ key: row.key, title: row.title, count: row.type === "hero" ? heroes.length : row.count, index }] : []));
  // The page's side padding. Compact is the phone's. Medium keeps the rows (and the glance's words) in a reading column; expanded,
  // the deck is the left pane: it starts at the screen's edge and its rows stop 24 short of the pane's edge, in line with the bar's buttons.
  const base = { paddingLeft: 24 * s + insets.left, paddingRight: 24 * s + insets.right };
  const gutter = size === "medium" ? 8 * s : 0;
  const side = expanded ? { paddingLeft: 24 * s + insets.left, paddingRight: 24 * s } : { paddingLeft: base.paddingLeft + gutter, paddingRight: base.paddingRight + gutter };
  // FlashList v2 adds viewOffset to the row's offset (FlatList subtracts it): a negative one leaves the heading below the top inset
  // and the floating Back.
  const jumpTo = (jump: Jump) => list.current?.scrollToIndex({ index: jump.index, animated: true, viewOffset: -(top + BACK_ROOM * s) });

  const header = (
    <DeckGlance
      heroes={heroes}
      cards={draft.cards}
      faces={faces}
      name={draft.name}
      onName={setDeckName}
      ready={readiness.ready}
      minimum={minimum}
      threat={threat}
      countLine={deckCountLine(draft, faces, minimum, w)}
      notApplied={notApplied}
      droppedNote={draft.droppedNote ?? null}
      starterNote={isStarterDeck(draft.id) ? w.dkStarterNote : null}
      notOwnedNote={notOwnedWords}
      later={laterWords ? { note: laterWords, count: outside.length, onRemove: removeLater } : null}
      onlyUpTo={through ? w.progOnlyUpTo({ step: reachWord(through, w) }) : null}
      onEditCollection={editCollection}
      casualHint={casualHelps}
      onShare={() => void sendDeck("share")}
      onCopy={() => void sendDeck("copy")}
      jumps={expanded ? [] : jumps}
      onJump={jumpTo}
      top={top}
      side={expanded ? { paddingLeft: 0, paddingRight: 0 } : side}
      // The one view's head is a narrow column: the phone's fan fits it.
      wide={size !== "compact" && oneView == null}
      onPreview={preview.open}
    />
  );

  function renderRow({ item }: { item: EditorRow }) {
    if (item.kind === "heroes") return heroStrip;
    if (item.kind === "type") return <DeckSectionHeader type={item.type} title={item.title} count={item.count} heroLimit={heroLimit} onAdd={addOfType} />;
    if (item.kind === "note") {
      return (
        <Text verbatim testID={`deck-${item.key}`} className="pb-3 text-label text-muted">
          {item.text}
        </Text>
      );
    }
    if (item.kind === "empty") {
      return (
        <Text testID={`deck-empty-${item.type}`} className="pb-3 text-label text-faint">
          {w.dkNoneYet({ noun: typeNoun(item.type, w) ?? item.title.toLowerCase() })}
        </Text>
      );
    }
    return (
      <View className="flex-row" style={{ gap: cellGap }}>
        {item.cards.map((card) => (
          <DeckCardCell
            key={card.code}
            card={card}
            width={cellWidth}
            full={refused.has(refusedKey(card))}
            moveFull={moveRefused.has(refusedKey(card))}
            lookup={lookup}
            onPreview={preview.open}
            loss={inactive.has(card.code) ? notAppliedWords(card.code, card.typeCode, undefined, w) : null}
            unowned={!limited && unowned.has(card.code)}
            later={limited && unowned.has(card.code)}
          />
        ))}
      </View>
    );
  }

  // The deck's cards: the head (the fan, the name and the analytics) then the sections, as one list on a phone and in portrait; in
  // landscape the head is the left pane and this list holds only the sections, in the cards pane.
  const deckList = (withHeader: boolean, pad: { paddingLeft: number; paddingRight: number }) => (
    <FlashList
      ref={list}
      key={`deck:${cols}:${cellWidth}`}
      data={rows}
      keyExtractor={(item) => item.key}
      getItemType={(item) => item.kind}
      style={{ flex: 1 }}
      contentContainerStyle={{ paddingBottom: 24 * s }}
      extraData={{ cards: draft.cards, heroes: draft.heroes, side: draft.side, refused, moveRefused, cellWidth, unowned, limited }}
      onViewableItemsChanged={onViewableItemsChanged}
      viewabilityConfig={viewabilityConfig}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      scrollEventThrottle={64}
      onScroll={(event) => {
        const next = event.nativeEvent.contentOffset.y > (BANNER_HEIGHT - 80) * s;
        if (next !== past) setPast(next);
      }}
      ListHeaderComponent={withHeader ? header : null}
      renderItem={(info) => <View style={pad}>{renderRow(info)}</View>}
    />
  );
  // What the deck still lacks, in danger, beside Save: said once, at the foot of the deck on every size; a ready deck says nothing.
  // Where Casual deck size alone would make the deck ready, the way to it sits beside the rule (casual-hint.tsx): the header's line is scrolled away here.
  const status = casualHelps ? (
    <View className="flex-row flex-wrap items-center gap-x-1">
      <Readiness testID="deck-error" status={readiness} lines={2} />
      <CasualLink testID="deck-casual-link" />
    </View>
  ) : (
    <Readiness testID="deck-error" status={readiness} lines={2} />
  );
  // The bar: Add cards (opens the pool) on a phone and in portrait, whether the deck is ready, and Save deck, the one primary.
  // Outside compact each button is as wide as its words, at the start of the page or of a pane (docs/design-system.md, Tablets): the bar
  // has no reading column, as the deck's grid has none.
  const saveButton = <PrimaryButton testID="deck-save" label={w.dkSaveDeck} onPress={onSave} disabled={!dirty} />;
  const addButton = <SecondaryButton testID="deck-add" label={w.dkAddCards} onPress={() => addOfType(null)} />;
  const actionBar = (pane: boolean) => (
    <ActionBar align="fill">
      {pane ? (
        <View className="gap-1.5" style={{ paddingLeft: insets.left }}>
          {status}
          {saveButton}
        </View>
      ) : size === "compact" ? (
        // Whether it is ready over both buttons, which stand on one centre line (Add cards 44 pt, Save deck 52 pt).
        <View className="gap-1.5">
          {status}
          <View className="flex-row items-center gap-2.5">
            <View className="flex-1">{addButton}</View>
            <View className="flex-1">{saveButton}</View>
          </View>
        </View>
      ) : (
        <View className="gap-1.5">
          {status}
          <View className="flex-row items-center gap-2.5">
            {addButton}
            {saveButton}
          </View>
        </View>
      )}
    </ActionBar>
  );
  // What a row of the deck's list says under a card's name in the one view, where the grid's strips are not drawn.
  function listNote(code: string, typeCode: string | null): string | null {
    const fanMade = faces.get(code)?.origin != null && fanMadeShown();
    const out = unowned.has(code) ? (limited ? w.progLaterPack : fanMade ? w.coSetOff : w.coNotOwned) : null;
    const loss = out == null && inactive.has(code) ? notAppliedWords(code, typeCode, undefined, w) : null;
    return [fanMade ? w.groupFanMade : null, out, loss].filter((part) => part != null).join(" · ") || null;
  }
  // Back floats over the fan and stays in reach as the list scrolls; its shade and padding belong to its pane.
  // Back to the deck list (the leave guard asks first while there are unsaved changes), and the chip that says there are some: floating
  // in the NavBar, or on the pool's pile row on a short window.
  const leave = () => goBack(router, "/decks");
  const unsavedChip = dirty ? <Chip testID="deck-unsaved" label={w.dkUnsaved} onArt /> : null;
  const navBar = (sidePad: { paddingLeft: number; paddingRight: number }) => (
    <>
      <FloatingBarShade shown={past} top={top} />
      <View pointerEvents="box-none" className="absolute left-0 right-0" style={{ top, ...sidePad }}>
        <NavBar backLabel={w.tabDecks} backTestID="deck-back" onBack={leave} right={unsavedChip} />
      </View>
    </>
  );

  return (
    <Screen testID="deck-editor" scene="calm" bleed>
      {oneView ? (
        <OneViewEditor
          columns={oneView}
          header={header}
          foot={actionBar(true)}
          navBar={navBar({ paddingLeft: 16 * s + insets.left, paddingRight: 16 * s })}
          onHeadScroll={(offset) => {
            const next = offset > (BANNER_HEIGHT - 80) * s;
            if (next !== past) setPast(next);
          }}
          typeRequest={typeRequest}
          poolMemory={poolKept}
          onPreview={preview.open}
          noteOf={listNote}
          sideNote={loot != null ? sideDeckNote(loot, draft.side, faces, w, shown) : null}
        />
      ) : expanded && adding ? (
        <AddingPanes
          typeRequest={typeRequest}
          onPreview={preview.open}
          poolMemory={poolKept}
          onDone={() => {
            // Done ends this add: the next one starts with a fresh pool.
            poolKept.write(null);
            setAdding(false);
          }}
          backButton={<IconButton chevron testID="deck-back" label={w.a11yBackTo({ name: w.tabDecks })} onPress={leave} />}
          unsaved={unsavedChip}
          navBar={navBar({ paddingLeft: 16 * s + insets.left, paddingRight: 0 })}
          actionBar={actionBar(true)}
        />
      ) : expanded ? (
        // Two panes (docs/design-system.md, Deck builder): the deck's head and Save at the left; its cards at the right, under the
        // jump chips and + Add cards, which swaps the panes for the pool and the deck's card list until Done.
        <TwoPane
          kind="list-detail"
          range={DECK_SIDE_RANGE}
          start={
            <>
              <ScrollView className="min-h-0 flex-1" contentContainerStyle={{ paddingLeft: 24 * s + insets.left, paddingRight: 8 * s, paddingBottom: 16 * s }} showsVerticalScrollIndicator={false}>
                {header}
              </ScrollView>
              <View style={{ paddingHorizontal: 24 * s }}>
                <View style={{ paddingLeft: insets.left }}>
                  <ToastView />
                </View>
                {actionBar(true)}
              </View>
              {navBar({ paddingLeft: 16 * s + insets.left, paddingRight: 16 * s })}
            </>
          }
          end={
            <View className="min-h-0 flex-1" style={{ paddingTop: top + 12 * s, paddingRight: 24 * s + insets.right, paddingBottom: insets.bottom, overflow: "hidden" }}>
              <View className="flex-row items-center" style={{ gap: 8 * s }}>
                <View className="min-w-0 flex-1 flex-row flex-wrap" style={{ columnGap: 6 * s }}>
                  <JumpChips jumps={jumps} onJump={jumpTo} />
                </View>
                <SecondaryButton testID="deck-add" label={w.dkPlusAddCards} onPress={() => addOfType(null)} />
              </View>
              <View
                className="mt-2 min-h-0 flex-1"
                onLayout={(event) => {
                  const next = Math.floor(event.nativeEvent.layout.width);
                  setGridWidth((current) => measuredWidth(current, next));
                }}
              >
                {gridWidth > 0 ? deckList(false, { paddingLeft: 0, paddingRight: 0 }) : null}
              </View>
            </View>
          }
        />
      ) : (
        <View className="min-h-0 flex-1">
          <View className="min-h-0 flex-1">{deckList(true, side)}</View>
          <View style={base}>
            {/* Medium: the toast lines up with the bar's 480 group. */}
            <View style={size === "medium" ? { width: "100%", maxWidth: MEDIUM_ACTION_GROUP * s } : undefined}>
              <ToastView />
            </View>
            {actionBar(false)}
          </View>
          {navBar({ paddingLeft: 16 * s + insets.left, paddingRight: 16 * s + insets.right })}
        </View>
      )}
      <LeaveSheet visible={leaving !== null} draft={draft} readiness={readiness} onSave={() => finishLeaving("save")} onDiscard={() => finishLeaving("discard")} onKeep={() => setLeaving(null)} />
      {preview.overlay}
    </Screen>
  );
}

