// History (docs/design-system.md, History): the library of one kind, the playthroughs (with the progressions) or the standalone games,
// each one card with the runs it wrote. A switch picks the kind. In progress and Finished are open; Archived folds, folded until the player opens
// it. A card opens what it is (a playthrough's path; a progression's Release order; a game's table, outcome or a new deal). Manage, in the bar (or a long press on
// a card), folds each card to its head and puts Archive or Restore and Delete in a band at its foot: Archive and Restore act at once
// with Undo in a toast, Delete asks in place. The list is a FlashList of flat items (history/list.ts).
import { useShownName } from "../../play/cards/spanish/card-names";
import { FlashList, type FlashListRef } from "@shopify/flash-list";
import { useFocusEffect, useRouter, type Href } from "expo-router";
import { useCallback, useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";
import { View } from "react-native";

import type { RunKind, RunRecord } from "../../campaign/runs";
import { isOpenStatus, standaloneStatus, unsettledOutcome, type ListedStandalone } from "../../campaign/standalone";
import { scenarioName } from "../data/campaign-data";
import { archiveSave, deleteSave, restoreSave } from "../data/campaign-store";
import { BodyText, ListRow, NavBar, PillButton, Screen, Section, Segmented } from "../kit/chrome";
import { deckFaces } from "../deck/store";
import { heroFace } from "../art/hero-tile";
import { useDatabases } from "../data/databases";
import { FoldHeader, useFolds } from "../kit/fold-section";
import { afterPaint } from "../nav/after-paint";
import { goBack } from "../nav/go-back";
import { deleteGameSentence, gameColumns, gameDestination, gameWords, progressionDescribed, progressionWords, saveWords, type CardState, type CardWords, type GameDestination } from "./entries";
import { libraryItems, type FoldedSection, type LibraryItem, type OpenSection } from "./list";
import { EMPTY_LIBRARY, libraryJourneys, readLibrary, type Library, type LibraryJourney, type LibrarySave } from "./read";
import { CardActions, HistoryCard } from "./rows";
import { actWithUndo } from "./put-away";
import { emptyWords } from "./words";
import { usePalette } from "../kit/palette-hook";
import { useListGutter } from "../nav/list-gutter";
import { READABLE } from "../../ui/size-class";
import { useSizeClass } from "../../ui/use-size-class";
import { pathHref } from "../campaign/scenario-links";
import { deleteSentence, describe, partyCodes } from "./save-line";
import { archiveStandalone, deleteStandalone, restoreStandalone } from "../data/standalone-store";
import { progressionStore, useProgressions } from "../data/progression-store";
import { deleteProgression } from "../progression/put-away";
import { gameLink } from "./game-link";
import { gameCaption } from "./standalone-words";
import { recordUnclosedRun } from "../session/table-session";
import { recordUnsettledGame } from "../session/standalone-open";
import { showToast } from "../kit/toast";
import { ToastView } from "../kit/toast-view";
import { useBottomInset } from "../nav/use-bottom-inset";
import { announce } from "../../ui/announce";
import { useWords, wordsNow, type Words } from "../../ui/words";
import { tableSettings } from "../../ui/table-settings";
import { useStore } from "zustand";
import type { GameFields } from "../../campaign/feats/share/card-fields";
import { runGameCard } from "../feats/share/share-cards";
import { ShareSheet } from "../feats/share/share-sheet";
import { fanMadeShown } from "../data/fan-made";
import { totalsLine } from "../profile/words";

const KINDS = ["Campaign", "Standalone"] as const;
type KindWord = (typeof KINDS)[number];

// What the kinds say, by their stored word.
function kindWords(w: Words): Record<KindWord, string> {
  return { Campaign: w.histKindCampaign, Standalone: w.scnGroupStandalone };
}

function sectionTitle(section: OpenSection | FoldedSection, w: Words): string {
  return section === "in-progress" ? w.statusPlaying : section === "finished" ? w.histFinished : w.histArchived;
}


type Item = LibraryItem<LibrarySave, ListedStandalone, LibraryJourney>;

// What a fold counts: playthroughs or games.
const foldUnit = (kind: RunKind, w: Words): ((count: number) => string) => (kind === "campaign" ? (count) => w.histCountPlaythroughs({ count }) : (count) => w.histCountGames({ count }));

/** The card of the game a feat's sheet opened History on: a still outline for a moment (no motion, so reduced motion needs nothing). The net size is the card's own. */
function Marked({ on, children }: { on: boolean; children: ReactNode }) {
  const palette = usePalette();
  return (
    <View testID={on ? "history-revealed" : undefined} className="rounded-container" style={{ borderWidth: 2, margin: -2, borderColor: on ? palette.moon : "transparent" }}>
      {children}
    </View>
  );
}

// What managing can do to a playthrough or game: its name for the toast and a screen reader, and how to put it away, bring it back and delete it.
type Managed = { id: string; name: string; described: string; sentence: string; archive: () => void; restore: () => void; remove: () => void };

/** The History screen for one starting kind (the tab that opened it). `reveal` is the id of a playthrough or game to scroll to (a feat's sheet opens History on the game that earned it). */
export function HistoryView({ initial, reveal = null }: { initial: RunKind; reveal?: string | null }) {
  const router = useRouter();
  const w = useWords();
  const shownName = useShownName();
  // Beside a rail or sidebar the list is a wide column, each run on one line (docs/design-system.md, History).
  const { rail, s } = useSizeClass();
  const list = useListGutter(rail ? "wide" : "readable");
  const bottom = useBottomInset();
  const { catalog, user } = useDatabases();
  const folds = useFolds();
  const [kindWord, setKindWord] = useState<KindWord>(initial === "standalone" ? "Standalone" : "Campaign");
  const kind: RunKind = kindWord === "Standalone" ? "standalone" : "campaign";
  const [library, setLibrary] = useState<Library>(EMPTY_LIBRARY);
  // Manage puts the actions under each card; `asking` is the one whose Delete waits on its second tap. Both end when History loses focus.
  const [managing, setManaging] = useState(false);
  const [asking, setAsking] = useState<string | null>(null);
  // The card of the game a Share button opened (feats/share/share-cards.ts); it ends when History loses focus.
  const [shared, setShared] = useState<GameFields | null>(null);
  const featsOff = useStore(tableSettings, (state) => state.settings.feats === "off");
  const listRef = useRef<FlashListRef<Item>>(null);

  const refresh = useCallback(() => {
    setLibrary(readLibrary(user, progressionStore.getState().progressions));
    setAsking(null);
  }, [user]);
  useFocusEffect(
    useCallback(() => {
      refresh();
      return () => {
        setManaging(false);
        setAsking(null);
        setShared(null);
      };
    }, [refresh]),
  );

  const { runs } = library;
  const faces = deckFaces(catalog, [
    ...runs.flatMap((run) => [...run.heroes.flat(), ...(run.reward ?? [])]),
    ...[...library.saves, ...library.archivedSaves].flatMap((ref) => partyCodes(ref.save)),
    ...[...library.games, ...library.archivedGames].flatMap((game) => game.loadout?.seats.flatMap((seat) => seat.heroes) ?? []),
    ...library.journeys.flatMap((journey) => journey.heroes.flat()),
  ]);
  const nameOf = (code: string) => shownName(code, faces.get(code)?.name ?? code);
  // The name of the progression a game was dealt for, while the player has it: its card wears the mark and the name.
  const progressions = useProgressions();
  const progressionName = (id: string) => progressions.find((item) => item.id === id)?.name ?? null;
  const journeys = libraryJourneys(library.journeys, progressions);
  // A fold is stored per kind, folded until the player opens it.
  const foldId = (section: FoldedSection) => `history-${kind}-${section}`;
  const items = libraryItems({
    kind,
    saves: library.saves,
    archivedSaves: library.archivedSaves,
    games: library.games,
    archivedGames: library.archivedGames,
    journeys: journeys.live,
    archivedJourneys: journeys.archived,
    runs,
    folded: (section) => folds.folded(foldId(section), true),
    finished: (ref) => ref.line.next.kind === "finished",
    walked: ({ journey }) => journey.standing === null,
    playing: (game) => isOpenStatus(standaloneStatus(game)) && unsettledOutcome(game) == null,
  });
  // A feat's game is scrolled to once the library is read, marked for a moment (a still outline, so reduced motion needs nothing), named to a screen reader, and the route param is cleared so a later visit does not
  // scroll again. A game that is not in the list (archived under a closed fold, or deleted) is said so in one line.
  const revealAt = reveal == null ? -1 : items.findIndex((item) => (item.type === "save" ? item.save.id : item.type === "game" ? item.game.id : null) === reveal);
  const [marked, setMarked] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  const showReveal = useEffectEvent(() => {
    if (reveal == null || library === EMPTY_LIBRARY) return;
    router.setParams({ game: undefined });
    if (revealAt < 0) {
      setMissing(true);
      announce(wordsNow().histRevealMissing);
      return;
    }
    listRef.current?.scrollToIndex({ index: revealAt, animated: false });
    setMarked(reveal);
    const item = items[revealAt];
    const name = item?.type === "game" ? scenarioName(item.game.scenarioId) : item?.type === "save" ? describe(item.save.line, w) : "";
    announce(name ? wordsNow().a11yShowingNamed({ name }) : wordsNow().a11yShowingGame);
  });
  useEffect(() => afterPaint(showReveal), [library, reveal]);
  useEffect(() => {
    if (marked == null) return undefined;
    const timer = setTimeout(() => setMarked(null), 2500);
    return () => clearTimeout(timer);
  }, [marked]);
  const anyRef = kind === "campaign" ? library.saves.length + library.archivedSaves.length + journeys.live.length + journeys.archived.length > 0 : library.games.length + library.archivedGames.length > 0;

  const go = (href: Href) => () => router.push(href);
  const startManaging = () => {
    setManaging(true);
    setAsking(null);
  };
  const chooseKind = (next: KindWord) => {
    setKindWord(next);
    setManaging(false);
    setAsking(null);
  };

  // Archive and Restore act at once and can be taken back from the toast; Delete cannot, so it is asked first.
  function putAway(entry: Managed, archived: boolean): void {
    // The Archived fold opens, so the card is seen landing there and Restore is in reach.
    if (!archived) folds.setFolded(foldId("archived"), false, true);
    if (archived) actWithUndo(w.histToastRestored({ name: entry.name }), entry.restore, entry.archive, refresh);
    else actWithUndo(w.histToastArchived({ name: entry.name }), entry.archive, entry.restore, refresh);
  }
  function remove(entry: Managed): void {
    entry.remove();
    refresh();
    showToast(w.histToastDeleted({ name: entry.name }));
  }

  const managedSave = (ref: LibrarySave): Managed => ({
    id: ref.id,
    name: ref.line.name,
    described: describe(ref.line, w),
    sentence: deleteSentence(describe(ref.line, w), w),
    archive: () => archiveSave(user, ref.id),
    restore: () => restoreSave(user, ref.id),
    remove: () => {
      // An open scenario is a run that was never closed: it is recorded before the playthrough goes.
      if (ref.save.active) recordUnclosedRun(catalog, user, ref.id);
      deleteSave(user, ref.id);
    },
  });
  const managedJourney = ({ id, journey }: LibraryJourney): Managed => {
    const { progression } = journey;
    return {
      id,
      name: progression.name,
      described: progressionDescribed(journey, w),
      sentence: w.progDeleteAsk({ name: progression.name }),
      // Undo of a Restore keeps the time it was archived at, as putAwayProgression does.
      archive: () => progressionStore.getState().archive(id, progression.archivedAt),
      restore: () => progressionStore.getState().restore(id),
      remove: () => deleteProgression(progression),
    };
  };
  const managedGame = (game: ListedStandalone): Managed => ({
    id: game.id,
    name: scenarioName(game.scenarioId),
    described: `${scenarioName(game.scenarioId)}, ${gameCaption(game, w)}`,
    sentence: deleteGameSentence(`${scenarioName(game.scenarioId)}, ${gameCaption(game, w)}`, w),
    archive: () => archiveStandalone(user, game.id),
    restore: () => restoreStandalone(user, game.id),
    // A game that is over and was never left is a run that was never recorded: it is recorded before the game goes.
    remove: () => {
      if (unsettledOutcome(game)) recordUnsettledGame(catalog, user, game.id);
      deleteStandalone(user, game.id);
    },
  });

  // The route of where a game's card leads (gameDestination).
  const gameHref = (game: ListedStandalone, to: GameDestination["to"]): Href => gameLink(game, to, (id) => progressionName(id) !== null);

  // The Share button of a run: the card of that game with the feats it earned, built when the button is pressed. With Feats Off there is none.
  const share = featsOff ? null : (run: RunRecord) => setShared(runGameCard(catalog, user, run, [], Date.now()));

  // A live or archived card starts Manage on a long press, as a deck does; while managing it shows its head alone, so the list scans.
  // `party`: a game's heroes by seat, shown as tiles under its lines (a playthrough's show under each of its runs).
  const card = (testID: string, state: CardState, words: CardWords, listed: readonly RunRecord[], open: { onPress: () => void; verb: string; hint: string } | null, footer: ReactNode, party?: readonly (readonly string[])[] | null, gameRun: RunRecord | null = null, columns: { date: string; mode: string; score: string; lines: CardWords["lines"] } | null = null) => (
    <HistoryCard
      testID={testID}
      state={state}
      title={words.title}
      lines={columns?.lines ?? words.lines}
      wide={rail}
      columns={columns}
      chip={words.chip}
      fanMade={words.fanMade && fanMadeShown()}
      progression={words.progression}
      lead={words.firstSeat.map((code) => heroFace(faces, code))}
      seats={words.seats}
      runs={managing ? [] : listed}
      nameOf={nameOf}
      faces={faces}
      party={managing ? null : (party ?? null)}
      gameRun={managing ? null : gameRun}
      onShare={managing ? null : share}
      accessibilityLabel={open?.verb ? `${open.verb} ${words.spoken}` : words.spoken}
      accessibilityHint={open?.hint}
      onPress={open?.onPress ?? null}
      onLongPress={startManaging}
      footer={footer}
    />
  );

  const actions = (entry: Managed, archived: boolean) =>
    managing ? (
      <CardActions
        id={entry.id}
        described={entry.described}
        archived={archived}
        asking={asking === entry.id}
        sentence={entry.sentence}
        onArchive={() => putAway(entry, archived)}
        onAsk={() => {
          setAsking(entry.id);
          announce(wordsNow().a11yTapDeleteForGood({ sentence: entry.sentence }));
        }}
        onDelete={() => remove(entry)}
        onKeep={() => setAsking(null)}
      />
    ) : null;

  const renderItem = ({ item }: { item: Item }) => {
    switch (item.type) {
      case "heading":
        return (
          // The title lines up with a fold's, past where its chevron sits.
          <View className="pt-2">
            <Section title={sectionTitle(item.section, w)} testID={item.id} className="pl-6" />
          </View>
        );
      case "fold":
        return (
          <View className="pt-3">
            <FoldHeader
              id={item.id}
              testID={item.id}
              title={sectionTitle(item.section, w)}
              count={item.count}
              unit={foldUnit(kind, w)}
              folded={item.folded}
              onFold={(next) => folds.setFolded(foldId(item.section), next, true)}
            />
          </View>
        );
      case "save": {
        const entry = managedSave(item.save);
        return (
          <View className="pb-3">
            <Marked on={marked === item.save.id}>
            {card(`entry-${item.save.id}`, item.archived ? "archived" : "live", saveWords(item.save, item.runs, item.started, item.archived, nameOf, w), item.runs, { onPress: go(pathHref(item.save.id)), verb: "", hint: w.histHintOpens }, actions(entry, item.archived))}
            </Marked>
          </View>
        );
      }
      case "progression": {
        const { id } = item.journey;
        const open: Href = { pathname: "/progression/[progressionId]", params: { progressionId: id } };
        return (
          <View className="pb-3">
            {card(`entry-${id}`, item.archived ? "archived" : "live", progressionWords(item.journey.journey, item.archived, nameOf, w), [], { onPress: go(open), verb: "", hint: w.progOpensHint }, actions(managedJourney(item.journey), item.archived))}
          </View>
        );
      }
      case "game": {
        const entry = managedGame(item.game);
        const open = gameDestination(item.game, item.run != null, w);
        return (
          <View className="pb-3">
            <Marked on={marked === item.game.id}>
            {card(
              `entry-${item.game.id}`,
              item.archived ? "archived" : "live",
              gameWords(item.game, managing ? null : item.run, open?.word ?? null, item.archived, nameOf, w, progressionName),
              [],
              open ? { onPress: go(gameHref(item.game, open.to)), verb: open.verb, hint: w.a11yOpensGame } : null,
              actions(entry, item.archived),
              item.run?.heroes ?? item.game.loadout?.seats.map((seat) => seat.heroes) ?? null,
              item.run,
              // The columns are a run's: a game with none, and a card being managed, keep the plain head.
              rail && !managing && item.run ? gameColumns(item.game, item.run, open?.word ?? null, item.archived, nameOf, w) : null,
            )}
            </Marked>
          </View>
        );
      }
    }
  };

  const manage = anyRef ? (
    <PillButton testID="history-manage" label={managing ? w.doneButton : w.histManage} accessibilityLabel={managing ? w.histDoneManaging : kind === "campaign" ? w.histManagePlaythroughs : w.histManageGames} onPress={managing ? () => setManaging(false) : startManaging} />
  ) : undefined;

  return (
    <Screen testID="history" scene="calm">
      <NavBar onBack={() => goBack(router, kind === "campaign" ? "/" : "/scenarios")} backTestID="history-back" title={w.hubHistory} right={manage} cap="wide" />
      <View className="min-h-0 flex-1" testID="history-list" onLayout={list.onLayout}>
        <FlashList
          ref={listRef}
          data={items}
          extraData={{ library, managing, asking, nameOf, faces, progressions }}
          keyExtractor={(item) => item.id}
          getItemType={(item) => item.type}
          style={{ flex: 1 }}
          contentContainerStyle={list.contentContainerStyle}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            <View className="pb-1 pt-1">
              <Segmented options={KINDS} value={kindWord} onChange={chooseKind} testIDPrefix="history" words={kindWords(w)} accessibilityLabel={w.histShow} stretch />
              {library.totals.games > 0 ? (
                <View className="mt-3" style={rail ? { maxWidth: READABLE * s } : undefined}>
                  <ListRow
                    testID="history-profile"
                    label={w.histProfile}
                    detail={totalsLine({ ...library.totals, rate: library.totals.wins / library.totals.games }, w)}
                    accessibilityHint={w.histProfileHint}
                    onPress={go("/profile")}
                  />
                </View>
              ) : null}
              {missing ? (
                <BodyText tone="muted" className="mt-3" testID="history-reveal-missing">
                  {w.histRevealMissing}
                </BodyText>
              ) : null}
            </View>
          }
          ListFooterComponent={<View className="pb-safe" />}
          ListEmptyComponent={
            <BodyText tone="muted" className="mt-4" testID="history-empty">
              {emptyWords(kind, w)}
            </BodyText>
          }
          renderItem={renderItem}
        />
      </View>
      {/* A pushed screen has no dock or bar under the toast: it keeps clear of the home indicator itself, and sits in the list's column. */}
      <View style={{ paddingBottom: bottom, paddingLeft: list.pads.left, paddingRight: list.pads.right }}>
        <ToastView />
      </View>
      {shared ? <ShareSheet fields={shared} onClose={() => setShared(null)} /> : null}
    </Screen>
  );
}
